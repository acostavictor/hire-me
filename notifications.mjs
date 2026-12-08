import { collection, query, where, onSnapshot } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
// Alerts are limited to verified employers with the site open. No notification
// documents are exposed or created by other users.
export function startEmployerNotifications(db, uid, T) {
  let active=true, initialized=false;const subscriptions=new Map();
  const area=document.createElement('div');area.className='employer-notices';area.setAttribute('aria-live','polite');document.body.appendChild(area);
  function alert(text,href) {const node=document.createElement('div');node.className='employer-notice';const a=document.createElement('a');a.href=href;a.textContent=text;const close=document.createElement('button');close.type='button';close.setAttribute('aria-label',T('Dismiss notification','Cerrar notificación'));close.textContent='×';close.onclick=()=>node.remove();a.onclick=()=>node.remove();node.append(a,close);area.prepend(node);while(area.children.length>4)area.lastElementChild.remove();}
  const stop=onSnapshot(query(collection(db,'applications'),where('employerId','==',uid)),snapshot=>{
    for(const change of snapshot.docChanges()) {
      const doc=change.doc,id=doc.id;
      if(change.type==='removed'){subscriptions.get(id)?.();subscriptions.delete(id);continue;}
      if(change.type!=='added')continue;
      if(initialized)alert(T('New job application','Nueva solicitud de empleo'),'#/applications');
      let ready=false;
      const unsub=onSnapshot(collection(db,'applications',id,'messages'),messages=>{
        if(ready)for(const change of messages.docChanges()) if(change.type==='added'&&change.doc.data().senderId!==uid&&location.hash!==`#/messages/${encodeURIComponent(id)}`)alert(T('New message from a worker','Nuevo mensaje de un trabajador'),`#/messages/${encodeURIComponent(id)}`);
        ready=true;
      },()=>{});
      subscriptions.set(id,unsub);
    }
    initialized=true;
  },()=>{});
  return ()=>{active=false;stop();for(const unsub of subscriptions.values())unsub();subscriptions.clear();area.remove();};
}
