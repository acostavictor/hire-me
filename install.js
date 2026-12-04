(function () {
  'use strict';
  var pendingPrompt = null;
  var button = document.getElementById('installButton');
  var dialog = document.getElementById('installDialog');
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    pendingPrompt = event;
  });
  window.addEventListener('appinstalled', function () { pendingPrompt = null; button.hidden = true; });
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) button.hidden = true;
  button.addEventListener('click', async function () {
    if (pendingPrompt) {
      var prompt = pendingPrompt;
      pendingPrompt = null;
      await prompt.prompt();
      return;
    }
    var spanish = document.documentElement.lang === 'es';
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    document.getElementById('installTitle').textContent = spanish ? 'Añadir FastHire a la pantalla de inicio' : 'Add FastHire to your home screen';
    document.getElementById('installInstructions').textContent = ios
      ? (spanish ? 'En Safari, pulse Compartir y después “Añadir a pantalla de inicio”.' : 'In Safari, tap Share, then choose “Add to Home Screen”.')
      : (spanish ? 'Abra el menú del navegador y elija “Instalar aplicación” o “Añadir a pantalla de inicio”.' : 'Open your browser’s menu and choose “Install app” or “Add to Home screen”.');
    document.getElementById('installClose').textContent = spanish ? 'Cerrar' : 'Close';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('service-worker.js').catch(function () {});
})();
