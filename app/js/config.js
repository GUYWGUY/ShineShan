/**
 * Configuration values for the ShanShine application.
 *
 * These values are used throughout the frontend to determine
 * environment specific settings such as the URL to the backend Apps
 * Script web application, CORS restrictions, notification timing
 * and the default timezone. Update APP_SCRIPT_URL once you deploy
 * your Google Apps Script backend and modify other values as needed.
 */
(function() {
  const Config = {
    /**
     * The URL of the published Google Apps Script Web App. Replace
     * this placeholder with your actual deployed URL when ready.
     */
    APP_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbwrOIaCm_FuSIlmmgMKcj39R7sMsvmZ0oobnw7axNusBMU9LCk15JLUxrUYjd1AnBKG/exec",

    /**
     * Domain allowed to call the backend. This must match the
     * ALLOWED_ORIGIN setting on the backend to avoid CORS errors.
     */
    ALLOWED_ORIGIN: "https://guywguy.github.io/ShineShan/",

    /**
     * Deadlines thresholds in hours before due date. Used to
     * calculate when to show warning or danger colours on tasks.
     */
    DEADLINE_THRESHOLDS: {
      warning: 72, // 3 days
      danger: 24   // 1 day
    },

    /**
     * Default reminder interval (in days) for sending recurring
     * notifications about goals and tasks. Client can modify this
     * via settings.
     */
    DEFAULT_REMINDER_INTERVAL_DAYS: 14,

    /**
     * Fallback timezone for date formatting. Each user may set
     * their own timezone in settings.csv; use this if not set.
     */
    TIMEZONE: "Asia/Jerusalem"
  };

  // Expose Config to global scope
  window.Config = Config;
})();
