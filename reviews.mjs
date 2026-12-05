// Reviews are tied to hired applications. Firestore rules enforce eligibility.
export function createReviews({db, user, profile, api, page, card, T, escape, showError}) {
  const {collection, doc, getDocs, setDoc, query, where, serverTimestamp} = api;
  async function render() {
    const u=user(); if(!u||!profile())return;
    const role=profile().role;
    const snapshot=await getDocs(query(collection(db,'reviews'),where(role==='worker'?'workerId':'employerId','==',u.uid)));
    const rows=snapshot.docs.map(d=>d.data());
    page(T('My reviews','Mis reseñas'), rows.length ? rows.map(r=>card(`<h2>${escape(r.jobTitle)}</h2><p>${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</p><p>${escape(r.comment)}</p><p class="muted">${T('Employer feedback; not independently verified.','Comentarios del empleador; no verificados de forma independiente.')}</p>`)).join('') : card(`<p>${T('No reviews yet.','Aún no hay reseñas.')}</p>`));
  }
  async function submit(form) {
    const applicationId=form.dataset.application, workerId=form.dataset.worker, jobTitle=form.dataset.jobTitle;
    const data=new FormData(form), rating=Number(data.get('rating')), comment=String(data.get('comment')||'').trim();
    if(!Number.isInteger(rating)||rating<1||rating>5||comment.length<1||comment.length>1000) {showError(T('Choose 1–5 stars and write a review.','Elige entre 1 y 5 estrellas y escribe una reseña.'));return;}
    await setDoc(doc(db,'reviews',applicationId),{applicationId,workerId,employerId:user().uid,jobTitle,rating,comment,createdAt:serverTimestamp()});
    location.hash = '#/reviews';
    await render();
  }
  return {render, submit};
}
