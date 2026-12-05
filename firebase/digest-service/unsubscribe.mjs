import http from 'node:http';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readToken } from './core.mjs';

const secret=process.env.UNSUBSCRIBE_SECRET;
if(!secret||Buffer.byteLength(secret)<32) throw Error('UNSUBSCRIBE_SECRET must be at least 32 bytes');
initializeApp({credential:applicationDefault(),projectId:process.env.GOOGLE_CLOUD_PROJECT});
const db=getFirestore(), port=Number(process.env.PORT||8080);
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const server=http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'none'; form-action 'self'; base-uri 'none'");
  const url=new URL(req.url,'http://localhost');
  if(url.pathname!=='/unsubscribe'){res.writeHead(404).end('Not found');return;}
  if(req.method==='GET') {
    const token=url.searchParams.get('token')||'';
    if(!readToken(token,secret)){res.writeHead(400).end('This unsubscribe link is invalid or expired. Please change alert preferences in your FastHire profile.');return;}
    res.end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Unsubscribe from FastHire</title><h1>Stop weekly FastHire alerts?</h1><p>Your account will remain active.</p><form method="post" action="/unsubscribe"><input type="hidden" name="token" value="${safe(token)}"><button type="submit">Unsubscribe</button></form></html>`);return;
  }
  if(req.method!=='POST'){res.writeHead(405).end('Method not allowed');return;}
  let body=''; for await(const chunk of req){body+=chunk;if(body.length>4096){res.writeHead(413).end('Request too large');return;}}
  const uid=readToken(new URLSearchParams(body).get('token'),secret);
  if(!uid){res.writeHead(400).end('This unsubscribe link is invalid or expired.');return;}
  try {const ref=db.collection('users').doc(uid);await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(snap.exists)tx.update(ref,{alertsEnabled:false});});res.end('<!doctype html><title>Unsubscribed</title><h1>You are unsubscribed.</h1><p>You can change your preference in your FastHire profile.</p>');} catch {res.writeHead(503).end('Unable to unsubscribe right now. Please try again or contact support@fasthire.app.');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Unsubscribe listener on local port ${port}`));
