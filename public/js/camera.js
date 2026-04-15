'use strict';

/**
 * Camera Capture Module
 * Handles rear camera access, video preview, and photo capture.
 */

window.CameraModule = (function () {
  var stream = null;
  var videoElement = null;
  var hiddenCanvas = null;
  var hiddenCtx = null;
  var isInitialized = false;

  /**
   * Initialize camera module — set up references to DOM elements and hidden canvas.
   */
  async function init() {
    console.log('[Camera] Initializing...');

    videoElement = document.getElementById('camera-viewfinder');
    if (!videoElement) {
      console.error('[Camera] Video element #camera-viewfinder not found');
      return;
    }

    // Create hidden canvas for capturing frames
    hiddenCanvas = document.createElement('canvas');
    hiddenCtx = hiddenCanvas.getContext('2d');

    isInitialized = true;
    console.log('[Camera] Initialized');
  }

  /**
   * Start the camera stream and attach to video element.
   */
  async function start() {
    if (!isInitialized) {
      console.warn('[Camera] Not initialized, calling init first');
      await init();
    }

    // If stream is already active, don't restart
    if (stream && stream.active) {
      console.log('[Camera] Stream already active');
      if (videoElement) {
        videoElement.srcObject = stream;
        try {
          await videoElement.play();
        } catch (err) {
          // play() can fail if already playing
        }
      }
      return;
    }

    var constraints = {
      video: {
        facingMode: 'environment',
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log('[Camera] Stream acquired');

      if (videoElement) {
        videoElement.srcObject = stream;
        await videoElement.play();
      }

      // Hide any permission message
      var permMsg = document.getElementById('camera-permission-msg');
      if (permMsg) {
        permMsg.classList.add('hidden');
      }
    } catch (err) {
      console.error('[Camera] Error accessing camera:', err);

      var errorMsg = 'Camera access denied.';
      if (err.name === 'NotAllowedError') {
        errorMsg = 'Camera permission denied. Please allow camera access in your browser settings.';
      } else if (err.name === 'NotFoundError') {
        errorMsg = 'No camera found on this device.';
      } else if (err.name === 'NotReadableError') {
        errorMsg = 'Camera is in use by another application.';
      } else if (err.name === 'OverconstrainedError') {
        errorMsg = 'Camera does not meet requirements. Trying fallback...';
        // Fallback: try without facing mode constraint
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
          });
          if (videoElement) {
            videoElement.srcObject = stream;
            await videoElement.play();
          }
          console.log('[Camera] Fallback stream acquired');
          return;
        } catch (fallbackErr) {
          console.error('[Camera] Fallback also failed:', fallbackErr);
          errorMsg = 'Could not access any camera.';
        }
      }

      // Show permission/error message
      var permMsg = document.getElementById('camera-permission-msg');
      if (permMsg) {
        permMsg.textContent = errorMsg;
        permMsg.classList.remove('hidden');
      }

      if (window.App) {
        window.App.showToast(errorMsg, 5000);
      }
    }
  }

  /**
   * Stop all camera stream tracks.
   */
  function stop() {
    if (stream) {
      stream.getTracks().forEach(function (track) {
        track.stop();
      });
      stream = null;
      console.log('[Camera] Stream stopped');
    }

    if (videoElement) {
      videoElement.srcObject = null;
    }
  }

  /**
   * Capture the current video frame as a JPEG blob.
   * Stops the preview, stores the blob, and navigates to markup screen.
   */
  async function snap() {
    if (!videoElement || !hiddenCanvas || !hiddenCtx) {
      console.error('[Camera] Cannot snap — not initialized');
      return;
    }

    if (!stream || !stream.active) {
      console.error('[Camera] Cannot snap — no active stream');
      if (window.App) {
        window.App.showToast('Camera not ready');
      }
      return;
    }

    // Set canvas dimensions to match video
    var vw = videoElement.videoWidth;
    var vh = videoElement.videoHeight;

    if (!vw || !vh) {
      console.error('[Camera] Video dimensions not available');
      if (window.App) {
        window.App.showToast('Camera not ready yet');
      }
      return;
    }

    hiddenCanvas.width = vw;
    hiddenCanvas.height = vh;

    // Draw current frame
    hiddenCtx.drawImage(videoElement, 0, 0, vw, vh);

    console.log('[Camera] Frame captured:', vw, 'x', vh);

    try {
      // Export as JPEG blob
      var blob = await new Promise(function (resolve, reject) {
        hiddenCanvas.toBlob(
          function (b) {
            if (b) {
              resolve(b);
            } else {
              reject(new Error('Canvas toBlob returned null'));
            }
          },
          'image/jpeg',
          0.85
        );
      });

      console.log('[Camera] Blob created, size:', blob.size);

      // Store the blob in app state
      if (window.App) {
        window.App.state.currentImageBlob = blob;
      }

      // Stop the camera preview
      stop();

      // Navigate to markup screen
      if (window.App) {
        window.App.showScreen('screen-markup');
      }
    } catch (err) {
      console.error('[Camera] Error creating blob:', err);
      if (window.App) {
        window.App.showToast('Error capturing photo');
      }
    }
  }

  /**
   * Get the currently captured image blob.
   */
  function getCapturedBlob() {
    return window.App ? window.App.state.currentImageBlob : null;
  }

  // --------------- Public API ---------------
  return {
    init: init,
    start: start,
    stop: stop,
    snap: snap,
    getCapturedBlob: getCapturedBlob
  };
})();
