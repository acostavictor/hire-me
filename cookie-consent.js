(function(){
  'use strict';
  var key='fh-cookie-choice';
  var banner=document.createElement('section');banner.className='cookie-banner';banner.setAttribute('aria-label','Cookie preferences');
  var footer=document.querySelector('footer .container');var settings=document.createElement('button');settings.type='button';settings.className='cookie-settings';footer.appendChild(settings);document.body.appendChild(banner);
  function es(){return document.documentElement.lang==='es';}
  function draw(){var sp=es();settings.textContent=sp?'Configuración de cookies':'Cookie settings';banner.setAttribute('aria-label',sp?'Preferencias de cookies':'Cookie preferences');banner.innerHTML='<strong>'+(sp?'Tus preferencias de cookies':'Your cookie choices')+'</strong><p>'+(sp?'FastHire usa almacenamiento necesario para el inicio de sesión y tus preferencias. El contenido opcional de YouTube puede usar cookies o almacenamiento de terceros.':'FastHire uses necessary storage for sign-in and your preferences. Optional YouTube content may use third-party cookies or storage.')+'</p><div class="cookie-actions"><button type="button" data-choice="rejected">'+(sp?'Rechazar opcionales':'Reject optional')+'</button><button type="button" data-choice="accepted">'+(sp?'Aceptar opcionales':'Accept optional')+'</button></div>';banner.hidden=!!localStorage.getItem(key);}
  banner.addEventListener('click',function(e){var b=e.target.closest('[data-choice]');if(!b)return;localStorage.setItem(key,b.dataset.choice);draw();window.dispatchEvent(new Event('fasthire-cookie-change'));});
  settings.addEventListener('click',function(){banner.hidden=false;banner.querySelector('button').focus();});window.addEventListener('fasthire-language-change',draw);draw();
})();
