import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../launch.mjs',import.meta.url),'utf8');
const start=source.indexOf('function filterVideos() {'), end=source.indexOf('\nasync function learningPage()',start);
const code=source.slice(start,end)+'\nfilterVideos();';
test('training filters combine query, topic and viewing status',()=>{
  const cards=[{dataset:{search:'floor openings aberturas',videoTopic:'falls',videoWatched:'yes'}},{dataset:{search:'floor hazards',videoTopic:'electrical',videoWatched:'no'}},{dataset:{search:'skylights',videoTopic:'falls',videoWatched:'no'}}];
  const controls={'[data-video-query]':{value:'floor'},'[data-video-topic]':{value:'falls'},'[data-video-status]':{value:'yes'},'[data-video-count]':{textContent:''}};
  vm.runInNewContext(code,{main:{querySelector:s=>controls[s],querySelectorAll:()=>cards},T:(en)=>en});
  assert.deepEqual(cards.map(c=>c.hidden),[false,true,true]);assert.equal(controls['[data-video-count]'].textContent,'1 videos found');
});
