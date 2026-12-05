import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { signToken,readToken,weekWindow,matchesJob } from './core.mjs';
const secret='x'.repeat(40), now=1000000;
test('unsubscribe token is authenticated, expires, and rejects malformed input',()=>{
 const token=signToken('worker',secret,now+10);
 assert.equal(readToken(token,secret,now),'worker');
 assert.equal(readToken(token,secret,now+11),null);
 assert.equal(readToken(token+'x',secret,now),null);
 assert.equal(readToken(token,'y'.repeat(40),now),null);
 assert.equal(readToken('bad',secret,now),null);
});
test('digest uses completed Monday-to-Monday UTC week',()=>{
 const w=weekWindow(new Date('2026-12-05T12:00:00Z'));
 assert.equal(w.start.toISOString(),'2026-11-23T00:00:00.000Z');
 assert.equal(w.end.toISOString(),'2026-11-30T00:00:00.000Z');
});
test('only explicitly opted-in workers receive matching open, dated jobs',()=>{
 const start=new Date('2026-11-23T00:00:00Z'),end=new Date('2026-11-30T00:00:00Z');
 const p={role:'worker',alertsEnabled:true,emailDigestConsentVersion:'2026-12',trade:'Painter',zip:'32801'};
 const j={status:'open',trade:'painter',zip:'32801',createdAt:new Date('2026-11-25')};
 assert.equal(matchesJob(p,j,start,end),true);
 for(const other of [{...p,alertsEnabled:false},{...p,emailDigestConsentVersion:undefined},{...p,role:'employer'},{...p,zip:'32802'}]) assert.equal(matchesJob(other,j,start,end),false);
 for(const other of [{...j,status:'closed'},{...j,createdAt:new Date('2026-11-30')},{...j,createdAt:null},{...j,trade:'roofer'}]) assert.equal(matchesJob(p,other,start,end),false);
});
