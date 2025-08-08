/**
 * UI Kit – reusable components for ShanShine.
 *
 * This module exposes helper functions that build DOM elements
 * consistently with the application’s pastel design. Since this
 * application does not use a framework, composing UI elements in a
 * structured way is helpful for keeping the code readable.
 */
(function() {
  /**
   * Create an element with attributes and child nodes.
   *
   * @param {string} tag The tag name
   * @param {Object} attrs Attributes or properties (id, className, etc.)
   * @param {Array<Node|string>} children Child nodes or strings
   * @returns {HTMLElement}
   */
  function createElement(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === 'className') {
        el.className = value;
      } else if (key === 'dataset') {
        Object.entries(value).forEach(([dataKey, dataVal]) => {
          el.dataset[dataKey] = dataVal;
        });
      } else if (key in el) {
        el[key] = value;
      } else {
        el.setAttribute(key, value);
      }
    });
    children.forEach(child => {
      if (child instanceof Node) {
        el.appendChild(child);
      } else {
        el.appendChild(document.createTextNode(child));
      }
    });
    return el;
  }

  /**
   * Create a button with default ShanShine styling. Additional
   * attributes and event handlers can be passed via attrs.
   *
   * @param {string} label The button text
   * @param {Object} attrs Additional attributes (e.g. onClick)
   */
  function createButton(label, attrs = {}) {
    const btn = createElement('button', Object.assign({ className: 'btn' }, attrs), [label]);
    return btn;
  }

  /**
   * Show a toast message at the bottom of the screen. The toast
   * automatically disappears after a short delay.
   *
   * @param {string} message The message to display
   * @param {number} duration How long to show the toast (ms)
   */
  function showToast(message, duration = 3000) {
    const toast = createElement('div', {
      className: 'toast',
      style: `position:fixed;bottom:1rem;right:1rem;background-color:var(--color-surface);color:var(--color-text-primary);padding:0.5rem 1rem;border-radius:4px;box-shadow:0 2px 4px rgba(0,0,0,0.2);z-index:2000;`
    }, [message]);
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, duration);
  }

  /**
   * Show a modal overlay with provided content. Clicking outside the
   * modal closes it. The caller should provide callback to handle
   * custom buttons inside the modal.
   *
   * @param {Node} content The modal content
   */
  function showModal(content) {
    const overlay = createElement('div', {
      style: `position:fixed;top:0;left:0;width:100%;height:100%;background-color:rgba(0,0,0,0.4);display:flex;justify-content:center;align-items:center;z-index:1500;`
    });
    const modal = createElement('div', {
      style: `background-color:var(--color-surface);color:var(--color-text-primary);padding:1.5rem;border-radius:8px;min-width:300px;max-width:90%;box-shadow:0 4px 8px rgba(0,0,0,0.3);`
    });
    modal.appendChild(content);
    overlay.appendChild(modal);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.remove();
      }
    });
    document.body.appendChild(overlay);
    return overlay;
  }

  // Expose utilities globally
  window.UIKit = {
    createElement,
    createButton,
    showToast,
    showModal
  };
})();