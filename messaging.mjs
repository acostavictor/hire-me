import { collection, doc, getDoc, getDocs, addDoc, query, where, serverTimestamp, onSnapshot } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

// Conversations are scoped to an application; the matching rules restrict
// reads and writes to that application's worker and hiring employer.
export function createMessaging({ db, user, profile, page, T, escape }) {
  let sending = false, stopThread = null;
  function leaveThread() { if(stopThread) {stopThread(); stopThread=null;} }
  window.addEventListener("hashchange",leaveThread);
  const text = (en, es) => T(en, es);
  const card = body => `<section class="launch-card">${body}</section>`;

  async function showInbox() {
    const current = user(), role = profile()?.role;
    if (!current || !['worker', 'employer'].includes(role)) return;
    const field = role === 'worker' ? 'workerId' : 'employerId';
    const result = await getDocs(query(collection(db, 'applications'), where(field, '==', current.uid)));
    const conversations = await Promise.all(result.docs.map(async item => {
      let title = text('Job application', 'Solicitud de empleo');
      try {
        const job = await getDoc(doc(db, 'jobs', item.data().jobId));
        if (job.exists()) title = job.data().title;
      } catch (_) { /* Closed or unavailable jobs remain accessible by conversation. */ }
      return { id: item.id, title };
    }));
    page(text('Messages', 'Mensajes'),
      `<p>${text('Message an employer or worker about an application.', 'Envía mensajes a un empleador o trabajador sobre una solicitud.')}</p>` +
      (conversations.length ? conversations.map(item => card(`<h2>${escape(item.title)}</h2><a class="btn secondary" href="#/messages/${encodeURIComponent(item.id)}">${text('Open conversation', 'Abrir conversación')}</a>`)).join('') :
        card(`<p>${text('There are no application conversations yet.', 'Aún no hay conversaciones sobre solicitudes.')}</p>`)));
  }

  async function showThread(applicationId) {
    const app = await getDoc(doc(db, 'applications', applicationId));
    const current = user();
    if (!app.exists() || !current || ![app.data().workerId, app.data().employerId].includes(current.uid)) {
      page(text('Conversation unavailable', 'Conversación no disponible'), `<a href="#/messages">${text('Back to messages', 'Volver a mensajes')}</a>`);
      return;
    }
    leaveThread();
    page(text('Conversation', 'Conversación'), `<p><a href="#/messages">← ${text('All messages', 'Todos los mensajes')}</a></p><div data-message-list role="log" aria-live="polite"><p>${text('Loading messages…','Cargando mensajes…')}</p></div><form class="launch-card launch-form" data-message-form data-application-id="${escape(applicationId)}"><label>${text('Your message', 'Tu mensaje')}<textarea name="text" required maxlength="2000" rows="4"></textarea></label><button class="btn" type="submit">${text('Send message', 'Enviar mensaje')}</button><p data-message-status role="status"></p></form>`);
    stopThread=onSnapshot(collection(db,'applications',applicationId,'messages'),snapshots=>{
      const target=document.querySelector('[data-message-list]');if(!target)return;
      const messages=snapshots.docs.map(item=>({id:item.id,...item.data()}));
      messages.sort((a,b)=>(a.createdAt?.toMillis?.()||0)-(b.createdAt?.toMillis?.()||0)||a.id.localeCompare(b.id));
      target.innerHTML=messages.map(message=>card(`<strong>${message.senderId===current.uid?text('You','Tú'):text('Other participant','Otra persona')}</strong><p class="message-text">${escape(message.text)}</p>`)).join('')||card(`<p>${text('Start the conversation below.','Inicia la conversación abajo.')}</p>`);
    },()=>{const target=document.querySelector('[data-message-list]');if(target)target.textContent=text('Could not load messages.','No se pudieron cargar los mensajes.');});
  }

  document.addEventListener('submit', async event => {
    const form = event.target;
    if (!form.matches('[data-message-form]')) return;
    event.preventDefault();
    const content = String(new FormData(form).get('text') || '').trim();
    if (!content || sending) return;
    sending = true;
    const status = form.querySelector('[data-message-status]');
    const send = form.querySelector('button[type="submit"]');
    send.disabled = true;
    try {
      await addDoc(collection(db, 'applications', form.dataset.applicationId, 'messages'), { senderId: user().uid, text: content, createdAt: serverTimestamp() });
      form.reset(); status.textContent = text('Message sent.', 'Mensaje enviado.'); send.disabled = false;
    } catch (_) {
      status.textContent = text('Could not send your message. Please try again.', 'No se pudo enviar tu mensaje. Inténtalo de nuevo.');
      send.disabled = false;
    } finally { sending = false; }
  });

  return { showInbox, showThread };
}
