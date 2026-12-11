import { phoneLinks } from './phone-links.mjs';
import { shareUrl } from './share-job.mjs';
import { adzunaPay, adzunaLocation, adzunaSummary } from './adzuna-display.mjs?v=20261205-clean';
import { testingWorkers } from './testing-workers.mjs';
import { homeMarkup } from './home.mjs';
/* Limited-release interface. Data access is enforced by Firestore rules. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, reload, signOut, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
let getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, serverTimestamp, deleteField, connectFirestoreEmulator, writeBatch;
import { VIDEOS, QUESTIONS, FLASHCARDS, watchedCount, earnedBadges } from './learning-content.mjs';
import { distanceMiles } from './geo.mjs';

const config = { apiKey: 'AIzaSyCbqVXBIVyd9quZH_PsZtfPE_qz8o12GkQ', authDomain: 'fasthire-82f2b.firebaseapp.com', projectId: 'fasthire-82f2b', storageBucket: 'fasthire-82f2b.firebasestorage.app', messagingSenderId: '60937280596', appId: '1:60937280596:web:e46515f48063d3513821c1' };
// The local test switch is accepted only on loopback and uses a demo project.
const useEmulators = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('emulator') === '1';
const firebase = initializeApp(useEmulators ? {...config, projectId:'demo-fasthire-rules'} : config), auth = initializeAuth(firebase, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
if (useEmulators) { connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true}); }
const main = document.querySelector('#main'), nav = document.querySelector('#nav'), account = document.querySelector('#account');
let language = localStorage.getItem('fh-language') === 'es' ? 'es' : 'en', profile = null, busy = false, learning = null, learningShared = false;
const T = (en, es) => language === 'es' ? es : en;
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f = (name, label, type='text', extra='') => `<label>${label}<input name="${name}" type="${type}" ${extra}></label>`;
const button = (label, action, extra='') => `<button class="btn" type="${action ? 'button' : 'submit'}" ${action ? `data-action="${action}"` : ''} ${extra}>${label}</button>`;
const val = (form, name) => String(new FormData(form).get(name) || '').trim();
const url = hash => { location.hash = hash; };
const user = () => auth.currentUser;
const ref = (path, id) => doc(db, path, id);
const card = body => `<section class="launch-card">${body}</section>`;
const filterInput = () => `<label class="launch-filter">${T('Filter by trade, city, state, or ZIP','Filtrar por oficio, ciudad, estado o código postal')}<input type="search" data-filter placeholder="${T('Type to filter','Escribe para filtrar')}"></label>`;
const searchableCard = (body, terms) => `<section class="launch-card" data-search="${escape(terms.toLowerCase())}">${body}</section>`;
const resultCard = (body, item, source) => `<section class="launch-card" data-result data-search="${escape([item.title,item.name,item.trade,item.secondaryTrades,item.city,item.state,item.zip,item.company].join(' ').toLowerCase())}" data-zip="${escape(item.zip||'')}" data-source="${source}" data-lat="${Number.isFinite(item.latitude)?item.latitude:''}" data-lon="${Number.isFinite(item.longitude)?item.longitude:''}" data-pay="${Number(item.payRate)||0}">${body}</section>`;
const searchFilters = jobs => `<form class="launch-card launch-form" data-search-form><h2>${T('Filter results','Filtrar resultados')}</h2><label>${T('Trade, keyword, city or state','Oficio, palabra clave, ciudad o estado')}<input name="keyword" type="search"></label><label>${T('ZIP code','Código postal')}<input name="zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="32801"></label><label>${T('Distance from ZIP','Distancia desde el código postal')}<select name="radius"><option value="">${T('Any distance','Cualquier distancia')}</option>${[10,25,50,100,250].map(n=>`<option value="${n}">${n} ${T('miles','millas')}</option>`).join('')}</select></label>${jobs?`<label>${T('Listing source','Origen del anuncio')}<select name="source"><option value="">${T('All jobs','Todos los empleos')}</option><option value="fasthire">FastHire</option><option value="adzuna">Adzuna</option></select></label><label>${T('Minimum hourly pay (FastHire jobs only)','Pago mínimo por hora (solo empleos FastHire)')}<input name="pay" type="number" min="0" step="1"></label>`:''}<div class="launch-actions"><button class="btn" type="submit">${T('Apply filters','Aplicar filtros')}</button><button class="btn secondary" type="reset">${T('Clear','Limpiar')}</button></div><p class="muted">${T('Distance is an estimate between Census ZIP-area points. Listings without a known ZIP or coordinates are excluded when a radius is selected.','La distancia es una estimación entre puntos de zonas postales del censo. Los anuncios sin código postal ni coordenadas conocidas se excluyen al elegir una distancia.')}</p><p data-filter-status role="status"></p></form>`;
let zipAreas;
const jobFilterState = new Map();
const searchVersions = new WeakMap();
const filterNames = ['keyword','zip','radius','source','pay'];

function jobSearchForm(worker) {
  return `<form class="launch-card launch-form job-search" data-search-form data-job-search>
    <div class="job-search-fields"><label>${T('Trade, keyword, city or state','Oficio, palabra clave, ciudad o estado')}<input name="keyword" type="search"></label>
    <label>${T('ZIP code','Código postal')}<input name="zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="32801"></label></div>
    <details><summary>${T('More filters','Más filtros')}</summary>
      <label>${T('Distance from ZIP','Distancia desde el código postal')}<select name="radius"><option value="">${T('Any distance','Cualquier distancia')}</option>${[10,25,50,100,250].map(n=>`<option value="${n}">${n} ${T('miles','millas')}</option>`).join('')}</select></label>
      ${worker?`<label>${T('Listing source','Origen del anuncio')}<select name="source"><option value="">${T('All jobs','Todos los empleos')}</option><option value="fasthire">FastHire</option><option value="adzuna">Adzuna</option></select></label><label>${T('Minimum hourly pay (FastHire only)','Pago mínimo por hora (solo FastHire)')}<input name="pay" type="number" min="0" step="1"></label>`:''}
      <p class="muted small">${T('Distance searches exclude listings without a usable location.','La búsqueda por distancia excluye anuncios sin ubicación válida.')}</p>
    </details>
    <div class="launch-actions"><button class="btn" type="submit" disabled>${T('Apply filters','Aplicar filtros')}</button><button class="btn secondary" type="reset" disabled>${T('Clear','Limpiar')}</button></div>
    <p data-filter-status role="status"></p><p data-active-filters class="muted small" hidden></p>
  </form>`;
}

function updateJobFilterSummary(form, values) {
  const summary=form.querySelector('[data-active-filters]');
  const filters=[values.keyword,values.zip,values.radius&&`${values.radius} ${T('mi','mi')}`,
    {fasthire:'FastHire',adzuna:'Adzuna'}[values.source],values.pay&&`$${values.pay}/${T('hr','h')} ${T('min.','mín.')}`].filter(Boolean);
  summary.hidden=!filters.length;
  summary.textContent=filters.length ? `${T('Applied','Aplicados')}: ${filters.join(' · ')}` : '';
}

async function applySearch(form) {
  const values=Object.fromEntries(filterNames.map(name=>[name,val(form,name)]));
  const {zip,source}=values, keyword=values.keyword.toLowerCase(), radius=Number(values.radius), pay=Number(values.pay);
  const version=(searchVersions.get(form)||0)+1;
  searchVersions.set(form,version);
  const current=()=>form.isConnected&&searchVersions.get(form)===version;
  const status=form.querySelector('[data-filter-status]');
  if(radius&&!/^\d{5}$/.test(zip)) {status.textContent=T('Enter a five-digit ZIP code for a distance search.','Introduce un código postal de cinco dígitos para buscar por distancia.');return;}
  if(radius) {try { if(!zipAreas) {const response=await fetch('./zip-areas.json');if(!response.ok)throw Error();zipAreas=await response.json();} if(!current())return; if(!zipAreas[zip]) {status.textContent=T('This ZIP is not in the Census area dataset. Try another ZIP.','Este código postal no está en los datos del censo. Prueba otro.');return;} } catch(_) {if(current())status.textContent=T('Distance search is unavailable. Try again later.','La búsqueda por distancia no está disponible. Inténtalo más tarde.');return;} }
  let shown=0, unknown=0; for(const el of main.querySelectorAll('[data-result]')) { const match=(!keyword||el.dataset.search.includes(keyword))&&(!source||el.dataset.source===source)&&(!pay||(el.dataset.source==='fasthire'&&Number(el.dataset.pay)>=pay)); const itemZip=(el.dataset.zip||'').slice(0,5); let locationMatch=true; if(radius){const lat=el.dataset.lat, lon=el.dataset.lon; const point=zipAreas[itemZip]||(lat!==''&&lon!==''?[Number(lat),Number(lon)]:null); if(!point&&match)unknown++; locationMatch=!!point&&distanceMiles(zipAreas[zip],point)<=radius;} else if(zip) locationMatch=itemZip===zip; el.hidden=!(match&&locationMatch); if(!el.hidden)shown++; } status.textContent=`${shown} ${T('results','resultados')}${unknown ? ` · ${unknown} ${T('without a usable location excluded','sin ubicación válida excluidos')}`:''}`;
  if(form.matches('[data-job-search]')) {
    jobFilterState.set(form.dataset.jobSearch,values);
    updateJobFilterSummary(form,values);
    main.querySelector('[data-no-filter-matches]').hidden=shown>0||!Object.values(values).some(Boolean)||!main.querySelector('[data-result]');
  }
}
function showError(message) { const node = document.querySelector('#notice'); if (node) { node.textContent = message; node.hidden = false; node.focus(); } }
function messageFor(error) {
  console.error('FastHire error', error?.code || 'unknown');
  if (error?.message === 'pay-range') return T('Pay to must be at least Pay from.','El pago máximo debe ser igual o mayor al mínimo.');
  if (error?.code === 'auth/weak-password') return T('Choose a stronger password.','Elige una contraseña más segura.');
  if (error?.code === 'auth/invalid-email') return T('Enter a valid email address.','Introduce un correo válido.');
  if (error?.code === 'auth/too-many-requests') return T('Too many attempts. Please try again later.','Demasiados intentos. Inténtalo más tarde.');
  if (error?.code?.startsWith('auth/')) return T('Could not complete that request. Check your details or try again later.','No se pudo completar. Comprueba tus datos o inténtalo más tarde.');
  return T('Could not complete that request. Please try again.','No se pudo completar. Inténtalo de nuevo.');
}
function dashboardTabs() {
  if (!profile || !location.hash.startsWith('#/dashboard')) return '';
  const worker = profile.role === 'worker';
  const tabs = worker ? [
    ['overview',T('Overview','Resumen')], ['applications',T('My applications','Mis solicitudes')],
    ['profile',T('Edit profile','Editar perfil')], ['training',T('Training & badges','Capacitación e insignias')],
    ['alerts',T('Job alerts','Alertas de empleo')], ['reviews',T('My reviews','Mis reseñas')], ['messages',T('Messages','Mensajes')]
  ] : [
    ['overview',T('Overview','Resumen')], ['jobs',T('My jobs','Mis empleos')],
    ['applications',T('Applicants','Solicitantes')], ['profile',T('Edit profile','Editar perfil')],
    ['alerts',T('Worker alerts','Alertas de trabajadores')], ['messages',T('Messages','Mensajes')]
  ];
  const current=location.hash.split('/')[2] || 'overview';
  return `<nav class="dashboard-tabs" aria-label="${T('Dashboard sections','Secciones del panel')}">${tabs.map(([id,label])=>`<a href="${['messages','reviews'].includes(id)?`#/${id}`:`#/dashboard/${id}`}" ${current===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav>`;
}
function page(title, body) { main.innerHTML = `${dashboardTabs()}<h1>${title}</h1><div id="notice" class="launch-status" role="alert" tabindex="-1" hidden></div>${body}`; }
let db, databaseReady, messaging, reviews, startEmployerNotifications;
function loadDatabase() {
  if (!databaseReady) {
    databaseReady = (async () => {
      const sdk = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js');
      ({ getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, serverTimestamp, deleteField, connectFirestoreEmulator, writeBatch } = sdk);
      db = getFirestore(firebase);
      if (useEmulators) connectFirestoreEmulator(db,'127.0.0.1',8181);
    })().catch(error => { databaseReady = undefined; throw error; });
  }
  return databaseReady;
}
function shell() {
  document.documentElement.lang = language;
  document.querySelector('#language').textContent = language === 'es' ? 'English' : 'Español';
  document.querySelector('#installButton').textContent = T('Install app','Instalar aplicación');
  account.innerHTML = user() ? `<button class="btn small ghost" type="button" data-action="logout">${T('Sign out','Cerrar sesión')}</button>` : `<a href="${applicationPath()||'#/login'}">${T('Sign in','Iniciar sesión')}</a>`;
  let links = [[T('Home','Inicio'),'#/']];
  if (!user()) links.push([T('Find jobs','Buscar empleos'),'#/jobs']);
  links.push([T('Free learning','Aprendizaje gratuito'),'#/learn']);
  if (profile) links.push([T('Dashboard','Panel'),'#/dashboard']);
  if (profile?.role === 'worker') links.push([T('Jobs','Empleos'),'#/jobs'],[T('My applications','Mis solicitudes'),'#/applications']);
  if (profile?.role === 'employer') links.push([T('Find workers','Buscar trabajadores'),'#/workers'],[T('My jobs','Mis empleos'),'#/jobs'],[T('Applicants','Solicitantes'),'#/applications']);
  if (user()?.emailVerified && profile) links.push([T('My profile','Mi perfil'),'#/profile']);
  nav.innerHTML = links.map(([label,href])=>`<a href="${href}"${(location.hash || '#/')===href?' aria-current="page"':''}>${label}</a>`).join('');
}
function applicationPath() {
  const match=location.hash.match(/^#\/apply\/([A-Za-z0-9_-]{1,128})(?:\/(?:register|reset))?$/);
  return match ? '#/apply/'+match[1] : '';
}
function applicationContinuation(jobPath) {
  return jobPath ? '<p>'+T('We’ll return you to this job so you can apply.','Volverás a este empleo para presentar tu solicitud.')+'</p>' : '';
}
function applicationEmailSettings() {
  const jobPath=applicationPath();
  return jobPath ? {url:new URL(jobPath,location.href).href} : undefined;
}
function resetPage(jobPath='') {
  page(T('Reset password','Restablecer contraseña'),card('<form class="launch-form" data-form="reset">'+f('email',T('Email','Correo electrónico'),'email','required autocomplete="email"')+button(T('Send reset link','Enviar enlace'))+'</form><p><a href="'+(jobPath||'#/login')+'">'+T('Back to sign in','Volver a iniciar sesión')+'</a></p>'));
}
function loginPage(jobPath='') { page(jobPath?T('Sign in to apply','Inicia sesión para solicitar'):T('Sign in','Iniciar sesión'),card(`${applicationContinuation(jobPath)}<form class="launch-form" data-form="login">${f('email',T('Email','Correo electrónico'),'email','required autocomplete="email"')}${f('password',T('Password','Contraseña'),'password','required autocomplete="current-password"')}${button(T('Sign in','Iniciar sesión'))}</form><div class="launch-actions"><a href="${jobPath?jobPath+'/register':'#/register'}">${T('Create an account','Crear una cuenta')}</a> · <a href="${jobPath?jobPath+'/reset':'#/reset'}">${T('Forgot password?','¿Olvidaste tu contraseña?')}</a></div>`)); }
function registrationPage(jobPath='') { page(T('Create an account','Crear una cuenta'),card(`${applicationContinuation(jobPath)}<p>${T('We will email you a verification link before you complete your profile.','Te enviaremos un enlace de verificación antes de completar tu perfil.')}</p><form class="launch-form" data-form="register">${f('email',T('Email','Correo electrónico'),'email','required autocomplete="email"')}${f('password',T('Password (at least 8 characters)','Contraseña (al menos 8 caracteres)'),'password','required minlength="8" autocomplete="new-password"')}${button(T('Create account','Crear cuenta'))}</form><p><a href="${jobPath||'#/login'}">${T('Already have an account? Sign in','¿Ya tienes cuenta? Inicia sesión')}</a></p>`)); }
function verifyPage() { page(T('Verify your email','Verifica tu correo'),card(`${applicationContinuation(applicationPath())}<p>${T('Open the verification link sent to','Abre el enlace de verificación enviado a')} <strong>${escape(user()?.email)}</strong>. ${T('Then return here and check again.','Luego vuelve aquí y comprueba de nuevo.')}</p><div class="launch-actions">${button(T('I verified my email','Ya verifiqué mi correo'),'verify')}${button(T('Resend email','Reenviar correo'),'resend','class="btn secondary"')}</div>`)); }
async function profilePage() {
  let p = profile || {}; const creating = !profile;
  let existingContact = {}, listed = false, publicListed = false;
  if (!creating) {
    const contact = await getDoc(ref('contacts', user().uid));
    existingContact = contact.exists() ? contact.data() : {};
    if (p.role === 'worker') {
      const listing = await getDoc(ref('workerCards', user().uid));
      publicListed = (await getDoc(ref('publicWorkerPreviews', user().uid))).exists();
      listed = listing.exists();
    }
  }
  if (!creating && p.role === 'worker') {
    const trades=['Carpenter / Woodworker','Framer','Painter','Drywall Installer','Electrician','Plumber','Roofer','Mason','Ironworker','Heavy Equipment Operator','HVAC Technician','Welder','Concrete Finisher','General Laborer'];
    if(p.trade && !trades.includes(p.trade)) trades.unshift(p.trade);
    const secondary=new Set(String(p.secondaryTrades||'').split(',').map(x=>x.trim()).filter(Boolean));
    for(const trade of secondary) if(!trades.includes(trade)) trades.push(trade);
    const choices=trades.map(x=>`<option value="${escape(x)}" ${p.trade===x?'selected':''}>${escape(x)}</option>`).join('');
    const secondaryChoices=trades.map(x=>`<option value="${escape(x)}" ${secondary.has(x)?'selected':''}>${escape(x)}</option>`).join('');
    page(T('My Dashboard','Mi panel'),`<div class="form-card"><div class="card"><h3>${T('Edit my profile','Editar mi perfil')}</h3><form class="launch-form" data-form="profile">
      ${f('name',T('Full name','Nombre completo'),'text',`required maxlength="100" value="${escape(p.name||'')}"`)}
      ${f('phone',T('Phone','Teléfono'),'tel',`maxlength="40" value="${escape(existingContact.phone||'')}"`)}
      <div class="profile-pair" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${f('city',T('City','Ciudad'),'text',`required maxlength="100" value="${escape(p.city||'')}"`)}${f('zip',T('ZIP','Código postal'),'text',`maxlength="10" value="${escape(p.zip||'')}"`)}</div>
      ${f('state',T('State (2-letter abbreviation)','Estado (abreviatura de 2 letras)'),'text',`required pattern="[A-Za-z]{2}" maxlength="2" value="${escape(p.state||'')}"`)}
      ${f('radius',T('Willing to travel (miles)','Distancia que puede viajar (millas)'),'number',`min="0" max="200" value="${escape(p.radius??25)}"`)}
      <label>${T('Primary trade','Oficio principal')}<select name="trade" required>${choices}</select></label>
      <label>${T('Secondary trades','Oficios secundarios')} <span class="hint">${T('Hold Ctrl (or Cmd) to pick more than one.','Mantén Ctrl (o Cmd) para elegir varios.')}</span><select name="secondary" multiple size="5">${secondaryChoices}</select></label>
      ${f('experienceYears',T('Years of experience','Años de experiencia'),'number',`min="0" max="60" value="${escape(p.experienceYears??0)}"`)}
      <div class="profile-pair" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${f('payMin',T('Pay from ($/hr)','Pago mínimo ($/hora)'),'number',`min="0" max="1000" step="0.01" value="${escape(p.payMin??p.hourlyRate??'')}"`)}${f('payMax',T('Pay to ($/hr)','Pago máximo ($/hora)'),'number',`min="0" max="1000" step="0.01" value="${escape(p.payMax??'')}"`)}</div>
      <label>${T('Availability','Disponibilidad')}<select name="availability"><option value="now" ${(p.availability||'now')==='now'?'selected':''}>${T('Available now','Disponible ahora')}</option><option value="date" ${p.availability==='date'?'selected':''}>${T('Available from a date','Disponible a partir de una fecha')}</option><option value="no" ${p.availability==='no'?'selected':''}>${T('Not available','No disponible')}</option></select></label>
      ${f('availableFrom',T('Available from (if dated)','Disponible a partir de'),'date',`value="${escape(p.availableFrom||'')}"`)}
      <label class="checkbox"><input type="checkbox" name="workAuthorized" ${p.workAuthorized?'checked':''}><span><strong>${T('I confirm I am legally authorized to work in the United States.','Confirmo que estoy autorizado legalmente para trabajar en Estados Unidos.')}</strong><br><span class="muted small">${T('Your employer still completes their own I-9 check after hiring. We never ask for a Social Security number or ID documents.','Su empleador debe completar su propia verificación I-9 después de contratarle. Nunca pedimos número de Seguro Social ni documentos de identidad.')}</span></span></label>
      <label class="checkbox"><input name="publicPreview" type="checkbox" ${publicListed?'checked':''}><span>${T('Show my trade, city and state in a public preview. My name and contact information will not be included.','Mostrar mi oficio, ciudad y estado en una vista pública. No se incluirán mi nombre ni mis datos de contacto.')}</span></label>
      <label class="checkbox"><input name="discoverable" type="checkbox" ${listed?'checked':''}><span>${T('Allow signed-in employers to find my worker profile.','Permitir que empleadores registrados encuentren mi perfil.')}</span></label>
      <label class="checkbox"><input name="alertsEnabled" type="checkbox" ${p.alertsEnabled&&p.emailDigestConsentVersion==='2026-12'?'checked':''}><span>${T('I want weekly email alerts when available. I can unsubscribe at any time.','Quiero alertas semanales por correo cuando estén disponibles. Puedo cancelarlas en cualquier momento.')}</span></label><p class="small muted">${T('Email alerts are not being sent yet.','Las alertas por correo aún no se envían.')}</p>
      <button class="btn block" type="submit">${T('Save profile','Guardar perfil')}</button></form></div></div>`);
    return;
  }
  page(creating ? T('Complete your profile','Completa tu perfil') : T('My profile','Mi perfil'),card(`${creating?applicationContinuation(applicationPath()):''}<p>${T('Choose whether you are looking for work or hiring.','Elige si buscas trabajo o si estás contratando.')}</p><form class="launch-form" data-form="profile">
    ${creating ? `<label>${T('I am a','Soy')}<select name="role" required><option value="worker">${T('Worker','Trabajador')}</option><option value="employer">${T('Employer','Empleador')}</option></select></label>` : `<p>${T('Account type','Tipo de cuenta')}: ${escape(p.role)}</p>`}
    ${f('name',T('Full name or company name','Nombre completo o empresa'),'text',`required maxlength="100" value="${escape(p.name||'')}"`)}
    ${f('city',T('City','Ciudad'),'text',`required maxlength="100" value="${escape(p.city||'')}"`)}
    ${f('state',T('State abbreviation','Abreviatura del estado'),'text',`required pattern="[A-Za-z]{2}" maxlength="2" value="${escape(p.state||'')}"`)}
    ${f('zip',T('ZIP code','Código postal'),'text',`maxlength="10" value="${escape(p.zip||'')}"`)}
    ${f('trade',T('Trade','Oficio'),'text',`required maxlength="100" value="${escape(p.trade||'')}"`)}
    ${creating || p.role === 'worker' ? `<fieldset class="worker-profile-details"><legend>${T('Worker details','Datos del trabajador')}</legend>${f('secondaryTrades',T('Secondary trades (separate with commas)','Oficios secundarios (separados por comas)'),'text',`maxlength="300" value="${escape(p.secondaryTrades||'')}"`)}${f('hourlyRate',T('Desired hourly wage in USD (optional)','Salario deseado por hora en dólares (opcional)'),'number',`min="0.01" max="1000" step="0.01" inputmode="decimal" value="${escape(p.hourlyRate??'')}"`)}<p>${T('When you choose to appear in worker search, employers can see these details.','Cuando eliges aparecer en la búsqueda de trabajadores, los empleadores pueden ver estos datos.')}</p></fieldset>` : ''}
    ${f('phone',T('Phone (optional)','Teléfono (opcional)'),'tel',`maxlength="40" autocomplete="tel" value="${escape(existingContact.phone || '')}"`)}
    <label class="checkbox"><input name="discoverable" type="checkbox" ${listed ? 'checked' : ''}><span>${T('If I am a worker, allow signed-in employers to find my name, trade, city, state, and ZIP code.','Si soy trabajador, permito que los empleadores registrados encuentren mi nombre, oficio, ciudad, estado y código postal.')}</span></label>
    <label class="checkbox"><input name="alertsEnabled" type="checkbox" ${p.alertsEnabled && p.emailDigestConsentVersion==='2026-12' ? 'checked' : ''}><span>${T('I want to receive weekly email alerts for my trade and area when available. I can unsubscribe at any time.','Quiero recibir alertas semanales por correo de mi oficio y zona cuando estén disponibles. Puedo cancelar la suscripción en cualquier momento.')}</span></label>
    <p>${T('Email alerts are not being sent yet. This saves your subscription choice for when the service is available.','Las alertas por correo aún no se envían. Esto guarda tu elección para cuando el servicio esté disponible.')}</p>
    <p>${T('Your email and phone can be viewed by verified FastHire members who have your profile or job link. Weekly alerts are not available yet.','Los miembros verificados de FastHire con tu perfil o empleo pueden ver tu correo y teléfono. Las alertas semanales aún no están disponibles.')}</p>${button(T('Save profile','Guardar perfil'))}</form>`));
}
async function loadProfile() { const snap = await getDoc(ref('users',user().uid)); profile = snap.exists() ? snap.data() : null; }
async function documents(q) { return (await getDocs(q)).docs.map(x => ({id:x.id,...x.data()})); }
async function externalJobs() {
  try {
    const response=await fetch('https://raw.githubusercontent.com/acostavictor/hire-me/main/jobs.json',{cache:'no-store'});
    if(!response.ok)throw Error('feed-unavailable');
    const feed=await response.json();
    const jobs=(Array.isArray(feed.jobs)?feed.jobs:[]).filter(j=>{try{return j.external===true && j.source==='Adzuna' && new URL(j.applyUrl).protocol==='https:' && typeof j.title==='string';}catch(_){return false;}}).slice(0,300);
    return {jobs,updated:feed.fetchedAt||''};
  } catch(_) {return {jobs:[],updated:'',unavailable:true};}
}
function shareActions(link,title) {
  const share=T('Share job','Compartir empleo'), copy=T('Copy link','Copiar enlace');
  return `<div class="launch-actions share-actions"><button type="button" class="share-icon" data-action="share-job" data-link="${escape(link)}" data-title="${escape(title)}" aria-label="${share}" title="${share}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg></button><button type="button" class="share-icon" data-action="copy-job" data-link="${escape(link)}" aria-label="${copy}" title="${copy}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="11" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/></svg></button><span role="status" aria-live="polite" data-share-status></span></div>`;
}
function fastHireJobLink(id) {return shareUrl(id,location.origin,location.pathname);}
function jobCardHeading(title,pay,location,payNote='') {
  return `<h2 class="job-card-title">${escape(title)}</h2><div class="job-card-facts"><p class="job-card-wage"><span class="pay">${escape(pay)}</span>${payNote?` <span class="job-card-pay-note">${escape(payNote)}</span>`:''}</p><p class="muted">${escape(location)}</p></div>`;
}
function adzunaCard(j, publicView=false) {
  const location=adzunaLocation(j,language==='es');
  const pay=adzunaPay(j,language==='es');
  const hasPay=[j.salaryMin,j.salaryMax].some(value=>Number.isFinite(value)&&value>0);
  const predicted=j.salaryIsPredicted ?? j.salary_is_predicted;
  const payNote=hasPay ? (predicted===true||predicted===1||predicted==='1' ? T('Adzuna estimate','Estimación de Adzuna') :
    predicted===false||predicted===0||predicted==='0' ? T('Pay listed on Adzuna','Pago publicado en Adzuna') :
    T('Adzuna pay, may be estimated','Pago de Adzuna, puede ser estimado')) : '';
  const summary=adzunaSummary(j.description);
  return resultCard(`${jobCardHeading(j.title,pay,location,payNote)}<p class="muted">${escape([j.trade,j.company].filter(Boolean).join(' · '))}</p><p><span class="badge external">${T('Adzuna listing','Anuncio de Adzuna')}</span></p>${summary?`<p>${escape(summary)}</p>`:''}${publicView?`<a href="#/register">${T('Create a worker account to continue','Crea una cuenta de trabajador para continuar')}</a>`:`<a class="btn secondary" href="${escape(j.applyUrl)}" target="_blank" rel="noopener noreferrer">${T('View on Adzuna ↗','Ver en Adzuna ↗')}</a>`}${shareActions(j.applyUrl,j.title)}`,j,'adzuna');
}
async function jobBoard(worker, load) {
  const key=worker ? user().uid : 'guest';
  const noMatches=T('No jobs match these filters. Try changing or clearing them.','Ningún empleo coincide. Cambia o limpia los filtros.');
  page(T('Find jobs','Buscar empleos'),jobSearchForm(worker)+`<section class="job-results" aria-label="${T('Job results','Resultados de empleo')}" aria-busy="true"><p class="job-loading" role="status">${T('Loading jobs…','Cargando empleos…')}</p><div data-job-list hidden></div><p data-no-filter-matches hidden>${noMatches}</p></section>`);
  const form=main.querySelector('[data-job-search]');
  form.dataset.jobSearch=key;
  const saved=jobFilterState.get(key);
  if(saved) for(const name of filterNames) if(form.elements[name]) form.elements[name].value=saved[name];
  if(saved) updateJobFilterSummary(form,saved);
  const results=main.querySelector('.job-results');
  const list=results.querySelector('[data-job-list]');
  const current=()=>results.isConnected&&location.hash==='#/jobs'&&(worker ? user()?.uid===key : !user());
  try {
    const markup=await load();
    if(!current())return;
    list.innerHTML=markup;
    await applySearch(form);
    if(!current())return;
    list.hidden=false;
    results.querySelector('.job-loading').remove();
    for(const button of form.querySelectorAll('button')) button.disabled=false;
  } catch(error) {
    if(current()) results.querySelector('.job-loading').textContent=T('Unable to load jobs. Reload the page to try again.','No se pudieron cargar los empleos. Recarga la página para intentarlo de nuevo.');
  } finally {
    if(current()) results.setAttribute('aria-busy','false');
  }
}

async function jobsPage() {
  if (profile.role === 'worker') {
    return jobBoard(true,async()=>{
    const [jobs,feed] = await Promise.all([documents(query(collection(db,'jobs'),where('status','==','open'))),externalJobs()]);
    const ownCards=jobs.map(j=>resultCard(`${jobCardHeading(j.title,adzunaPay({salaryMin:j.payRate,salaryMax:j.payRate,salaryType:'hourly'},language==='es'),[adzunaLocation(j,language==='es'),j.zip].filter(Boolean).join(' '))}<p>${escape(j.trade)}</p><p>${T('Starts','Comienza')}: ${escape(j.startDate)} · ${T('Workers needed','Trabajadores necesarios')}: ${escape(j.workersNeeded)}</p><div class="launch-actions"><a class="btn" href="#/apply/${encodeURIComponent(j.id)}">${T('View and apply','Ver y solicitar')}</a></div>${shareActions(fastHireJobLink(j.id),j.title)}`,j,'fasthire')).join('');
    const externalCards=feed.jobs.map(j=>adzunaCard(j)).join('');
    const update=feed.updated ? `${T('Feed last updated','Última actualización')}: ${escape(feed.updated.slice(0,10))}.` : '';
    return `<p class="muted small">${T('FastHire jobs and external results from Adzuna. External listings may have changed or expired.','Empleos de FastHire y resultados externos de Adzuna. Los anuncios externos pueden haber cambiado o expirado.')} ${update} ${feed.unavailable?T('The Adzuna feed is temporarily unavailable.','El servicio de Adzuna no está disponible temporalmente.'):''}</p>`+(ownCards||externalCards ? ownCards+externalCards : card(`<p>${T('No jobs are available right now.','No hay empleos disponibles en este momento.')}</p>`));
    });
  } else {
    const jobs = await documents(query(collection(db,'jobs'),where('employerId','==',user().uid)));
    page(T('My jobs','Mis empleos'),`<p><a class="btn" href="#/post">${T('Post a crew request','Publicar una solicitud de cuadrilla')}</a></p>` + (jobs.length ? jobs.map(j=>card(`<h2>${escape(j.title)}</h2><p>${escape(j.city)}, ${escape(j.state)} · ${escape(j.status)}</p>${j.status==='open' ? button(T('Close job','Cerrar empleo'),'closejob',`data-id="${escape(j.id)}"`)+shareActions(fastHireJobLink(j.id),j.title) : ''}`)).join('') : card(`<p>${T('No jobs posted yet.','Aún no has publicado empleos.')}</p>`)));
  }
}
function postPage() { if(profile.role!=='employer') return url('#/'); page(T('Post a crew request','Publicar solicitud de cuadrilla'),card(`<form class="launch-form" data-form="job">${f('title',T('Job title','Título del empleo'),'text','required maxlength="160"')}${f('trade',T('Trade','Oficio'),'text','required maxlength="100"')}${f('city',T('City','Ciudad'),'text','required maxlength="100"')}${f('state',T('State abbreviation','Abreviatura del estado'),'text','required pattern="[A-Za-z]{2}" maxlength="2"')}${f('zip',T('ZIP code','Código postal'),'text','maxlength="10"')}${f('startDate',T('Start date','Fecha de inicio'),'date','required')}${f('workersNeeded',T('Workers needed','Trabajadores necesarios'),'number','min="1" max="100" value="1" required')}${f('payRate',T('Hourly rate in USD','Pago por hora en dólares'),'number','min="0.01" max="1000" step="0.01" required')}<label>${T('Job details','Detalles del empleo')}<textarea name="description" maxlength="2000" required></textarea></label>${button(T('Post job','Publicar empleo'))}</form>`)); }
async function applyPage(id) {
  if(profile.role!=='worker') return page(T('Worker account required','Se requiere una cuenta de trabajador'),card('<p>'+T('Sign in with a worker account to apply for this job.','Inicia sesión con una cuenta de trabajador para solicitar este empleo.')+'</p>'));
  const snap = await getDoc(ref('jobs',id)); if(!snap.exists() || snap.data().status!=='open') return page(T('Job unavailable','Empleo no disponible'),'');
  const j=snap.data(); const existing=await getDoc(ref('applications',`${id}_${user().uid}`)).catch(()=>null);
  let contact=''; try { const c=await getDoc(ref('contacts',j.employerId)); if(c.exists()) {const details=c.data(),phone=phoneLinks(details.phone);contact=`<section class="launch-card"><h2>${T('Employer contact','Contacto del empleador')}</h2><p>${escape(details.name)}${details.email?' · '+escape(details.email):''}</p>${phone?`<p><strong>${T('Phone','Teléfono')}:</strong> ${phone.number?`<a href="tel:${escape(phone.number)}">${escape(phone.display)}</a>`:escape(phone.display)}</p>${phone.number?`<div class="launch-actions"><a class="btn secondary" href="tel:${escape(phone.number)}">${T('Call','Llamar')}</a><a class="btn ghost" href="sms:${escape(phone.number)}">${T('Text','Enviar mensaje de texto')}</a></div>`:''}`:''}</section>`; } } catch (_) {}
  page(escape(j.title),card(`<p>${escape(j.trade)} · ${escape(j.city)}, ${escape(j.state)} · ${escape(j.startDate)}</p>${j.payRate ? `<p>$${escape(j.payRate)} / ${T('hour','hora')}</p>` : ''}${j.description ? `<p>${escape(j.description)}</p>` : ''}${existing?.exists() ? `<p>${T('You have already applied.','Ya has solicitado este empleo.')}</p>` : `<form class="launch-form job-application-form" data-form="apply" data-id="${escape(id)}" data-employer="${escape(j.employerId)}">${button(T('Apply','Solicitar'))}<details><summary>${T('Add an optional message','Añadir un mensaje opcional')}</summary><label>${T('Message to employer','Mensaje al empleador')}<textarea name="message" maxlength="2000"></textarea></label></details></form>`}${shareActions(fastHireJobLink(id),j.title)}${contact}`));
}
async function workersPage() {
  if(profile.role!=='employer') return url('#/');
  const testing=new URLSearchParams(location.search).get('sampleWorkers')==='1';
  const actual=await documents(query(collection(db,'workerCards'),where('available','==',true)));
  const workers=testing?[...actual,...testingWorkers]:actual;
  const notice=testing?`<p class="launch-status" role="status">${T('Testing mode: fictional profiles are included. They cannot be contacted or hired.','Modo de prueba: se incluyen perfiles ficticios. No se pueden contactar ni contratar.')}</p>`:'';
  page(T('Available workers','Trabajadores disponibles'),notice+(workers.length ? searchFilters(false)+workers.map(w=>resultCard(`<h2>${escape(w.name)}</h2><p>${escape(w.trade)} · ${escape(w.city)}, ${escape(w.state)} ${escape(w.zip)}</p>${w.secondaryTrades?`<p>${T('Secondary trades','Oficios secundarios')}: ${escape(w.secondaryTrades)}</p>`:''}${typeof w.hourlyRate==='number'?`<p>${T('Desired wage','Salario deseado')}: $${escape(w.hourlyRate)} / ${T('hour','hora')}</p>`:''}${w.testing?'':button(T('Show contact','Ver contacto'),'contact',`data-id="${escape(w.id)}"`)}<div id="contact-${escape(w.id)}"></div>`,w,'fasthire')).join('') : card(`<p>${T('No workers have chosen to appear yet.','Aún no hay trabajadores disponibles.')}</p>`)));
}

async function applicationsPage() { const role=profile.role, apps=await documents(query(collection(db,'applications'),where(role==='worker'?'workerId':'employerId','==',user().uid))); let html=''; for (const a of apps) { let label=escape(a.jobId), contact=''; try { const j=await getDoc(ref('jobs',a.jobId)); if(j.exists()) label=escape(j.data().title); } catch (_) {} if(role==='employer') { try {const c=await getDoc(ref('contacts',a.workerId)); if(c.exists()) contact=`<p>${escape(c.data().name)} · ${escape(c.data().email)} ${escape(c.data().phone)}</p>`;} catch (_) {} } let reviewExists=false; if(role==='employer' && a.status==='hired' && a.startConfirmation==='confirmed') { try { reviewExists=(await getDoc(ref('reviews',a.id))).exists(); } catch(_) {} } let workerDetails=''; if(role==='employer') { try {const workerCard=await getDoc(ref('workerCards',a.workerId));if(workerCard.exists()&&workerCard.data().available) {const w=workerCard.data();workerDetails=`<p>${T('Trade','Oficio')}: ${escape(w.trade)}${w.secondaryTrades?` · ${T('Secondary trades','Oficios secundarios')}: ${escape(w.secondaryTrades)}`:''}</p>${typeof w.hourlyRate==='number'?`<p>${T('Desired hourly wage','Salario deseado por hora')}: ${escape(w.hourlyRate)} / ${T('hour','hora')}</p>`:''}`;}} catch (_) {} } let learningInfo=''; if(role==='employer') { try {const shared=await getDoc(ref('learningShares',a.workerId));if(shared.exists())learningInfo=`<section><h3>${T('Worker learning (self-reported)','Aprendizaje del trabajador (autodeclarado)')}</h3>${badgesMarkup(shared.data())}${shared.data().certificationNote?`<p>${T('Certifications','Certificaciones')}: ${escape(shared.data().certificationNote)}</p>`:''}</section>`;} catch (_) {} } html+=card(`<h2>${label}</h2>${contact}${workerDetails}${learningInfo}<p><a href="#/messages/${encodeURIComponent(a.id)}">${T('Message about this application','Enviar mensaje sobre esta solicitud')}</a></p>${role==='employer'&&a.status==='hired'&&a.startConfirmation==='confirmed'&&!reviewExists?`<details><summary>${T('Review this worker','Dejar reseña del trabajador')}</summary><form class="launch-form" data-form="review" data-application="${escape(a.id)}" data-worker="${escape(a.workerId)}" data-job-title="${label}"><label>${T('Rating','Calificación')}<select name="rating" required><option value="">${T('Choose','Elegir')}</option><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select></label><label>${T('Review','Reseña')}<textarea name="comment" required maxlength="1000"></textarea></label>${button(T('Submit review','Enviar reseña'))}</form></details>`:''}<p>${T('Status','Estado')}: ${escape(a.status)}${a.startConfirmation ? ' · '+escape(a.startConfirmation) : ''}</p>${a.message?`<p>${escape(a.message)}</p>`:''}${role==='employer'?`<label>${T('Update status','Actualizar estado')} <select data-status="${escape(a.id)}"><option value="">${T('Choose','Elegir')}</option><option value="viewed">${T('Viewed','Revisado')}</option><option value="shortlisted">${T('Shortlisted','Preseleccionado')}</option><option value="hired">${T('Hired','Contratado')}</option><option value="declined">${T('Declined','Rechazado')}</option></select></label>`:a.status==='hired'?`<div class="launch-actions">${button(T('Confirm start','Confirmar inicio'),'confirm',`data-id="${escape(a.id)}" data-value="confirmed"`)}${button(T('Decline','Rechazar'),'confirm',`data-id="${escape(a.id)}" data-value="declined"`)}</div>`:''}`); } page(role==='employer'?T('Applicants','Solicitantes'):T('My applications','Mis solicitudes'),html||card(`<p>${T('No applications yet.','Aún no hay solicitudes.')}</p>`)); }
async function loadLearning() {
  if (!user() || !profile || profile.role !== 'worker') return;
  const [own,shared] = await Promise.all([getDoc(ref('learningProgress',user().uid)),getDoc(ref('learningShares',user().uid))]);
  learning = own.exists() ? own.data() : { watched:[], fallQuizPassed:false, certificationNote:'' };
  learningShared = shared.exists();
}
function badgesMarkup(data) {
  const earned=earnedBadges(data), count=watchedCount(data);
  const labels=[['fall',T('Fall awareness quiz','Cuestionario de prevención de caídas'),'🛡️'],...[1,5,10,25,50,100].map(n=>['video'+n,`${n} ${T('videos','videos')}`,'▶️'])];
  return `<div class="badge-collection">${labels.map(([id,label,icon])=>`<span class="${earned.includes(id)?'learning-badge':'badge-locked'}"><span aria-hidden="true">${icon}</span> ${escape(label)} ${earned.includes(id)?'✓':'🔒'}</span>`).join('')}</div><p>${count} / ${VIDEOS.length} ${T('videos marked watched','videos marcados como vistos')}</p><p class="small muted">${T('Video viewing and quiz results are self-reported and are not verified certifications. More videos are needed for the 25, 50 and 100 milestones.','Los videos y resultados son autodeclarados y no son certificaciones verificadas. Se necesitan más videos para las metas de 25, 50 y 100.')}</p>`;
}
const videoCategory = id => ({floor:'falls',skylight:'falls',scaffold:'falls',bridge:'falls',roof:'falls',leadingEdge:'falls',cables:'equipment',stone:'equipment',backover:'equipment',crane:'equipment',carbon:'health',trench:'excavation',soil:'excavation',powercrane:'electrical',powerladder:'electrical'}[id] || 'other');
function filterVideos() {
  const input=main.querySelector('[data-video-query]'), topic=main.querySelector('[data-video-topic]'), status=main.querySelector('[data-video-status]'), count=main.querySelector('[data-video-count]');
  if(!input||!topic||!status||!count)return;
  const term=input.value.trim().toLowerCase();let visible=0;
  for(const el of main.querySelectorAll('[data-video-card]')) {el.hidden=!!((term&&!el.dataset.search.includes(term))||(topic.value&&el.dataset.videoTopic!==topic.value)||(status.value&&el.dataset.videoWatched!==status.value));if(!el.hidden)visible++;}
  count.textContent=`${visible} ${T('videos found','videos encontrados')}`;
}
async function learningPage() {
  if (profile?.role === 'worker') await loadLearning();
  const worker=profile?.role==='worker', watched=new Set(learning?.watched||[]);
  const videoCards=VIDEOS.map(v=>`<article class="video-card" data-video-card data-video-topic="${videoCategory(v[0])}" data-video-watched="${watched.has(v[0])?'yes':'no'}" data-search="${escape((v[1]+' '+v[2]).toLowerCase())}"><h3>${escape(language==='es'?v[2]:v[1])}</h3><p>${T('OSHA video · language options on OSHA','Video de OSHA · opciones de idioma en OSHA')}</p><a class="btn small secondary" href="https://www.osha.gov/vtools/construction/${escape(v[3])}" target="_blank" rel="noopener noreferrer">${T('Watch on OSHA ↗','Ver en OSHA ↗')}</a>${worker ? ` <button class="btn small ghost" type="button" data-action="watch-video" data-id="${escape(v[0])}" ${watched.has(v[0])?'disabled':''}>${watched.has(v[0])?T('Marked watched ✓','Marcado como visto ✓'):T('Mark watched','Marcar como visto')}</button>` : ''}</article>`).join('');
  const questions=QUESTIONS.map((q,i)=>`<fieldset><legend>${i+1}. ${escape(language==='es'?q[1]:q[0])}</legend><label class="quiz-option"><input type="radio" name="q${i}" value="safe" required> ${escape(language==='es'?q[3]:q[2])}</label><label class="quiz-option"><input type="radio" name="q${i}" value="unsafe"> ${escape(language==='es'?q[5]:q[4])}</label></fieldset>`).join('');
  const flashcards=FLASHCARDS.map(c=>`<details class="flashcard"><summary>${escape(language==='es'?c[1]:c[0])}</summary><p>${escape(language==='es'?c[3]:c[2])}</p></details>`).join('');
  page(T('Free jobsite learning','Aprendizaje gratuito para la obra'),`<div class="notice warn">${T('Awareness practice only. This is not OSHA 10 or OSHA 30 certification, and does not replace jobsite-specific training. Some videos depict serious or fatal incidents.','Solo para concientización. Esto no es una certificación OSHA 10 u OSHA 30 y no reemplaza la capacitación específica de la obra. Algunos videos muestran incidentes graves o mortales.')}</div>${worker?`<p><a class="btn secondary" href="#/dashboard/training">${T('My badges and certifications','Mis insignias y certificaciones')}</a></p>`:`<p>${T('Sign in as a worker to save your progress.','Inicia sesión como trabajador para guardar tu progreso.')}</p>`}<section class="launch-card"><h2>${T('Safety video library','Biblioteca de videos de seguridad')}</h2><p>${T('Choose a topic. OSHA videos open on OSHA; the featured lesson below plays here.','Elige un tema. Los videos de OSHA se abren en OSHA; la lección destacada se reproduce aquí.')}</p><div class="library-filters"><label>${T('Search videos','Buscar videos')}<input type="search" data-video-query placeholder="${T('Search by topic','Buscar por tema')}"></label><label>${T('Topic','Tema')}<select data-video-topic><option value="">${T('All topics','Todos los temas')}</option><option value="falls">${T('Falls','Caídas')}</option><option value="equipment">${T('Equipment','Equipos')}</option><option value="excavation">${T('Excavation','Excavación')}</option><option value="electrical">${T('Electrical','Electricidad')}</option><option value="health">${T('Health','Salud')}</option></select></label>${worker?`<label>${T('Progress','Progreso')}<select data-video-status><option value="">${T('All videos','Todos los videos')}</option><option value="no">${T('Not marked watched','Sin marcar')}</option><option value="yes">${T('Marked watched','Marcados como vistos')}</option></select></label>`:'<select data-video-status hidden aria-label="Progress"><option value=""></option></select>'}</div><p data-video-count role="status">${VIDEOS.length} ${T('videos found','videos encontrados')}</p><div class="video-grid">${videoCards}</div></section><section class="launch-card"><h2>${T('Featured lesson: fall awareness','Lección destacada: prevención de caídas')}</h2>${localStorage.getItem('fh-cookie-choice')==='accepted'?`<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/xTSXFHlfyrg" title="OSHA: Falls in construction, leading edge work" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`:`<p>${T('To play this video, allow optional third-party content in Cookie settings.','Para reproducir este video, permite el contenido opcional de terceros en Configuración de cookies.')}</p>`}<h3>${T('Four-question knowledge check','Cuestionario de cuatro preguntas')}</h3><form data-form="learning-quiz">${questions}${button(T('Check answers','Comprobar respuestas'))}</form></section><section class="launch-card"><h2>${T('OSHA 10 and 30 study flashcards','Tarjetas de estudio para OSHA 10 y 30')}</h2><p>${T('Practice only; use an authorized provider for official training.','Solo práctica; utiliza un proveedor autorizado para la capacitación oficial.')}</p><div class="flashcards">${flashcards}</div></section>`);
}
async function dashboardPage() {
  const worker=profile.role==='worker';
  const items=await documents(query(collection(db,worker?'applications':'jobs'),where(worker?'workerId':'employerId','==',user().uid)));
  if(worker) await loadLearning();
  const cards = worker ? [
    ['📋',T('My applications','Mis solicitudes'),T('Check progress and confirm your start date.','Revisa el progreso y confirma tu fecha de inicio.'),'#/dashboard/applications'],
    ['👤',T('Edit profile','Editar perfil'),T('Update your trades, location and contact details.','Actualiza tus oficios, ubicación y datos de contacto.'),'#/dashboard/profile'],
    ['🛡️',T('Training & badges','Capacitación e insignias'),T('Track learning and share your achievements.','Registra tu aprendizaje y comparte tus logros.'),'#/dashboard/training'],
    ['🔔',T('Job alerts','Alertas de empleo'),T('Manage your alert preference.','Administra tu preferencia de alertas.'),'#/dashboard/alerts'],
    ['⭐',T('My reviews','Mis reseñas'),T('See feedback about your work.','Consulta comentarios sobre tu trabajo.'),'#/reviews'],
    ['💬',T('Messages','Mensajes'),T('Keep conversations in one place.','Mantén tus conversaciones en un solo lugar.'),'#/messages']
  ] : [
    ['📋',T('My jobs','Mis empleos'),T('Manage crew requests.','Administra solicitudes de cuadrilla.'),'#/dashboard/jobs'],
    ['👥',T('Applicants','Solicitantes'),T('Review and manage applications.','Revisa y administra las solicitudes.'),'#/dashboard/applications'],
    ['👤',T('Edit profile','Editar perfil'),T('Update company and contact details.','Actualiza tu empresa y datos de contacto.'),'#/dashboard/profile'],
    ['🔔',T('Worker alerts','Alertas de trabajadores'),T('Manage your alert preference.','Administra tu preferencia de alertas.'),'#/dashboard/alerts'],
    ['💬',T('Messages','Mensajes'),T('Keep conversations in one place.','Mantén tus conversaciones en un solo lugar.'),'#/messages']
  ];
  page(T('Dashboard','Panel'),`<section class="dashboard-hero"><div><p class="dashboard-eyebrow">${T('WELCOME BACK','TE DAMOS LA BIENVENIDA')}</p><h2>${escape(profile.name)}</h2><p>${worker?T('Your work and learning, all in one place.','Tu trabajo y aprendizaje, en un solo lugar.'):T('Your crew and hiring, all in one place.','Tu cuadrilla y contratación, en un solo lugar.')}</p></div><a class="btn" href="${worker?'#/jobs':'#/workers'}">${worker?T('Find jobs','Buscar empleos'):T('Find workers','Buscar trabajadores')}</a></section><div class="dashboard-stats"><div><strong>${items.length}</strong><span>${worker?T('Applications','Solicitudes'):T('Crew requests','Solicitudes de cuadrilla')}</span></div>${worker?`<div><strong>${earnedBadges(learning).length}</strong><span>${T('Badges earned','Insignias obtenidas')}</span></div><div><strong>${watchedCount(learning)}</strong><span>${T('Videos marked watched','Videos marcados como vistos')}</span></div>`:''}</div><div class="dashboard-grid">${cards.map(([icon,title,description,href])=>`<a class="dashboard-card" href="${href}"><span class="dashboard-icon" aria-hidden="true">${icon}</span><span><strong>${title}</strong><small>${description}</small></span><span aria-hidden="true">→</span></a>`).join('')}</div>${worker?`<section class="launch-card"><h2>${T('Badge collection','Colección de insignias')}</h2>${badgesMarkup(learning)}<a href="#/dashboard/training">${T('View training and certifications','Ver capacitación y certificaciones')} →</a></section>`:''}`);
}
async function learningDashboard() {
  if(profile?.role!=='worker') return url('#/learn');
  await loadLearning();
  page(T('Training & badges','Capacitación e insignias'),card(`<h2>${T('Badge collection','Colección de insignias')}</h2>${badgesMarkup(learning)}<form class="launch-form" data-form="learning-settings"><label>${T('My certifications (self-reported)','Mis certificaciones (autodeclaradas)')}<textarea name="certificationNote" maxlength="1000" placeholder="${T('Example: OSHA 10, completed 2026','Ejemplo: OSHA 10, completado en 2026')}">${escape(learning.certificationNote)}</textarea></label><label class="checkbox"><input type="checkbox" name="share" ${learningShared?'checked':''}><span>${T('Share these badges and certifications with verified employers, including when I apply.','Compartir estas insignias y certificaciones con empleadores verificados, incluso cuando solicito empleo.')}</span></label><p>${T('Employers who know your worker ID can view shared information. You can stop sharing here at any time.','Los empleadores que conozcan tu identificador pueden ver la información compartida. Puedes dejar de compartirla aquí.')}</p>${button(T('Save learning settings','Guardar opciones de aprendizaje'))}</form><p><a href="#/learn">${T('Explore free learning','Explorar aprendizaje gratuito')}</a></p>`));
}
async function saveLearning(data,share) {
  const batch=writeBatch(db); batch.set(ref('learningProgress',user().uid),data);
  if(share) batch.set(ref('learningShares',user().uid),data); else batch.delete(ref('learningShares',user().uid));
  await batch.commit(); learning=data; learningShared=share;
}
async function publicJobsPage() { return jobBoard(false,async()=>{ const feed=await externalJobs(); const cards=feed.jobs.map(j=>adzunaCard(j,true)).join(''); return `<p class="muted small">${T('Preview external job listings. Sign in as a worker to see FastHire jobs and apply.','Vista previa de empleos externos. Inicia sesión como trabajador para ver empleos de FastHire y solicitar.')}</p>`+(cards||card(`<p>${feed.unavailable?T('The job feed is temporarily unavailable.','El servicio de empleos no está disponible temporalmente.'):T('No jobs are available right now.','No hay empleos disponibles en este momento.')}</p>`)); }); }
async function publicWorkersPage() { await loadDatabase(); const workers=await documents(query(collection(db,'publicWorkerPreviews'),where('available','==',true))); const cards=workers.map(w=>resultCard(`<h2>${escape(w.trade)}</h2><p>${escape(w.city)}, ${escape(w.state)}</p>`,w,'fasthire')).join(''); page(T('Find a crew','Buscar trabajadores'),`<p>${T('Workers choose whether to share these limited previews. Sign in as an employer to see full profiles and contact details.','Los trabajadores eligen si comparten estas vistas limitadas. Inicia sesión como empleador para ver perfiles completos y datos de contacto.')}</p>`+(cards?searchFilters(false)+cards:card(`<p>${T('No public worker previews are available yet.','Aún no hay vistas públicas de trabajadores disponibles.')}</p>`))+`<p><a href="#/register">${T('Create an employer account','Crear una cuenta de empleador')}</a></p>`); }
let homeObserver;
function setupHomeReveal() {
  if(homeObserver) homeObserver.disconnect();
  if(!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  homeObserver=new IntersectionObserver(entries=>{for(const entry of entries) if(entry.isIntersecting){entry.target.classList.add('home-revealed');homeObserver.unobserve(entry.target);}}, {threshold:.08});
  for(const section of main.querySelectorAll('.home-section')) {section.classList.add('home-reveal');homeObserver.observe(section);}
}
async function render() { if(homeObserver) homeObserver.disconnect(); shell(); if(location.hash==='#/learn') { try {return await learningPage();} catch(error) {page(T('Unable to load learning','No se pudo cargar el aprendizaje'),`<p>${escape(messageFor(error))}</p>`); return;} }
  const jobPath=applicationPath();
  if(!user()) {
    const h=location.hash;
    if(jobPath&&h===jobPath+'/register') return registrationPage(jobPath);
    if(jobPath&&h===jobPath+'/reset') return resetPage(jobPath);
    if(jobPath) return loginPage(jobPath);
    if(h==='#/login') return loginPage();
    if(h==='#/register') return registrationPage();
    if(h==='#/reset') return resetPage();
    try { if(h==='#/jobs') return await publicJobsPage(); if(h==='#/workers') return await publicWorkersPage(); } catch(error) { return page(T('Unable to load','No se pudo cargar'),`<p>${escape(messageFor(error))}</p>`); } main.innerHTML=homeMarkup(T); setupHomeReveal(); return; }
  if(!user().emailVerified) return verifyPage();
  if(!profile) return profilePage();
  if(jobPath&&location.hash!==jobPath) history.replaceState(history.state,'',jobPath);
  const [route,id] = location.hash.replace(/^#\/?/,'').split('/');
  try {
    if(route==='messages') { messaging ??= (await import('./messaging.mjs?v=20261208-live')).createMessaging({db,user,profile:()=>profile,page,T,escape}); return id ? await messaging.showThread(decodeURIComponent(id)) : await messaging.showInbox(); }
    if(route==='reviews') { reviews ??= (await import('./reviews.mjs')).createReviews({db,user,profile:()=>profile,api:{collection,doc,getDocs,setDoc,query,where,serverTimestamp},page,card,T,escape,showError}); return await reviews.render(); }
    if(route==='dashboard') {
      if(id==='profile'||id==='alerts') return await profilePage();
      if(id==='training'&&profile.role==='worker') return await learningDashboard();
      if(id==='applications') return await applicationsPage();
      if(id==='jobs'&&profile.role==='employer') return await jobsPage();
      return await dashboardPage();
    }
    if(route==='profile') return profilePage(); if(route==='learning-dashboard') return await learningDashboard(); if(route==='jobs') return await jobsPage(); if(route==='post') return postPage(); if(route==='workers') return await workersPage(); if(route==='applications') return await applicationsPage(); if(route==='apply' && id) return await applyPage(decodeURIComponent(id));
    return await dashboardPage();
  } catch(error) { page(T('Unable to load','No se pudo cargar'),`<p>${escape(messageFor(error))}</p>`); }
}
async function submit(e) { const form=e.target; if(!form.matches('[data-form]')) return; e.preventDefault(); if(busy) return; busy=true; const kind=form.dataset.form;
 try {
  if(kind==='review') {await reviews.submit(form);return;}
  if(kind==='register') { const cred=await createUserWithEmailAndPassword(auth,val(form,'email'),val(form,'password')); try {await sendEmailVerification(cred.user,applicationEmailSettings());} catch(_) { await render(); showError(T('Account created, but the email was not sent. Use Resend email.','Cuenta creada, pero no se envió el correo. Pulsa Reenviar correo.')); } }
  if(kind==='login') { await signInWithEmailAndPassword(auth,val(form,'email'),val(form,'password')); }
  if(kind==='reset') { try {await sendPasswordResetEmail(auth,val(form,'email'),applicationEmailSettings());} catch(_) {} showError(T('If the address is eligible, a reset email will be sent.','Si el correo es válido, enviaremos un enlace.')); }
  if(kind==='learning-quiz') { const score=QUESTIONS.filter((_,i)=>val(form,'q'+i)==='safe').length; if(score!==QUESTIONS.length) {showError(T(`You got ${score} of 4. Review and try again.`,`Obtuviste ${score} de 4. Repasa e inténtalo de nuevo.`));} else if(profile?.role!=='worker') {showError(T('All correct. Sign in as a worker to save your badge.','Todas correctas. Inicia sesión como trabajador para guardar tu insignia.'));} else {await loadLearning(); await saveLearning({...learning,fallQuizPassed:true},learningShared); showError(T('All correct. Your self-reported learning badge was saved.','Todas correctas. Se guardó tu insignia de aprendizaje autodeclarada.'));} }
  if(kind==='learning-settings') {await loadLearning(); await saveLearning({...learning,certificationNote:val(form,'certificationNote')},form.elements.share.checked); await learningDashboard(); showError(T('Learning settings saved.','Opciones de aprendizaje guardadas.'));}
  if(kind==='profile') { const role=profile?.role || val(form,'role'); const data={role,name:val(form,'name'),city:val(form,'city'),state:val(form,'state').toUpperCase(),zip:val(form,'zip'),trade:val(form,'trade'),alertsEnabled:form.elements.alertsEnabled.checked,emailDigestConsentVersion:form.elements.alertsEnabled.checked?'2026-12':''}; if(role==='worker'){if(form.elements.secondary){data.secondaryTrades=Array.from(form.elements.secondary.selectedOptions).map(o=>o.value).join(', ');const low=val(form,'payMin'),high=val(form,'payMax');if(low&&high&&Number(low)>Number(high))throw Error('pay-range');data.hourlyRate=low&&Number(low)>0?Number(low):null;data.payMin=low?Number(low):null;data.payMax=high?Number(high):null;data.radius=Number(val(form,'radius')||0);data.experienceYears=Number(val(form,'experienceYears')||0);data.availability=val(form,'availability');data.availableFrom=val(form,'availableFrom');data.workAuthorized=form.elements.workAuthorized.checked;}else {const wage=val(form,'hourlyRate');data.secondaryTrades=val(form,'secondaryTrades');data.hourlyRate=wage?Number(wage):null;}} await setDoc(ref('users',user().uid),data); await setDoc(ref('contacts',user().uid),{email:user().email||'', phone:val(form,'phone'),name:data.name}); if(role==='worker') { if(form.elements.publicPreview?.checked) await setDoc(ref('publicWorkerPreviews',user().uid),{trade:data.trade,city:data.city,state:data.state,available:data.availability!=='no'}); else await deleteDoc(ref('publicWorkerPreviews',user().uid)); if(form.elements.discoverable.checked) await setDoc(ref('workerCards',user().uid),{name:data.name,city:data.city,state:data.state,zip:data.zip,trade:data.trade,secondaryTrades:data.secondaryTrades,hourlyRate:data.hourlyRate,available:data.availability!=='no'}); else await deleteDoc(ref('workerCards',user().uid)); } profile=data; const next=applicationPath(); if(next)history.replaceState(history.state,'',next); else url('#/'); await render(); }
  if(kind==='job') { const target=doc(collection(db,'jobs')); await setDoc(target,{employerId:user().uid,title:val(form,'title'),trade:val(form,'trade'),city:val(form,'city'),state:val(form,'state').toUpperCase(),zip:val(form,'zip'),startDate:val(form,'startDate'),workersNeeded:Number(val(form,'workersNeeded')),payRate:Number(val(form,'payRate')),description:val(form,'description'),status:'open',createdAt:serverTimestamp()}); url('#/jobs'); }
  if(kind==='apply') { await setDoc(ref('applications',`${form.dataset.id}_${user().uid}`),{jobId:form.dataset.id,workerId:user().uid,employerId:form.dataset.employer,status:'applied',message:val(form,'message'),createdAt:serverTimestamp()}); url('#/applications'); }
 } catch(error) {showError(messageFor(error));} finally {busy=false;}
}
document.addEventListener('submit',submit);
document.addEventListener('submit',e=>{if(!e.target.matches('[data-search-form]'))return;e.preventDefault();applySearch(e.target);});
document.addEventListener('reset',e=>{
  const form=e.target;
  if(!form.matches('[data-search-form]'))return;
  searchVersions.set(form,(searchVersions.get(form)||0)+1);
  if(form.matches('[data-job-search]')) {
    e.preventDefault();
    for(const name of filterNames) if(form.elements[name]) form.elements[name].value='';
    form.querySelector('details').open=false;
    applySearch(form);
    return;
  }
  main.querySelectorAll('[data-result]').forEach(el=>el.hidden=false);
  form.querySelector('[data-filter-status]').textContent='';
});
document.addEventListener('input',e=>{if(e.target.matches('[data-video-query]'))filterVideos();});
document.addEventListener('change',e=>{if(e.target.matches('[data-video-topic],[data-video-status]'))filterVideos();});
document.addEventListener('input',e=>{if(!e.target.matches('[data-filter]'))return; const term=e.target.value.trim().toLowerCase(); main.querySelectorAll('[data-search]').forEach(item=>{item.hidden=!item.dataset.search.includes(term);});});
document.addEventListener('change',async e=> {if(!e.target.matches('[data-status]'))return; try {await updateDoc(ref('applications',e.target.dataset.status),{status:e.target.value,startConfirmation:deleteField()}); await render();}catch(error){showError(messageFor(error));}});
document.addEventListener('click',async e=>{const el=e.target.closest('[data-action]'); if(!el)return; try {const action=el.dataset.action; if(action==='copy-job'||action==='share-job'){const link=el.dataset.link, status=el.parentElement.querySelector('[data-share-status]'); if(action==='share-job' && navigator.share){try{await navigator.share({title:el.dataset.title,url:link});}catch(error){if(error.name!=='AbortError')status.textContent=T('Sharing is unavailable. Use Copy link.','No se puede compartir. Usa Copiar enlace.');}}else if(navigator.clipboard && window.isSecureContext){try{await navigator.clipboard.writeText(link);status.textContent=T('Link copied.','Enlace copiado.');}catch(_){status.textContent=link;}}else{status.textContent=link;}return;} if(action==='logout'){await signOut(auth);profile=null;learning=null;learningShared=false;url('#/');} if(action==='verify'){await reload(user());if(user().emailVerified){await user().getIdToken(true);await loadProfile();} await render();} if(action==='resend'){await sendEmailVerification(user(),applicationEmailSettings());showError(T('Verification email sent.','Correo de verificación enviado.'));} if(action==='watch-video'){if(profile?.role!=='worker'||!VIDEOS.some(v=>v[0]===el.dataset.id))return;await loadLearning();await saveLearning({...learning,watched:[...new Set([...learning.watched,el.dataset.id])]},learningShared);await learningPage();showError(T('Video marked watched.','Video marcado como visto.'));} if(action==='contact'){const c=await getDoc(ref('contacts',el.dataset.id));document.getElementById(`contact-${el.dataset.id}`).textContent=c.exists()?`${c.data().name} · ${c.data().email} ${c.data().phone}`:T('Contact unavailable','Contacto no disponible');} if(action==='closejob'){await updateDoc(ref('jobs',el.dataset.id),{status:'closed'});await render();} if(action==='confirm'){await updateDoc(ref('applications',el.dataset.id),{startConfirmation:el.dataset.value});await render();}}catch(error){showError(messageFor(error));}});
document.querySelector('#language').addEventListener('click',()=>{language=language==='en'?'es':'en';localStorage.setItem('fh-language',language);window.dispatchEvent(new Event('fasthire-language-change'));render();});
document.querySelector('.skip-link').addEventListener('click', event => { event.preventDefault(); main.focus(); main.scrollIntoView(); });
window.addEventListener('hashchange',render);
let stopEmployerNotifications=()=>{};
onAuthStateChanged(auth,async u=>{stopEmployerNotifications();stopEmployerNotifications=()=>{};profile=null;try{if(u){await Promise.all([loadDatabase(),reload(u)]);if(u.emailVerified){await u.getIdToken(true);await loadProfile();if(profile?.role==='employer'){ ({ startEmployerNotifications } = await import('./notifications.mjs')); stopEmployerNotifications=startEmployerNotifications(db,u.uid,T); }}}await render();}catch(error){page(T('Unable to connect','No se pudo conectar'),`<p>${escape(messageFor(error))}</p>`);}});

window.addEventListener('fasthire-cookie-change',()=>render());
