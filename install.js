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
    document.getElementById('installTitle').textContent = spanish ? 'Instalar FastHire' : 'Install FastHire';
    document.getElementById('installInstructions').textContent = ios
      ? (spanish ? 'En el menú Compartir del navegador, pulsa «Añadir a pantalla de inicio» y después «Añadir». Si no aparece, abre esta página en Safari y vuelve a intentarlo.' : 'Open your browser’s Share menu, tap “Add to Home Screen”, then tap “Add”. If you do not see it, open this page in Safari and try again.')
      : (spanish ? 'Abre el menú del navegador (⋮), pulsa «Instalar aplicación» o «Añadir a pantalla de inicio» y confirma.' : 'Open your browser menu (⋮), tap “Install app” or “Add to Home screen”, and confirm.');
    document.getElementById('installClose').textContent = spanish ? 'Cerrar' : 'Close';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('service-worker.js').catch(function () {});
})();
