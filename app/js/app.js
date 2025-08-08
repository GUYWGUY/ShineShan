/**
 * Main entry point for ShanShine.
 *
 * This script registers the service worker, requests notification
 * permissions and defines helper functions to fetch data from the
 * backend. It also exposes a simple long‑press listener used on
 * task items to open the dependencies modal. Real network calls are
 * stubbed until the backend is deployed. When available, set
 * Config.APP_SCRIPT_URL and remove the mock data.
 */
(function() {
  // Register the service worker for offline support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  }

  // Request notification permission on load
  if ('Notification' in window) {
    // Ask permission only if not already granted or denied
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }

  /**
   * Show a browser notification if permission is granted.
   *
   * @param {string} title Notification title
   * @param {string} body Notification body text
   */
  function showNotification(title, body) {
    if (Notification.permission === 'granted') {
      navigator.serviceWorker.getRegistration().then(reg => {
        if (reg) {
          reg.showNotification(title, { body });
        } else {
          new Notification(title, { body });
        }
      });
    }
  }

  /**
   * Schedule a notification for a task based on its due date. The
   * notification will fire some hours before the due date as
   * configured in Config.DEADLINE_THRESHOLDS. This uses
   * setTimeout, meaning it will work only while the app is open;
   * future enhancements could use the Notifications API with
   * triggers when available.
   *
   * @param {Object} task The task object containing title and dueDatetime
   */
  function scheduleTaskNotification(task) {
    const due = new Date(task.dueDatetime);
    const now = new Date();
    const warningMillis = Config.DEADLINE_THRESHOLDS.warning * 60 * 60 * 1000;
    const dangerMillis = Config.DEADLINE_THRESHOLDS.danger * 60 * 60 * 1000;
    const diff = due - now;
    if (diff > warningMillis) {
      setTimeout(() => {
        showNotification(`תזכורת למשימה`, `${task.title} מתקרב למועד הסיום`);
      }, diff - warningMillis);
    } else if (diff > dangerMillis) {
      setTimeout(() => {
        showNotification(`משימה דחופה!`, `${task.title} צריך להסתיים תוך יום`);
      }, diff - dangerMillis);
    }
  }

  /**
   * Fetch goals from the backend. When the backend is not yet
   * deployed, returns mock data for demonstration. Once the
   * APP_SCRIPT_URL is configured, this function will request the
   * real data.
   *
   * @returns {Promise<Array<Object>>}
   */
  async function fetchGoals() {
    if (!Config.APP_SCRIPT_URL) {
      // Mock data for demonstration
      return [
        { id: '1', title: 'סיום פרויקט גמר', icon: '🎓', status: 'בביצוע' },
        { id: '2', title: 'ללמוד אנגלית', icon: '📚', status: 'חדש' }
      ];
    }
    try {
      const res = await fetch(`${Config.APP_SCRIPT_URL}?endpoint=goals`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Network response was not ok');
      return await res.json();
    } catch (err) {
      console.error(err);
      return [];
    }
  }

  /**
   * Fetch tasks for a given goal. Returns mock data if backend URL
   * isn't configured yet.
   *
   * @param {string} goalId
   * @returns {Promise<Array<Object>>}
   */
  async function fetchTasks(goalId) {
    if (!Config.APP_SCRIPT_URL) {
      // Example tasks for demonstration
      if (goalId === '1') {
        return [
          { id: 't1', title: 'לכתוב תכנית עבודה', status: 1, dueDatetime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString() },
          { id: 't2', title: 'לערוך מצגת', status: 0, dueDatetime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString() }
        ];
      }
      return [];
    }
    try {
      const res = await fetch(`${Config.APP_SCRIPT_URL}?endpoint=tasks&goal_id=${goalId}`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Network response was not ok');
      return await res.json();
    } catch (err) {
      console.error(err);
      return [];
    }
  }

  /**
   * Helper to attach a long‑press event to an element. After
   * pressing for 500ms the callback fires. Lifting the finger
   * cancels the action.
   *
   * @param {HTMLElement} el Element to attach handler
   * @param {Function} callback Callback to invoke on long press
   */
  function attachLongPress(el, callback) {
    let timeoutId;
    el.addEventListener('mousedown', (e) => {
      timeoutId = setTimeout(() => {
        callback(e);
      }, 500);
    });
    el.addEventListener('mouseup', () => clearTimeout(timeoutId));
    el.addEventListener('mouseleave', () => clearTimeout(timeoutId));
    el.addEventListener('touchstart', (e) => {
      timeoutId = setTimeout(() => {
        callback(e);
      }, 500);
    });
    el.addEventListener('touchend', () => clearTimeout(timeoutId));
    el.addEventListener('touchmove', () => clearTimeout(timeoutId));
  }

  // Export helpers globally so that views can use them
  window.AppHelpers = {
    fetchGoals,
    fetchTasks,
    scheduleTaskNotification,
    attachLongPress
  };
})();