'use strict';

/**
 * Sync Module
 * Handles pushing pending issues to the server and auto-sync logic.
 */

window.SyncModule = (function () {
  var autoSyncInterval = null;
  var AUTO_SYNC_PERIOD = 30000; // 30 seconds
  var isSyncing = false;

  /**
   * Initialize sync module — wire up online event listener.
   */
  function init() {
    console.log('[Sync] Initializing...');

    // Sync when coming back online
    window.addEventListener('online', function () {
      console.log('[Sync] Device came online, triggering sync');
      syncAll();
    });

    // Start auto-sync if online
    if (navigator.onLine) {
      startAutoSync();
    }

    window.addEventListener('online', startAutoSync);
    window.addEventListener('offline', stopAutoSync);

    console.log('[Sync] Initialized');
  }

  /**
   * Sync a single issue to the server.
   * @param {Object} issue - The issue object from IndexedDB
   * @returns {Promise<boolean>} - true if synced successfully
   */
  async function syncIssue(issue) {
    var serverUrl = localStorage.getItem('serverUrl');
    if (!serverUrl) {
      console.error('[Sync] No server URL configured');
      return false;
    }

    // Ensure URL doesn't have trailing slash
    serverUrl = serverUrl.replace(/\/+$/, '');
    var endpoint = serverUrl + '/api/issues';

    console.log('[Sync] Syncing issue:', issue.id, 'to', endpoint);

    try {
      var formData = new FormData();

      // Append image blob if present
      if (issue.imageBlob) {
        formData.append('image', issue.imageBlob, 'issue-' + issue.id + '.jpg');
      }

      // Append metadata as JSON fields
      formData.append('room', issue.room || '');
      formData.append('notes', issue.notes || '');
      formData.append('project', issue.project || '');
      formData.append('fitter', issue.fitter || '');
      formData.append('timestamp', String(issue.timestamp || Date.now()));

      var response = await fetch(endpoint, {
        method: 'POST',
        body: formData
      });

      if (response.ok) {
        // Update status to 'synced' in IndexedDB
        if (window.StorageModule) {
          await window.StorageModule.updateIssue(issue.id, { status: 'synced' });
        }
        console.log('[Sync] Issue synced successfully:', issue.id);
        updateSyncStatusUI(issue.id, 'synced');
        return true;
      } else {
        var errorText = await response.text().catch(function () { return 'Unknown error'; });
        console.error('[Sync] Server responded with', response.status, ':', errorText);

        // Update status to 'failed'
        if (window.StorageModule) {
          await window.StorageModule.updateIssue(issue.id, { status: 'failed' });
        }
        updateSyncStatusUI(issue.id, 'failed');
        return false;
      }
    } catch (err) {
      console.error('[Sync] Network error syncing issue:', issue.id, err);

      // Update status to 'failed'
      try {
        if (window.StorageModule) {
          await window.StorageModule.updateIssue(issue.id, { status: 'failed' });
        }
      } catch (updateErr) {
        console.error('[Sync] Error updating issue status:', updateErr);
      }

      updateSyncStatusUI(issue.id, 'failed');
      return false;
    }
  }

  /**
   * Sync all pending issues sequentially.
   * @returns {Promise<{ synced: number, failed: number }>}
   */
  async function syncAll() {
    if (isSyncing) {
      console.log('[Sync] Already syncing, skipping');
      return { synced: 0, failed: 0 };
    }

    if (!navigator.onLine) {
      console.log('[Sync] Offline, cannot sync');
      return { synced: 0, failed: 0 };
    }

    if (!window.StorageModule) {
      console.error('[Sync] StorageModule not available');
      return { synced: 0, failed: 0 };
    }

    isSyncing = true;
    var results = { synced: 0, failed: 0 };

    try {
      var pendingIssues = await window.StorageModule.getPendingIssues();

      // Also retry failed issues
      var allIssues = await window.StorageModule.getIssues();
      var failedIssues = allIssues.filter(function (issue) {
        return issue.status === 'failed';
      });

      var toSync = pendingIssues.concat(failedIssues);

      if (toSync.length === 0) {
        console.log('[Sync] No issues to sync');
        isSyncing = false;
        return results;
      }

      console.log('[Sync] Syncing', toSync.length, 'issues');

      // Sync sequentially to avoid overwhelming the server
      for (var i = 0; i < toSync.length; i++) {
        var success = await syncIssue(toSync[i]);
        if (success) {
          results.synced++;
        } else {
          results.failed++;
        }
      }

      console.log('[Sync] Sync complete:', results.synced, 'synced,', results.failed, 'failed');

      // Show toast with results
      if (window.App) {
        if (results.synced > 0) {
          window.App.showToast(results.synced + ' issue(s) synced');
        }
        if (results.failed > 0) {
          window.App.showToast(results.failed + ' issue(s) failed to sync', 4000);
        }
      }

      // Refresh the issues list UI if visible
      refreshIssuesListUI();
    } catch (err) {
      console.error('[Sync] Error during syncAll:', err);
    }

    isSyncing = false;
    return results;
  }

  /**
   * Start periodic auto-sync (every 30 seconds when online).
   */
  function startAutoSync() {
    if (autoSyncInterval) return; // Already running

    console.log('[Sync] Starting auto-sync (every', AUTO_SYNC_PERIOD / 1000, 's)');

    autoSyncInterval = setInterval(async function () {
      if (!navigator.onLine) return;

      // Only sync if there are pending issues
      try {
        if (window.StorageModule) {
          var pending = await window.StorageModule.getPendingIssues();
          if (pending.length > 0) {
            console.log('[Sync] Auto-sync triggered,', pending.length, 'pending');
            await syncAll();
          }
        }
      } catch (err) {
        console.error('[Sync] Auto-sync error:', err);
      }
    }, AUTO_SYNC_PERIOD);
  }

  /**
   * Stop periodic auto-sync.
   */
  function stopAutoSync() {
    if (autoSyncInterval) {
      console.log('[Sync] Stopping auto-sync');
      clearInterval(autoSyncInterval);
      autoSyncInterval = null;
    }
  }

  /**
   * Update sync status icon in the issues list UI.
   */
  function updateSyncStatusUI(issueId, status) {
    var statusEl = document.querySelector('[data-issue-id="' + issueId + '"] .issue-status');
    if (statusEl) {
      statusEl.textContent = status;
      statusEl.className = 'issue-status status-' + status;
    }
  }

  /**
   * Refresh the issues list UI if it is currently displayed.
   */
  function refreshIssuesListUI() {
    if (window.App && typeof window.App.loadIssuesList === 'function') {
      var issuesScreen = document.getElementById('screen-issues');
      if (issuesScreen && !issuesScreen.classList.contains('hidden')) {
        window.App.loadIssuesList();
      }
    }
  }

  // --------------- Public API ---------------
  return {
    init: init,
    syncIssue: syncIssue,
    syncAll: syncAll,
    startAutoSync: startAutoSync,
    stopAutoSync: stopAutoSync,
    refreshIssuesListUI: refreshIssuesListUI
  };
})();
