'use strict';

/**
 * IndexedDB Storage Module
 * Provides an async/await interface for offline issue storage.
 */

window.StorageModule = (function () {
  var DB_NAME = 'fps-issues-db';
  var DB_VERSION = 1;
  var STORE_NAME = 'issues';
  var db = null;

  /**
   * Initialize the database — create/upgrade object stores as needed.
   * @returns {Promise<void>}
   */
  function init() {
    return new Promise(function (resolve, reject) {
      if (db) {
        console.log('[Storage] Already initialized');
        resolve();
        return;
      }

      console.log('[Storage] Opening database:', DB_NAME, 'v' + DB_VERSION);

      var request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = function (event) {
        console.log('[Storage] Upgrade needed, creating object stores');
        var database = event.target.result;

        if (!database.objectStoreNames.contains(STORE_NAME)) {
          var store = database.createObjectStore(STORE_NAME, {
            keyPath: 'id',
            autoIncrement: true
          });

          store.createIndex('status', 'status', { unique: false });
          store.createIndex('timestamp', 'timestamp', { unique: false });

          console.log('[Storage] Object store created with indexes');
        }
      };

      request.onsuccess = function (event) {
        db = event.target.result;
        console.log('[Storage] Database opened successfully');

        db.onerror = function (event) {
          console.error('[Storage] Database error:', event.target.error);
        };

        resolve();
      };

      request.onerror = function (event) {
        console.error('[Storage] Error opening database:', event.target.error);
        reject(event.target.error);
      };

      request.onblocked = function () {
        console.warn('[Storage] Database open blocked — close other tabs');
      };
    });
  }

  /**
   * Get a transaction and object store.
   * @param {string} mode - 'readonly' or 'readwrite'
   * @returns {{ transaction: IDBTransaction, store: IDBObjectStore }}
   */
  function getStore(mode) {
    if (!db) {
      throw new Error('Database not initialized. Call init() first.');
    }
    var transaction = db.transaction(STORE_NAME, mode);
    var store = transaction.objectStore(STORE_NAME);
    return { transaction: transaction, store: store };
  }

  /**
   * Save a new issue to the database.
   * @param {Object} issue - The issue object to save
   * @returns {Promise<number>} - The auto-generated ID
   */
  function saveIssue(issue) {
    return new Promise(function (resolve, reject) {
      try {
        var ref = getStore('readwrite');
        var request = ref.store.add(issue);

        request.onsuccess = function (event) {
          var id = event.target.result;
          console.log('[Storage] Issue saved with id:', id);
          resolve(id);
        };

        request.onerror = function (event) {
          console.error('[Storage] Error saving issue:', event.target.error);
          reject(event.target.error);
        };
      } catch (err) {
        console.error('[Storage] Error in saveIssue:', err);
        reject(err);
      }
    });
  }

  /**
   * Get all issues from the database.
   * @returns {Promise<Array>}
   */
  function getIssues() {
    return new Promise(function (resolve, reject) {
      try {
        var ref = getStore('readonly');
        var request = ref.store.getAll();

        request.onsuccess = function (event) {
          var issues = event.target.result || [];
          console.log('[Storage] Retrieved', issues.length, 'issues');
          resolve(issues);
        };

        request.onerror = function (event) {
          console.error('[Storage] Error getting issues:', event.target.error);
          reject(event.target.error);
        };
      } catch (err) {
        console.error('[Storage] Error in getIssues:', err);
        reject(err);
      }
    });
  }

  /**
   * Get a single issue by ID.
   * @param {number} id
   * @returns {Promise<Object|undefined>}
   */
  function getIssue(id) {
    return new Promise(function (resolve, reject) {
      try {
        var ref = getStore('readonly');
        var request = ref.store.get(id);

        request.onsuccess = function (event) {
          resolve(event.target.result);
        };

        request.onerror = function (event) {
          console.error('[Storage] Error getting issue:', event.target.error);
          reject(event.target.error);
        };
      } catch (err) {
        console.error('[Storage] Error in getIssue:', err);
        reject(err);
      }
    });
  }

  /**
   * Update an existing issue by ID.
   * @param {number} id
   * @param {Object} updates - Fields to merge into the existing issue
   * @returns {Promise<void>}
   */
  function updateIssue(id, updates) {
    return new Promise(function (resolve, reject) {
      try {
        var ref = getStore('readwrite');
        var getRequest = ref.store.get(id);

        getRequest.onsuccess = function (event) {
          var issue = event.target.result;
          if (!issue) {
            reject(new Error('Issue not found: ' + id));
            return;
          }

          // Merge updates
          Object.keys(updates).forEach(function (key) {
            issue[key] = updates[key];
          });

          var putRequest = ref.store.put(issue);

          putRequest.onsuccess = function () {
            console.log('[Storage] Issue updated:', id);
            resolve();
          };

          putRequest.onerror = function (event) {
            console.error('[Storage] Error updating issue:', event.target.error);
            reject(event.target.error);
          };
        };

        getRequest.onerror = function (event) {
          console.error('[Storage] Error fetching issue for update:', event.target.error);
          reject(event.target.error);
        };
      } catch (err) {
        console.error('[Storage] Error in updateIssue:', err);
        reject(err);
      }
    });
  }

  /**
   * Delete an issue by ID.
   * @param {number} id
   * @returns {Promise<void>}
   */
  function deleteIssue(id) {
    return new Promise(function (resolve, reject) {
      try {
        var ref = getStore('readwrite');
        var request = ref.store.delete(id);

        request.onsuccess = function () {
          console.log('[Storage] Issue deleted:', id);
          resolve();
        };

        request.onerror = function (event) {
          console.error('[Storage] Error deleting issue:', event.target.error);
          reject(event.target.error);
        };
      } catch (err) {
        console.error('[Storage] Error in deleteIssue:', err);
        reject(err);
      }
    });
  }

  /**
   * Get all issues with status 'pending'.
   * @returns {Promise<Array>}
   */
  function getPendingIssues() {
    return new Promise(function (resolve, reject) {
      try {
        var ref = getStore('readonly');
        var index = ref.store.index('status');
        var request = index.getAll('pending');

        request.onsuccess = function (event) {
          var issues = event.target.result || [];
          console.log('[Storage] Pending issues:', issues.length);
          resolve(issues);
        };

        request.onerror = function (event) {
          console.error('[Storage] Error getting pending issues:', event.target.error);
          reject(event.target.error);
        };
      } catch (err) {
        console.error('[Storage] Error in getPendingIssues:', err);
        reject(err);
      }
    });
  }

  // --------------- Public API ---------------
  return {
    init: init,
    saveIssue: saveIssue,
    getIssues: getIssues,
    getIssue: getIssue,
    updateIssue: updateIssue,
    deleteIssue: deleteIssue,
    getPendingIssues: getPendingIssues
  };
})();
