'use strict';

/**
 * Main App Controller
 * Handles screen navigation, hamburger menu, toast notifications,
 * settings management, project management, and module initialization.
 *
 * Element IDs match index.html exactly.
 */

window.App = (function () {
  // --------------- Global App State ---------------
  var state = {
    currentProject: localStorage.getItem('currentProject') || '',
    fitterName: localStorage.getItem('fitterName') || '',
    serverUrl: localStorage.getItem('serverUrl') || '',
    projects: JSON.parse(localStorage.getItem('projects') || '[]'),
    currentImageBlob: null,
    currentMarkupBlob: null
  };

  // --------------- Screen Navigation ---------------
  // HTML screen IDs: screen-settings, screen-camera, screen-markup, screen-details, screen-issues
  function showScreen(screenId) {
    console.log('[App] Navigating to:', screenId);

    // Hide all screens (remove active class)
    document.querySelectorAll('.screen').forEach(function (screen) {
      screen.classList.remove('active');
    });

    // Show target screen
    var target = document.getElementById(screenId);
    if (target) {
      target.classList.add('active');
    } else {
      console.error('[App] Screen not found:', screenId);
      return;
    }

    // Close hamburger menu if open
    closeMenu();

    // Lifecycle hooks
    onScreenEnter(screenId);
  }

  function onScreenEnter(screenId) {
    if (screenId === 'screen-camera') {
      if (window.CameraModule) {
        window.CameraModule.start();
      }
      updateCameraProjectLabel();
    }

    if (screenId === 'screen-markup') {
      if (window.MarkupModule && state.currentImageBlob) {
        window.MarkupModule.loadImage(state.currentImageBlob);
      }
    }

    if (screenId === 'screen-settings') {
      loadSettings();
    }

    if (screenId === 'screen-issues') {
      loadIssuesList();
    }
  }

  // --------------- Hamburger Menu ---------------
  function openMenu() {
    var menu = document.getElementById('slide-menu');
    var overlay = document.getElementById('menu-overlay');
    if (menu) menu.classList.add('open');
    if (overlay) overlay.classList.remove('hidden');
  }

  function closeMenu() {
    var menu = document.getElementById('slide-menu');
    var overlay = document.getElementById('menu-overlay');
    if (menu) menu.classList.remove('open');
    if (overlay) overlay.classList.add('hidden');
  }

  function initHamburgerMenu() {
    var hamburgerBtn = document.getElementById('btn-hamburger');
    if (hamburgerBtn) {
      hamburgerBtn.addEventListener('click', function () {
        var menu = document.getElementById('slide-menu');
        if (menu && menu.classList.contains('open')) {
          closeMenu();
        } else {
          openMenu();
        }
      });
    }

    var overlay = document.getElementById('menu-overlay');
    if (overlay) {
      overlay.addEventListener('click', closeMenu);
    }

    var closeBtn = document.getElementById('btn-menu-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeMenu);
    }

    // Menu navigation links
    var menuCamera = document.getElementById('menu-camera');
    if (menuCamera) {
      menuCamera.addEventListener('click', function () {
        showScreen('screen-camera');
      });
    }

    var menuIssues = document.getElementById('menu-issues');
    if (menuIssues) {
      menuIssues.addEventListener('click', function () {
        showScreen('screen-issues');
      });
    }

    var menuSettings = document.getElementById('menu-settings');
    if (menuSettings) {
      menuSettings.addEventListener('click', function () {
        showScreen('screen-settings');
      });
    }
  }

  // --------------- Toast Notifications ---------------
  var toastTimeout = null;
  function showToast(message, duration) {
    duration = duration || 3000;
    console.log('[App] Toast:', message);

    var toast = document.getElementById('toast');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.remove('hidden');

    // Trigger animation
    requestAnimationFrame(function () {
      toast.classList.add('show');
    });

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(function () {
      toast.classList.remove('show');
      setTimeout(function () {
        toast.classList.add('hidden');
      }, 400);
    }, duration);
  }

  // --------------- Online/Offline Status ---------------
  function updateOnlineStatus() {
    var bar = document.getElementById('offline-bar');
    if (!bar) return;

    if (navigator.onLine) {
      bar.classList.add('hidden');
    } else {
      bar.classList.remove('hidden');
    }
  }

  function initOnlineStatus() {
    updateOnlineStatus();
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
  }

  // --------------- Camera Project Label ---------------
  function updateCameraProjectLabel() {
    var label = document.getElementById('camera-project-name');
    if (!label) return;

    if (state.currentProject) {
      var project = state.projects.find(function (p) { return p.number === state.currentProject; });
      label.textContent = project ? (project.number + ' ' + project.name) : state.currentProject;
    } else {
      label.textContent = 'No Project Selected';
    }
  }

  function updateMenuFooter() {
    var fitterEl = document.getElementById('menu-fitter-name');
    var projectEl = document.getElementById('menu-project-info');
    if (fitterEl) fitterEl.textContent = state.fitterName || 'No fitter set';
    if (projectEl) {
      if (state.currentProject) {
        var proj = state.projects.find(function (p) { return p.number === state.currentProject; });
        projectEl.textContent = proj ? (proj.number + ' ' + proj.name) : state.currentProject;
      } else {
        projectEl.textContent = 'No project selected';
      }
    }
  }

  // --------------- Settings Form ---------------
  function loadSettings() {
    var fitterInput = document.getElementById('input-fitter-name');
    var serverInput = document.getElementById('input-server-url');

    if (fitterInput) fitterInput.value = state.fitterName;
    if (serverInput) serverInput.value = state.serverUrl || window.location.origin;

    renderProjectDropdown();
    updateEditProjectButton();
  }

  function saveSettings() {
    var fitterInput = document.getElementById('input-fitter-name');
    var serverInput = document.getElementById('input-server-url');

    if (fitterInput) {
      state.fitterName = fitterInput.value.trim();
      localStorage.setItem('fitterName', state.fitterName);
    }

    if (serverInput) {
      state.serverUrl = serverInput.value.trim();
      localStorage.setItem('serverUrl', state.serverUrl);
    }

    // Save selected project
    var dropdown = document.getElementById('select-project');
    if (dropdown) {
      state.currentProject = dropdown.value;
      localStorage.setItem('currentProject', state.currentProject);
    }

    updateMenuFooter();
    updateCameraProjectLabel();
    console.log('[App] Settings saved');
    showToast('Settings saved');
  }

  function initSettingsForm() {
    var saveBtn = document.getElementById('btn-save-settings');
    if (saveBtn) {
      saveBtn.addEventListener('click', function (e) {
        e.preventDefault();
        saveSettings();
      });
    }

    var backBtn = document.getElementById('btn-settings-back');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        showScreen('screen-camera');
      });
    }

    loadSettings();
  }

  // --------------- Project Management ---------------
  function renderProjectDropdown() {
    var dropdown = document.getElementById('select-project');
    if (!dropdown) return;

    dropdown.innerHTML = '<option value="" disabled>Select a project</option>';

    state.projects.forEach(function (project) {
      var opt = document.createElement('option');
      opt.value = project.number;
      opt.textContent = project.number + ' — ' + project.name;
      if (project.number === state.currentProject) {
        opt.selected = true;
      }
      dropdown.appendChild(opt);
    });
  }

  function updateEditProjectButton() {
    var editBtn = document.getElementById('btn-edit-project');
    if (editBtn) {
      var dropdown = document.getElementById('select-project');
      if (dropdown && dropdown.value) {
        editBtn.classList.remove('hidden');
      } else {
        editBtn.classList.add('hidden');
      }
    }
  }

  function initProjectManagement() {
    var addBtn = document.getElementById('btn-add-project');
    var panel = document.getElementById('project-form-panel');
    var saveProjectBtn = document.getElementById('btn-save-project');
    var cancelProjectBtn = document.getElementById('btn-cancel-project');
    var deleteProjectBtn = document.getElementById('btn-delete-project');
    var editProjectBtn = document.getElementById('btn-edit-project');
    var dropdown = document.getElementById('select-project');

    var editingNumber = null; // track if we're editing vs adding

    // Toggle add project panel
    if (addBtn && panel) {
      addBtn.addEventListener('click', function () {
        editingNumber = null;
        document.getElementById('input-project-number').value = '';
        document.getElementById('input-project-name').value = '';
        if (deleteProjectBtn) deleteProjectBtn.classList.add('hidden');
        panel.classList.toggle('hidden');
      });
    }

    // Edit project
    if (editProjectBtn && panel) {
      editProjectBtn.addEventListener('click', function () {
        if (!dropdown || !dropdown.value) return;
        var proj = state.projects.find(function (p) { return p.number === dropdown.value; });
        if (!proj) return;
        editingNumber = proj.number;
        document.getElementById('input-project-number').value = proj.number;
        document.getElementById('input-project-name').value = proj.name;
        if (deleteProjectBtn) deleteProjectBtn.classList.remove('hidden');
        panel.classList.remove('hidden');
      });
    }

    // Save project
    if (saveProjectBtn) {
      saveProjectBtn.addEventListener('click', function () {
        var numInput = document.getElementById('input-project-number');
        var nameInput = document.getElementById('input-project-name');
        var number = numInput ? numInput.value.trim() : '';
        var name = nameInput ? nameInput.value.trim() : '';

        if (!number || !name) {
          showToast('Enter project number and name');
          return;
        }

        if (editingNumber) {
          // Update existing
          var proj = state.projects.find(function (p) { return p.number === editingNumber; });
          if (proj) {
            proj.number = number;
            proj.name = name;
          }
          if (state.currentProject === editingNumber) {
            state.currentProject = number;
            localStorage.setItem('currentProject', number);
          }
        } else {
          // Check duplicate
          var exists = state.projects.some(function (p) { return p.number === number; });
          if (exists) {
            showToast('Project number already exists');
            return;
          }
          state.projects.push({ number: number, name: name });
        }

        localStorage.setItem('projects', JSON.stringify(state.projects));
        renderProjectDropdown();
        if (panel) panel.classList.add('hidden');
        editingNumber = null;
        showToast('Project saved');
        updateEditProjectButton();
      });
    }

    // Cancel
    if (cancelProjectBtn && panel) {
      cancelProjectBtn.addEventListener('click', function () {
        panel.classList.add('hidden');
        editingNumber = null;
      });
    }

    // Delete project
    if (deleteProjectBtn) {
      deleteProjectBtn.addEventListener('click', function () {
        if (!editingNumber) return;
        state.projects = state.projects.filter(function (p) { return p.number !== editingNumber; });
        localStorage.setItem('projects', JSON.stringify(state.projects));
        if (state.currentProject === editingNumber) {
          state.currentProject = '';
          localStorage.setItem('currentProject', '');
        }
        editingNumber = null;
        renderProjectDropdown();
        if (panel) panel.classList.add('hidden');
        showToast('Project deleted');
        updateEditProjectButton();
      });
    }

    // Dropdown change
    if (dropdown) {
      dropdown.addEventListener('change', function () {
        state.currentProject = this.value;
        localStorage.setItem('currentProject', state.currentProject);
        updateEditProjectButton();
        updateCameraProjectLabel();
      });
    }
  }

  // --------------- SNAP Button ---------------
  function initSnapButton() {
    var snapBtn = document.getElementById('btn-snap');
    if (snapBtn) {
      snapBtn.addEventListener('click', function () {
        if (window.CameraModule) {
          window.CameraModule.snap();
        }
      });
    }
  }

  // --------------- Markup → Details Transition ---------------
  function initMarkupControls() {
    // Next button (markup → details)
    var nextBtn = document.getElementById('btn-markup-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', async function () {
        if (window.MarkupModule) {
          try {
            state.currentMarkupBlob = await window.MarkupModule.getMarkedUpImage();
          } catch (err) {
            console.error('[App] Error getting marked up image:', err);
          }
        }
        showScreen('screen-details');
      });
    }

    // Back button
    var backBtn = document.getElementById('btn-markup-back');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        showScreen('screen-camera');
      });
    }

    // Color buttons
    document.querySelectorAll('.color-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.color-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        if (window.MarkupModule && window.MarkupModule.setColor) {
          window.MarkupModule.setColor(btn.getAttribute('data-color'));
        }
      });
    });

    // Undo button
    var undoBtn = document.getElementById('btn-undo');
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        if (window.MarkupModule) window.MarkupModule.undo();
      });
    }

    // Clear button
    var clearBtn = document.getElementById('btn-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (window.MarkupModule) window.MarkupModule.clear();
      });
    }
  }

  // --------------- DONE Button (Details Screen) ---------------
  function initDetailsScreen() {
    var doneBtn = document.getElementById('btn-done');
    if (doneBtn) {
      doneBtn.addEventListener('click', async function () {
        var roomInput = document.getElementById('input-room');
        var notesInput = document.getElementById('input-notes');

        var room = roomInput ? roomInput.value.trim() : '';
        var notes = notesInput ? notesInput.value.trim() : '';

        if (!room) {
          showToast('Please enter a room/location');
          return;
        }

        if (!state.currentProject) {
          showToast('Please select a project in Settings first');
          return;
        }

        // Get the marked-up image (or raw image if no markup)
        var imageBlob = state.currentMarkupBlob || state.currentImageBlob;

        var issue = {
          imageBlob: imageBlob,
          room: room,
          notes: notes,
          project: state.currentProject,
          fitter: state.fitterName,
          timestamp: Date.now(),
          status: 'pending'
        };

        try {
          if (window.StorageModule) {
            await window.StorageModule.saveIssue(issue);
            console.log('[App] Issue saved successfully');
            showToast('Issue saved. Ready for next.');
          } else {
            showToast('Error: Storage not available');
            return;
          }
        } catch (err) {
          console.error('[App] Error saving issue:', err);
          showToast('Error saving issue');
          return;
        }

        // Clear inputs and state
        if (roomInput) roomInput.value = '';
        if (notesInput) notesInput.value = '';
        state.currentImageBlob = null;
        state.currentMarkupBlob = null;

        // Try to sync if online
        if (navigator.onLine && window.SyncModule) {
          window.SyncModule.syncAll();
        }

        // Navigate back to camera
        showScreen('screen-camera');
      });
    }

    // Back button
    var backBtn = document.getElementById('btn-details-back');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        showScreen('screen-markup');
      });
    }
  }

  // --------------- Voice Input (Web Speech API) ---------------
  function initVoiceInput() {
    var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.log('[App] Speech recognition not supported');
      document.querySelectorAll('.mic-btn').forEach(function (btn) {
        btn.style.display = 'none';
      });
      return;
    }

    // btn-mic-room → input-room, btn-mic-notes → input-notes
    var micMappings = {
      'btn-mic-room': 'input-room',
      'btn-mic-notes': 'input-notes'
    };

    Object.keys(micMappings).forEach(function (btnId) {
      var btn = document.getElementById(btnId);
      var inputId = micMappings[btnId];
      if (!btn) return;

      btn.addEventListener('click', function () {
        var targetInput = document.getElementById(inputId);
        if (!targetInput) return;

        var recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        btn.classList.add('listening');
        showToast('Listening...');

        recognition.onresult = function (event) {
          var transcript = event.results[0][0].transcript;
          if (targetInput.value) {
            targetInput.value += ' ' + transcript;
          } else {
            targetInput.value = transcript;
          }
          console.log('[App] Speech result:', transcript);
        };

        recognition.onerror = function (event) {
          console.error('[App] Speech error:', event.error);
          showToast('Voice input error: ' + event.error);
        };

        recognition.onend = function () {
          btn.classList.remove('listening');
        };

        try {
          recognition.start();
        } catch (err) {
          console.error('[App] Could not start speech recognition:', err);
          btn.classList.remove('listening');
        }
      });
    });
  }

  // --------------- Issues List Screen ---------------
  async function loadIssuesList() {
    var listContainer = document.getElementById('issues-list');
    var emptyState = document.getElementById('issues-empty');
    if (!listContainer) return;

    if (!window.StorageModule) {
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }

    try {
      var issues = await window.StorageModule.getIssues();
      listContainer.innerHTML = '';

      if (issues.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        return;
      }

      if (emptyState) emptyState.classList.add('hidden');

      // Sort newest first
      issues.sort(function (a, b) {
        return b.timestamp - a.timestamp;
      });

      issues.forEach(function (issue) {
        var card = document.createElement('div');
        card.className = 'issue-card';
        card.setAttribute('data-issue-id', issue.id);

        var thumbHtml = '';
        if (issue.imageBlob) {
          var url = URL.createObjectURL(issue.imageBlob);
          thumbHtml = '<img class="issue-thumb" src="' + url + '" alt="">';
        } else {
          thumbHtml = '<div class="issue-thumb"></div>';
        }

        var date = new Date(issue.timestamp);
        var dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        var statusIcon = '&#9679;'; // bullet
        var statusClass = issue.status || 'pending';

        card.innerHTML =
          thumbHtml +
          '<div class="issue-info">' +
            '<div class="issue-room">' + escapeHtml(issue.room || 'No room') + '</div>' +
            '<div class="issue-date">' + dateStr + '</div>' +
            (issue.notes ? '<div class="issue-notes-preview">' + escapeHtml(issue.notes) + '</div>' : '') +
          '</div>' +
          '<div class="issue-sync-status ' + statusClass + '" title="' + statusClass + '">' + statusIcon + '</div>';

        listContainer.appendChild(card);
      });
    } catch (err) {
      console.error('[App] Error loading issues:', err);
    }
  }

  function initIssuesScreen() {
    // Back button
    var backBtn = document.getElementById('btn-issues-back');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        showScreen('screen-camera');
      });
    }

    // Sync Now button
    var syncBtn = document.getElementById('btn-sync-now');
    if (syncBtn) {
      syncBtn.addEventListener('click', function () {
        if (!navigator.onLine) {
          showToast('Cannot sync while offline');
          return;
        }
        if (window.SyncModule) {
          showToast('Syncing...');
          window.SyncModule.syncAll().then(function () {
            loadIssuesList();
          });
        }
      });
    }
  }

  // --------------- Utility ---------------
  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  // --------------- Initialization ---------------
  async function init() {
    console.log('[App] Initializing...');

    // Initialize storage first
    if (window.StorageModule) {
      try {
        await window.StorageModule.init();
      } catch (err) {
        console.error('[App] StorageModule init error:', err);
      }
    }

    // Initialize camera
    if (window.CameraModule) {
      try {
        await window.CameraModule.init();
      } catch (err) {
        console.error('[App] CameraModule init error:', err);
      }
    }

    // Initialize markup
    if (window.MarkupModule) {
      window.MarkupModule.init();
    }

    // Initialize sync
    if (window.SyncModule) {
      window.SyncModule.init();
    }

    // Initialize all UI
    initHamburgerMenu();
    initOnlineStatus();
    initSettingsForm();
    initProjectManagement();
    initSnapButton();
    initMarkupControls();
    initDetailsScreen();
    initVoiceInput();
    initIssuesScreen();

    updateMenuFooter();

    // Show initial screen
    if (state.fitterName && state.projects.length > 0) {
      showScreen('screen-camera');
    } else {
      showScreen('screen-settings');
    }

    console.log('[App] Initialization complete');
  }

  document.addEventListener('DOMContentLoaded', init);

  // --------------- Public API ---------------
  return {
    showScreen: showScreen,
    showToast: showToast,
    state: state,
    loadIssuesList: loadIssuesList,
    escapeHtml: escapeHtml
  };
})();
