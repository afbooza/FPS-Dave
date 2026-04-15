'use strict';

/**
 * Canvas Drawing Module for Photo Markup
 * Provides freehand drawing over a captured photo with undo/clear support.
 */

window.MarkupModule = (function () {
  var canvas = null;
  var ctx = null;
  var isDrawing = false;
  var currentStroke = [];
  var strokes = [];
  var image = null;
  var imageAspectRatio = 1;
  var drawColor = '#e94560';
  var baseLineWidth = 5;

  /**
   * Initialize markup module — set up canvas, event listeners.
   */
  function init() {
    console.log('[Markup] Initializing...');

    canvas = document.getElementById('markup-canvas');
    if (!canvas) {
      console.error('[Markup] Canvas element #markup-canvas not found');
      return;
    }

    ctx = canvas.getContext('2d');

    // Touch events
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });

    // Mouse events (for desktop testing)
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mouseleave', onMouseUp);

    // Handle window resize
    window.addEventListener('resize', debounce(function () {
      if (image && canvas && !canvas.closest('.hidden')) {
        resizeCanvas();
        redraw();
      }
    }, 200));

    console.log('[Markup] Initialized');
  }

  /**
   * Load a photo blob onto the canvas.
   */
  function loadImage(blob) {
    if (!canvas || !ctx) {
      console.error('[Markup] Canvas not initialized');
      return;
    }

    // Reset strokes
    strokes = [];
    currentStroke = [];

    var url = URL.createObjectURL(blob);
    image = new Image();

    image.onload = function () {
      console.log('[Markup] Image loaded:', image.width, 'x', image.height);
      imageAspectRatio = image.width / image.height;

      resizeCanvas();
      redraw();

      // Revoke object URL after loading
      URL.revokeObjectURL(url);
    };

    image.onerror = function () {
      console.error('[Markup] Error loading image');
      URL.revokeObjectURL(url);
      if (window.App) {
        window.App.showToast('Error loading image for markup');
      }
    };

    image.src = url;
  }

  /**
   * Resize canvas to fill available viewport space while maintaining image aspect ratio.
   */
  function resizeCanvas() {
    if (!canvas || !image) return;

    var container = canvas.parentElement;
    var containerWidth = container ? container.clientWidth : window.innerWidth;
    var containerHeight = container ? container.clientHeight : window.innerHeight - 120;

    // Fit image within container maintaining aspect ratio
    var canvasWidth, canvasHeight;

    if (containerWidth / containerHeight > imageAspectRatio) {
      // Container is wider than image aspect — constrain by height
      canvasHeight = containerHeight;
      canvasWidth = canvasHeight * imageAspectRatio;
    } else {
      // Container is taller — constrain by width
      canvasWidth = containerWidth;
      canvasHeight = canvasWidth / imageAspectRatio;
    }

    // Set display size
    canvas.style.width = canvasWidth + 'px';
    canvas.style.height = canvasHeight + 'px';

    // Set internal resolution to match image for quality output
    canvas.width = image.width;
    canvas.height = image.height;

    console.log('[Markup] Canvas resized: display=' + Math.round(canvasWidth) + 'x' + Math.round(canvasHeight) +
      ', internal=' + canvas.width + 'x' + canvas.height);
  }

  /**
   * Calculate line width scaled to canvas resolution.
   */
  function getScaledLineWidth() {
    if (!canvas || !image) return baseLineWidth;
    var displayWidth = parseFloat(canvas.style.width) || canvas.clientWidth;
    var scale = canvas.width / displayWidth;
    return baseLineWidth * scale;
  }

  /**
   * Convert page coordinates to canvas coordinates.
   */
  function getCanvasPoint(pageX, pageY) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;

    return {
      x: (pageX - rect.left) * scaleX,
      y: (pageY - rect.top) * scaleY
    };
  }

  // --------------- Touch Event Handlers ---------------
  function onTouchStart(e) {
    e.preventDefault();
    if (e.touches.length !== 1) return;

    var touch = e.touches[0];
    var point = getCanvasPoint(touch.clientX, touch.clientY);
    startStroke(point);
  }

  function onTouchMove(e) {
    e.preventDefault();
    if (!isDrawing || e.touches.length !== 1) return;

    var touch = e.touches[0];
    var point = getCanvasPoint(touch.clientX, touch.clientY);
    continueStroke(point);
  }

  function onTouchEnd(e) {
    e.preventDefault();
    endStroke();
  }

  // --------------- Mouse Event Handlers ---------------
  function onMouseDown(e) {
    var point = getCanvasPoint(e.clientX, e.clientY);
    startStroke(point);
  }

  function onMouseMove(e) {
    if (!isDrawing) return;
    var point = getCanvasPoint(e.clientX, e.clientY);
    continueStroke(point);
  }

  function onMouseUp() {
    endStroke();
  }

  // --------------- Drawing Logic ---------------
  function startStroke(point) {
    isDrawing = true;
    currentStroke = [point];
  }

  function continueStroke(point) {
    if (!isDrawing || !ctx) return;

    currentStroke.push(point);

    // Draw the latest segment for real-time feedback
    var len = currentStroke.length;
    if (len >= 2) {
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = getScaledLineWidth();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(currentStroke[len - 2].x, currentStroke[len - 2].y);
      ctx.lineTo(currentStroke[len - 1].x, currentStroke[len - 1].y);
      ctx.stroke();
    }
  }

  function endStroke() {
    if (!isDrawing) return;
    isDrawing = false;

    if (currentStroke.length > 0) {
      strokes.push({ points: currentStroke.slice(), color: drawColor }); // Store a copy with color
      currentStroke = [];
      console.log('[Markup] Stroke added, total strokes:', strokes.length);
    }
  }

  /**
   * Redraw everything: image first, then all strokes.
   */
  function redraw() {
    if (!ctx || !canvas) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw the background image
    if (image) {
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    }

    // Draw all saved strokes
    ctx.lineWidth = getScaledLineWidth();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    strokes.forEach(function (stroke) {
      var pts = stroke.points || stroke;
      if (pts.length < 2) return;

      ctx.strokeStyle = stroke.color || drawColor;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);

      for (var i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }

      ctx.stroke();
    });
  }

  /**
   * Undo the last stroke.
   */
  function undo() {
    if (strokes.length === 0) {
      console.log('[Markup] Nothing to undo');
      return;
    }

    strokes.pop();
    redraw();
    console.log('[Markup] Undo, remaining strokes:', strokes.length);
  }

  /**
   * Clear all strokes (keep the photo).
   */
  function clear() {
    strokes = [];
    currentStroke = [];
    redraw();
    console.log('[Markup] All strokes cleared');
  }

  /**
   * Export the canvas (photo + drawings) as a JPEG blob.
   * @returns {Promise<Blob>}
   */
  function getMarkedUpImage() {
    return new Promise(function (resolve, reject) {
      if (!canvas) {
        reject(new Error('Canvas not available'));
        return;
      }

      // Make sure everything is drawn
      redraw();

      canvas.toBlob(
        function (blob) {
          if (blob) {
            console.log('[Markup] Marked up image exported, size:', blob.size);
            resolve(blob);
          } else {
            reject(new Error('Canvas toBlob returned null'));
          }
        },
        'image/jpeg',
        0.85
      );
    });
  }

  // --------------- Utility ---------------
  function debounce(fn, delay) {
    var timer = null;
    return function () {
      var args = arguments;
      var self = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(self, args);
      }, delay);
    };
  }

  /**
   * Set the drawing color.
   */
  function setColor(color) {
    drawColor = color;
    console.log('[Markup] Color set to:', color);
  }

  // --------------- Public API ---------------
  return {
    init: init,
    loadImage: loadImage,
    getMarkedUpImage: getMarkedUpImage,
    undo: undo,
    clear: clear,
    setColor: setColor
  };
})();
