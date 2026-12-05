/* Limited-release interface. Data access is enforced by Firestore rules. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, reload, signOut, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, serverTimestamp, deleteField, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const config = { apiKey: 'AIzaSyCbqVXBIVyd9quZH_PsZtfPE_qz8o12GkQ', authDomain: 'fasthire-82f2b.firebaseapp.com', projectId: 'fasthire-82f2b', storageBucket: 'fasthire-82f2b.firebasestorage.app', messagingSenderId: '60937280596', appId: '1:60937280596:web:e46515f48063d3513821c1' };
// The local test switch is accepted only on loopback and uses a demo project.
const useEmulators = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('emulator') === '1';
const firebase = initializeApp(useEmulators ? {...config, projectId:'demo-fasthire-rules'} : config), auth = getAuth(firebase), db = getFirestore(firebase);
if (useEmulators) { connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true}); connectFirestoreEmulator(db,'127.0.0.1',8181); }
const main = document.querySelector('#main'), nav = document.querySelector('#nav'), account = document.querySelector('#account');
let language = localStorage.getItem('fh-language') === 'es' ? 'es' : 'en', profile = null, busy = false;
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
function showError(message) { const node = document.querySelector('#notice'); if (node) { node.textContent = message; node.hidden = false; node.focus(); } }
function messageFor(error) {
  console.error('FastHire error', error?.code || 'unknown');
  if (error?.code === 'auth/weak-password') return T('Choose a stronger password.','Elige una contraseña más segura.');
  if (error?.code === 'auth/invalid-email') return T('Enter a valid email address.','Introduce un correo válido.');
  if (error?.code === 'auth/too-many-requests') return T('Too many attempts. Please try again later.','Demasiados intentos. Inténtalo más tarde.');
  if (error?.code?.startsWith('auth/')) return T('Could not complete that request. Check your details or try again later.','No se pudo completar. Comprueba tus datos o inténtalo más tarde.');
  return T('Could not complete that request. Please try again.','No se pudo completar. Inténtalo de nuevo.');
}
function page(title, body) { main.innerHTML = `<h1>${title}</h1><div id="notice" class="launch-status" role="alert" tabindex="-1" hidden></div>${body}`; }
function shell() {
  document.documentElement.lang = language;
  document.querySelector('#language').textContent = language === 'es' ? 'English' : 'Español';
  document.querySelector('#installButton').textContent = T('Add to home screen','Añadir a inicio');
  account.innerHTML = user() ? `<button class="btn small ghost" type="button" data-action="logout">${T('Sign out','Cerrar sesión')}</button>` : `<a href="#/login">${T('Sign in','Iniciar sesión')}</a>`;
  let links = [[T('Home','Inicio'),'#/']];
  if (profile?.role === 'worker') links.push([T('Jobs','Empleos'),'#/jobs'],[T('My applications','Mis solicitudes'),'#/applications']);
  if (profile?.role === 'employer') links.push([T('Find workers','Buscar trabajadores'),'#/workers'],[T('My jobs','Mis empleos'),'#/jobs'],[T('Applicants','Solicitantes'),'#/applications']);
  if (user()?.emailVerified && profile) links.push([T('My profile','Mi perfil'),'#/profile']);
  nav.innerHTML = links.map(([label,href])=>`<a href="${href}">${label}</a>`).join('');
}
function loginPage() { page(T('Sign in','Iniciar sesión'),card(`<form class="launch-form" data-form="login">${f('email',T('Email','Correo electrónico'),'email','required autocomplete="email"')}${f('password',T('Password','Contraseña'),'password','required autocomplete="current-password"')}${button(T('Sign in','Iniciar sesión'))}</form><div class="launch-actions"><a href="#/register">${T('Create an account','Crear una cuenta')}</a> · <a href="#/reset">${T('Forgot password?','¿Olvidaste tu contraseña?')}</a></div>`)); }
function registrationPage() { page(T('Create an account','Crear una cuenta'),card(`<p>${T('We will email you a verification link before you complete your profile.','Te enviaremos un enlace de verificación antes de completar tu perfil.')}</p><form class="launch-form" data-form="register">${f('email',T('Email','Correo electrónico'),'email','required autocomplete="email"')}${f('password',T('Password (at least 8 characters)','Contraseña (al menos 8 caracteres)'),'password','required minlength="8" autocomplete="new-password"')}${button(T('Create account','Crear cuenta'))}</form><p><a href="#/login">${T('Already have an account? Sign in','¿Ya tienes cuenta? Inicia sesión')}</a></p>`)); }
function verifyPage() { page(T('Verify your email','Verifica tu correo'),card(`<p>${T('Open the verification link sent to','Abre el enlace de verificación enviado a')} <strong>${escape(user()?.email)}</strong>. ${T('Then return here and check again.','Luego vuelve aquí y comprueba de nuevo.')}</p><div class="launch-actions">${button(T('I verified my email','Ya verifiqué mi correo'),'verify')}${button(T('Resend email','Reenviar correo'),'resend','class="btn secondary"')}</div>`)); }
async function profilePage() {
  let p = profile || {}; const creating = !profile;
  let existingContact = {}, listed = false;
  if (!creating) {
    const contact = await getDoc(ref('contacts', user().uid));
    existingContact = contact.exists() ? contact.data() : {};
    if (p.role === 'worker') {
      const listing = await getDoc(ref('workerCards', user().uid));
      listed = listing.exists() && listing.data().available === true;
    }
  }
  page(creating ? T('Complete your profile','Completa tu perfil') : T('My profile','Mi perfil'),card(`<p>${T('Choose whether you are looking for work or hiring.','Elige si buscas trabajo o si estás contratando.')}</p><form class="launch-form" data-form="profile">
    ${creating ? `<label>${T('I am a','Soy')}<select name="role" required><option value="worker">${T('Worker','Trabajador')}</option><option value="employer">${T('Employer','Empleador')}</option></select></label>` : `<p>${T('Account type','Tipo de cuenta')}: ${escape(p.role)}</p>`}
    ${f('name',T('Full name or company name','Nombre completo o empresa'),'text',`required maxlength="100" value="${escape(p.name||'')}"`)}
    ${f('city',T('City','Ciudad'),'text',`required maxlength="100" value="${escape(p.city||'')}"`)}
    ${f('state',T('State abbreviation','Abreviatura del estado'),'text',`required pattern="[A-Za-z]{2}" maxlength="2" value="${escape(p.state||'')}"`)}
    ${f('zip',T('ZIP code','Código postal'),'text',`maxlength="10" value="${escape(p.zip||'')}"`)}
    ${f('trade',T('Trade','Oficio'),'text',`required maxlength="100" value="${escape(p.trade||'')}"`)}
    ${f('phone',T('Phone (optional)','Teléfono (opcional)'),'tel',`maxlength="40" autocomplete="tel" value="${escape(existingContact.phone || '')}"`)}
    <label class="checkbox"><input name="discoverable" type="checkbox" ${listed ? 'checked' : ''}><span>${T('If I am a worker, allow signed-in employers to find my name, trade, city, state, and ZIP code.','Si soy trabajador, permito que los empleadores registrados encuentren mi nombre, oficio, ciudad, estado y código postal.')}</span></label>
    <p>${T('Your email and phone can be viewed by verified FastHire members who have your profile or job link. Weekly alerts are not available yet.','Los miembros verificados de FastHire con tu perfil o empleo pueden ver tu correo y teléfono. Las alertas semanales aún no están disponibles.')}</p>${button(T('Save profile','Guardar perfil'))}</form>`));
}
async function loadProfile() { const snap = await getDoc(ref('users',user().uid)); profile = snap.exists() ? snap.data() : null; }
async function documents(q) { return (await getDocs(q)).docs.map(x => ({id:x.id,...x.data()})); }
async function jobsPage() {
  if (profile.role === 'worker') {
    const jobs = await documents(query(collection(db,'jobs'),where('status','==','open')));
    page(T('Find jobs','Buscar empleos'),jobs.length ? filterInput()+jobs.map(j=>searchableCard(`<h2>${escape(j.title)}</h2><p>${escape(j.trade)} · ${escape(j.city)}, ${escape(j.state)} ${escape(j.zip)}</p><p>${T('Starts','Comienza')}: ${escape(j.startDate)} · ${T('Workers needed','Trabajadores necesarios')}: ${escape(j.workersNeeded)}</p><div class="launch-actions"><a class="btn" href="#/apply/${encodeURIComponent(j.id)}">${T('View and apply','Ver y solicitar')}</a></div>`,[j.title,j.trade,j.city,j.state,j.zip].join(' '))).join('') : card(`<p>${T('No jobs have been posted yet.','Aún no hay empleos publicados.')}</p>`));
  } else {
    const jobs = await documents(query(collection(db,'jobs'),where('employerId','==',user().uid)));
    page(T('My jobs','Mis empleos'),`<p><a class="btn" href="#/post">${T('Post a crew request','Publicar una solicitud de cuadrilla')}</a></p>` + (jobs.length ? jobs.map(j=>card(`<h2>${escape(j.title)}</h2><p>${escape(j.city)}, ${escape(j.state)} · ${escape(j.status)}</p>${j.status==='open' ? button(T('Close job','Cerrar empleo'),'closejob',`data-id="${escape(j.id)}"`) : ''}`)).join('') : card(`<p>${T('No jobs posted yet.','Aún no has publicado empleos.')}</p>`)));
  }
}
function postPage() { if(profile.role!=='employer') return url('#/'); page(T('Post a crew request','Publicar solicitud de cuadrilla'),card(`<form class="launch-form" data-form="job">${f('title',T('Job title','Título del empleo'),'text','required maxlength="160"')}${f('trade',T('Trade','Oficio'),'text','required maxlength="100"')}${f('city',T('City','Ciudad'),'text','required maxlength="100"')}${f('state',T('State abbreviation','Abreviatura del estado'),'text','required pattern="[A-Za-z]{2}" maxlength="2"')}${f('zip',T('ZIP code','Código postal'),'text','maxlength="10"')}${f('startDate',T('Start date','Fecha de inicio'),'date','required')}${f('workersNeeded',T('Workers needed','Trabajadores necesarios'),'number','min="1" max="100" value="1" required')}${f('payRate',T('Hourly rate in USD','Pago por hora en dólares'),'number','min="0.01" max="1000" step="0.01" required')}<label>${T('Job details','Detalles del empleo')}<textarea name="description" maxlength="2000" required></textarea></label>${button(T('Post job','Publicar empleo'))}</form>`)); }
async function applyPage(id) {
  if(profile.role!=='worker') return url('#/');
  const snap = await getDoc(ref('jobs',id)); if(!snap.exists() || snap.data().status!=='open') return page(T('Job unavailable','Empleo no disponible'),'');
  const j=snap.data(); const existing=await getDoc(ref('applications',`${id}_${user().uid}`)).catch(()=>null);
  let contact=''; try { const c=await getDoc(ref('contacts',j.employerId)); if(c.exists()) contact=`<p>${T('Employer contact','Contacto del empleador')}: ${escape(c.data().name)} · ${escape(c.data().email)} ${escape(c.data().phone)}</p>`; } catch (_) {}
  page(escape(j.title),card(`<p>${escape(j.trade)} · ${escape(j.city)}, ${escape(j.state)} · ${escape(j.startDate)}</p>${j.payRate ? `<p>$${escape(j.payRate)} / ${T('hour','hora')}</p>` : ''}${j.description ? `<p>${escape(j.description)}</p>` : ''}${contact}${existing?.exists() ? `<p>${T('You have already applied.','Ya has solicitado este empleo.')}</p>` : `<form class="launch-form" data-form="apply" data-id="${escape(id)}" data-employer="${escape(j.employerId)}"><label>${T('Message to employer','Mensaje al empleador')}<textarea name="message" maxlength="2000"></textarea></label>${button(T('Apply','Solicitar'))}</form>`}`));
}
async function workersPage() { if(profile.role!=='employer') return url('#/'); const workers=await documents(query(collection(db,'workerCards'),where('available','==',true))); page(T('Available workers','Trabajadores disponibles'),workers.length ? filterInput()+workers.map(w=>searchableCard(`<h2>${escape(w.name)}</h2><p>${escape(w.trade)} · ${escape(w.city)}, ${escape(w.state)} ${escape(w.zip)}</p>${button(T('Show contact','Ver contacto'),'contact',`data-id="${escape(w.id)}"`)}<div id="contact-${escape(w.id)}"></div>`,[w.name,w.trade,w.city,w.state,w.zip].join(' '))).join('') : card(`<p>${T('No workers have chosen to appear yet.','Aún no hay trabajadores disponibles.')}</p>`)); }
async function applicationsPage() { const role=profile.role, apps=await documents(query(collection(db,'applications'),where(role==='worker'?'workerId':'employerId','==',user().uid))); let html=''; for (const a of apps) { let label=escape(a.jobId), contact=''; try { const j=await getDoc(ref('jobs',a.jobId)); if(j.exists()) label=escape(j.data().title); } catch (_) {} if(role==='employer') { try {const c=await getDoc(ref('contacts',a.workerId)); if(c.exists()) contact=`<p>${escape(c.data().name)} · ${escape(c.data().email)} ${escape(c.data().phone)}</p>`;} catch (_) {} } html+=card(`<h2>${label}</h2>${contact}<p>${T('Status','Estado')}: ${escape(a.status)}${a.startConfirmation ? ' · '+escape(a.startConfirmation) : ''}</p>${a.message?`<p>${escape(a.message)}</p>`:''}${role==='employer'?`<label>${T('Update status','Actualizar estado')} <select data-status="${escape(a.id)}"><option value="">${T('Choose','Elegir')}</option><option value="viewed">${T('Viewed','Revisado')}</option><option value="shortlisted">${T('Shortlisted','Preseleccionado')}</option><option value="hired">${T('Hired','Contratado')}</option><option value="declined">${T('Declined','Rechazado')}</option></select></label>`:a.status==='hired'?`<div class="launch-actions">${button(T('Confirm start','Confirmar inicio'),'confirm',`data-id="${escape(a.id)}" data-value="confirmed"`)}${button(T('Decline','Rechazar'),'confirm',`data-id="${escape(a.id)}" data-value="declined"`)}</div>`:''}`); } page(role==='employer'?T('Applicants','Solicitantes'):T('My applications','Mis solicitudes'),html||card(`<p>${T('No applications yet.','Aún no hay solicitudes.')}</p>`)); }
async function render() { shell(); if (!user()) { const h=location.hash; if(h==='#/login') return loginPage(); if(h==='#/register') return registrationPage(); if(h==='#/reset') return page(T('Reset password','Restablecer contraseña'),card(`<form class="launch-form" data-form="reset">${f('email',T('Email','Correo electrónico'),'email','required')}${button(T('Send reset link','Enviar enlace'))}</form>`)); return page(T('Find your next construction opportunity','Encuentra tu próxima oportunidad en construcción'),`<div class="launch-hero"><p>${T('Connect workers and employers on FastHire.','Conecta a trabajadores y empleadores en FastHire.')}</p><div class="launch-actions"><a class="btn" href="#/register">${T('Create an account','Crear cuenta')}</a><a class="btn secondary" href="#/login">${T('Sign in','Iniciar sesión')}</a></div></div>`); }
  if(!user().emailVerified) return verifyPage();
  if(!profile) return profilePage();
  const [route,id] = location.hash.replace(/^#\/?/,'').split('/');
  try { if(route==='profile') return profilePage(); if(route==='jobs') return await jobsPage(); if(route==='post') return postPage(); if(route==='workers') return await workersPage(); if(route==='applications') return await applicationsPage(); if(route==='apply' && id) return await applyPage(decodeURIComponent(id)); page(T('Welcome to FastHire','Bienvenido a FastHire'),card(`<h2>${escape(profile.name)}</h2><p>${T('Use the menu to find opportunities and manage your activity.','Usa el menú para buscar oportunidades y administrar tu actividad.')}</p><p>${T('Weekly email alerts and the training portal are not available in this first release.','Las alertas semanales y el portal de capacitación aún no están disponibles.')}</p>`)); } catch(error) { page(T('Unable to load','No se pudo cargar'),`<p>${escape(messageFor(error))}</p>`); }
}
async function submit(e) { const form=e.target; if(!form.matches('[data-form]')) return; e.preventDefault(); if(busy) return; busy=true; const kind=form.dataset.form;
 try {
  if(kind==='register') { const cred=await createUserWithEmailAndPassword(auth,val(form,'email'),val(form,'password')); try {await sendEmailVerification(cred.user);} catch(_) { await render(); showError(T('Account created, but the email was not sent. Use Resend email.','Cuenta creada, pero no se envió el correo. Pulsa Reenviar correo.')); } }
  if(kind==='login') { await signInWithEmailAndPassword(auth,val(form,'email'),val(form,'password')); }
  if(kind==='reset') { try {await sendPasswordResetEmail(auth,val(form,'email'));} catch(_) {} showError(T('If the address is eligible, a reset email will be sent.','Si el correo es válido, enviaremos un enlace.')); }
  if(kind==='profile') { const role=profile?.role || val(form,'role'); const data={role,name:val(form,'name'),city:val(form,'city'),state:val(form,'state').toUpperCase(),zip:val(form,'zip'),trade:val(form,'trade'),alertsEnabled:false}; await setDoc(ref('users',user().uid),data); profile=data; await setDoc(ref('contacts',user().uid),{email:user().email||'', phone:val(form,'phone'),name:data.name}); if(role==='worker') { if(form.elements.discoverable.checked) await setDoc(ref('workerCards',user().uid),{name:data.name,city:data.city,state:data.state,zip:data.zip,trade:data.trade,available:true}); else await deleteDoc(ref('workerCards',user().uid)); } url('#/'); await render(); }
  if(kind==='job') { const target=doc(collection(db,'jobs')); await setDoc(target,{employerId:user().uid,title:val(form,'title'),trade:val(form,'trade'),city:val(form,'city'),state:val(form,'state').toUpperCase(),zip:val(form,'zip'),startDate:val(form,'startDate'),workersNeeded:Number(val(form,'workersNeeded')),payRate:Number(val(form,'payRate')),description:val(form,'description'),status:'open',createdAt:serverTimestamp()}); url('#/jobs'); }
  if(kind==='apply') { await setDoc(ref('applications',`${form.dataset.id}_${user().uid}`),{jobId:form.dataset.id,workerId:user().uid,employerId:form.dataset.employer,status:'applied',message:val(form,'message'),createdAt:serverTimestamp()}); url('#/applications'); }
 } catch(error) {showError(messageFor(error));} finally {busy=false;}
}
document.addEventListener('submit',submit);
document.addEventListener('input',e=>{if(!e.target.matches('[data-filter]'))return; const term=e.target.value.trim().toLowerCase(); main.querySelectorAll('[data-search]').forEach(item=>{item.hidden=!item.dataset.search.includes(term);});});
document.addEventListener('change',async e=> {if(!e.target.matches('[data-status]'))return; try {await updateDoc(ref('applications',e.target.dataset.status),{status:e.target.value,startConfirmation:deleteField()}); await render();}catch(error){showError(messageFor(error));}});
document.addEventListener('click',async e=>{const el=e.target.closest('[data-action]'); if(!el)return; try {const action=el.dataset.action; if(action==='logout'){await signOut(auth);profile=null;url('#/');} if(action==='verify'){await reload(user());if(user().emailVerified){await user().getIdToken(true);await loadProfile();} await render();} if(action==='resend'){await sendEmailVerification(user());showError(T('Verification email sent.','Correo de verificación enviado.'));} if(action==='contact'){const c=await getDoc(ref('contacts',el.dataset.id));document.getElementById(`contact-${el.dataset.id}`).textContent=c.exists()?`${c.data().name} · ${c.data().email} ${c.data().phone}`:T('Contact unavailable','Contacto no disponible');} if(action==='closejob'){await updateDoc(ref('jobs',el.dataset.id),{status:'closed'});await render();} if(action==='confirm'){await updateDoc(ref('applications',el.dataset.id),{startConfirmation:el.dataset.value});await render();}}catch(error){showError(messageFor(error));}});
document.querySelector('#language').addEventListener('click',()=>{language=language==='en'?'es':'en';localStorage.setItem('fh-language',language);render();});
window.addEventListener('hashchange',render);
onAuthStateChanged(auth,async u=>{profile=null;try{if(u){await reload(u);if(u.emailVerified){await u.getIdToken(true);await loadProfile();}}await render();}catch(error){page(T('Unable to connect','No se pudo conectar'),`<p>${escape(messageFor(error))}</p>`);}});
