/**
 * Splash screen view.
 *
 * Shows the brand logo and an entry button. This is the first
 * screen users see when they open the app. Upon clicking the
 * button, navigation moves to the home view.
 */
(function() {
  window.Views = window.Views || {};
  window.Views.splash = function() {
    const app = document.getElementById('app');
    app.innerHTML = '';
    const container = UIKit.createElement('div', { className: 'splash-container' });
    const img = UIKit.createElement('img', { src: './app/assets/splash.png', alt: 'ShanShine' });
    const title = UIKit.createElement('h1', {}, ['ShanShine']);
    const btn = UIKit.createButton('התחל', {
      onclick: () => {
        location.hash = '#home';
      }
    });
    container.appendChild(img);
    container.appendChild(title);
    container.appendChild(btn);
    app.appendChild(container);
  };
})();