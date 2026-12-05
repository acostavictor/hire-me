import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { distanceMiles } from '../geo.mjs';
const zips=JSON.parse(readFileSync(new URL('../zip-areas.json',import.meta.url)));
test('Census ZIP distances are in miles and support leading zeros',()=>{
  assert.ok(zips['00601']);
  assert.equal(distanceMiles(zips['32801'],zips['32801']),0);
  assert.ok(distanceMiles(zips['32801'],zips['33602'])>70);
  assert.ok(distanceMiles(zips['32801'],zips['33602'])<90);
});
