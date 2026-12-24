// Runs before the first paint so a dark page never flashes white.
(function () {
  var theme = 'system';
  try {
    theme = localStorage.getItem('termwise-theme') || 'system';
  } catch (error) {
    /* Storage is blocked: follow the system. */
  }
  var dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
