/**
 * Simple hash‑based router for the ShanShine SPA.
 *
 * Views register themselves on the global `Views` object. When the
 * hash portion of the URL changes, the corresponding view function
 * is called to render content into the #app container.
 */
(function() {
  // Ensure global Views object exists
  window.Views = window.Views || {};

  /**
   * Navigate to a given route. The route is the part after the `#`
   * in the URL. If no route is specified, fall back to the splash
   * screen.
   *
   * @param {string} hash The hash from the URL, including the `#`.
   */
  function navigate(hash) {
    const name = (hash || '').replace(/^#/, '') || 'splash';
    const viewFn = window.Views[name];
    if (typeof viewFn === 'function') {
      viewFn();
    } else {
      console.error('View not found:', name);
    }
  }

  // Listen for changes in the URL hash
  window.addEventListener('hashchange', () => navigate(location.hash));

  // On page load, render the initial view
  window.addEventListener('DOMContentLoaded', () => {
    navigate(location.hash);
  });

  // Expose navigate if manual navigation is needed
  window.Router = { navigate };
})();