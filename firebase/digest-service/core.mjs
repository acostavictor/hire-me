import { createHmac, timingSafeEqual } from 'node:crypto';

export function signToken(uid, secret, expires) {
  if (!secret || Buffer.byteLength(secret)<32 || !uid || !Number.isSafeInteger(expires)) throw Error('Invalid token configuration');
  const payload=Buffer.from(JSON.stringify({uid,exp:expires})).toString('base64url');
  const signature=createHmac('sha256',secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}
export function readToken(token, secret, now=Math.floor(Date.now()/1000)) {
  if (typeof token!=='string' || token.length>2048 || !secret || Buffer.byteLength(secret)<32) return null;
  const parts=token.split('.'); if(parts.length!==2) return null;
  const expected=createHmac('sha256',secret).update(parts[0]).digest();
  let supplied; try {supplied=Buffer.from(parts[1],'base64url');} catch {return null;}
  if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected)) return null;
  try {const data=JSON.parse(Buffer.from(parts[0],'base64url').toString('utf8'));return typeof data.uid==='string' && data.uid.length>0 && Number.isSafeInteger(data.exp) && data.exp>=now ? data.uid:null;} catch {return null;}
}
export function weekWindow(now=new Date()) {
  if (!Number.isFinite(now.getTime())) throw Error('Invalid time');
  const end=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
  end.setUTCDate(end.getUTCDate()-(end.getUTCDay()+6)%7);
  return {start:new Date(end.getTime()-7*86400000),end,key:end.toISOString().slice(0,10)};
}
export function matchesJob(profile, job, start, end) {
  if(profile?.role!=='worker'||profile.alertsEnabled!==true||profile.emailDigestConsentVersion!=='2026-12'||job?.status!=='open') return false;
  const date=job.createdAt instanceof Date?job.createdAt:job.createdAt?.toDate?.();
  if(!(date instanceof Date)||!Number.isFinite(date.getTime())||date<start||date>=end) return false;
  const normal=x=>String(x??'').trim().toLowerCase();
  const trade=normal(profile.trade); if(!trade||normal(job.trade)!==trade) return false;
  const zip=normal(profile.zip); if(/^\d{5}$/.test(zip)) return normal(job.zip).slice(0,5)===zip;
  return !!normal(profile.city)&&/^[a-z]{2}$/.test(normal(profile.state))&&normal(profile.city)===normal(job.city)&&normal(profile.state)===normal(job.state);
}
