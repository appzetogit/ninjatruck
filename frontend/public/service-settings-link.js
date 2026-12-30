// Adds a "Service settings" button to the admin panel, whose own source is not
// on this server. Loaded from index.html.
(() => {
  const link = document.createElement('a');
  link.href = '/service-settings.html';
  link.textContent = 'Service settings';
  link.style.cssText =
    'position:fixed;right:16px;bottom:16px;z-index:40;padding:10px 16px;border-radius:999px;background:#0b1220;color:#fff;font:600 14px Outfit,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.25)';
  const update = () => {
    const show = /^\/admin(\/|$)/.test(location.pathname) && location.pathname !== '/admin/login' && localStorage.getItem('adminToken');
    link.style.display = show ? '' : 'none';
  };
  document.body.append(link);
  update();
  // The panel changes pages without reloading.
  setInterval(update, 1000);
})();
