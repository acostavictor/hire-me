import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import nodemailer from 'nodemailer';
import { signToken, weekWindow, matchesJob } from './core.mjs';

// DRY_RUN is the default. The owner must deliberately enable SMTP sending.
const env=process.env, dry=env.DRY_RUN!=='false';
const max=Math.min(50,Math.max(1,Number.parseInt(env.MAX_EMAILS||'10',10)||10));
const scan=Math.min(5000,Math.max(max,Number.parseInt(env.MAX_USERS_SCANNED||'500',10)||500));
const base=new URL(env.PUBLIC_UNSUBSCRIBE_ORIGIN||'https://fasthire.app');
if(base.protocol!=='https:'||base.pathname!=='/'||base.search||base.hash) throw Error('PUBLIC_UNSUBSCRIBE_ORIGIN must be an HTTPS origin');
if(!env.UNSUBSCRIBE_SECRET || Buffer.byteLength(env.UNSUBSCRIBE_SECRET)<32) throw Error('UNSUBSCRIBE_SECRET must be at least 32 bytes');
if(!dry && (!env.SMTP_HOST||!env.SMTP_USER||!env.SMTP_PASSWORD||!env.MAIL_FROM)) throw Error('SMTP configuration missing');
initializeApp({credential:applicationDefault(),projectId:env.GOOGLE_CLOUD_PROJECT});
const db=getFirestore(), auth=getAuth(), window=weekWindow();
const transporter=dry?null:nodemailer.createTransport({host:env.SMTP_HOST,port:Number(env.SMTP_PORT||465),secure:env.SMTP_PORT?Number(env.SMTP_PORT)===465:true,auth:{user:env.SMTP_USER,pass:env.SMTP_PASSWORD},requireTLS:true});
// Only one live run may claim a week. Failed or interrupted runs require review.
const run=db.collection('digestRuns').doc(window.key);
if(!dry) {
  try {await run.create({status:'started',startedAt:Timestamp.now(),limit:max});}
  catch(error) {if(error.code===6||error.code==='already-exists') {console.log('This week already has a claimed run; no messages sent.');process.exit(0);} throw error;}
}
const profiles=await db.collection('users').where('alertsEnabled','==',true).limit(scan).get();
const query=await db.collection('jobs').where('status','==','open').where('createdAt','>=',Timestamp.fromDate(window.start)).where('createdAt','<',Timestamp.fromDate(window.end)).limit(1000).get();
const jobs=query.docs.map(doc=>({id:doc.id,...doc.data()}));
let sent=0, eligible=0;
for(const profileDoc of profiles.docs) {
  if(sent>=max) break;
  let profile=profileDoc.data();
  // Employer delivery is deliberately disabled until discoverability timestamps exist.
  if(profile.role!=='worker') continue;
  let account; try {account=await auth.getUser(profileDoc.id);} catch {continue;}
  if(!account.emailVerified||account.disabled||!account.email) continue;
  const candidates=jobs.filter(j=>matchesJob(profile,j,window.start,window.end)).slice(0,10);
  if(!candidates.length) continue;
  eligible++;
  if(dry) {console.log('Eligible worker digest (dry run)'); continue;}
  const claim=db.collection('digestDeliveries').doc(`${window.key}_${profileDoc.id}`);
  let acquired=false;
  await db.runTransaction(async tx=>{const prior=await tx.get(claim);if(!prior.exists){tx.create(claim,{status:'claimed',week:window.key,claimedAt:Timestamp.now()});acquired=true;}});
  if(!acquired) continue; // Claimed deliveries are never automatically retried after an ambiguous failure.
  try {
    const latest=await profileDoc.ref.get(); profile=latest.data(); account=await auth.getUser(profileDoc.id);
    if(!latest.exists||!account.emailVerified||account.disabled||!account.email||profile.alertsEnabled!==true) {await claim.update({status:'cancelled'});continue;}
    const recent=candidates.filter(j=>matchesJob(profile,j,window.start,window.end));
    if(!recent.length){await claim.update({status:'cancelled'});continue;}
    const token=signToken(profileDoc.id,env.UNSUBSCRIBE_SECRET,Math.floor(Date.now()/1000)+365*86400);
    const unsub=new URL('/unsubscribe',base);unsub.searchParams.set('token',token);
    const lines=recent.map(j=>`- ${String(j.title).replace(/[\r\n]/g,' ')} — ${String(j.city).replace(/[\r\n]/g,' ')}, ${String(j.state).replace(/[\r\n]/g,' ')}`);
    const info=await transporter.sendMail({from:env.MAIL_FROM,to:account.email,subject:'Your weekly FastHire jobs',text:`New jobs for your trade and area:\n\n${lines.join('\n')}\n\nSign in to view and apply: https://fasthire.app/#/jobs\n\nStop weekly alerts: ${unsub.href}`,headers:{'List-Unsubscribe':`<${unsub.href}>`}});
    await claim.update({status:'sent',sentAt:Timestamp.now(),messageId:String(info.messageId||'').slice(0,200)}); sent++;
  } catch(error) {await claim.update({status:'needs_review',failedAt:Timestamp.now()}).catch(()=>{});console.error('Digest delivery needs review; it will not be automatically retried.');}
}
if(!dry) await run.update({status:'complete',finishedAt:Timestamp.now(),sent});
console.log(JSON.stringify({dryRun:dry,scanned:profiles.size,eligible,sent,week:window.key,limit:max}));
