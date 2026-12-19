import {test} from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {createTrophyImageLoader} from '../client/trophy-editor.js';
import {illustrated, trophies} from '../client/trophy-data.js';

test('failed trophy images retry and recover on a later click without caching the failure',async()=>{
  let attempts=0;
  const sources=[];
  const load=createTrophyImageLoader(()=>({
    set src(value){sources.push(value)},
    async decode(){attempts++;if(attempts<=2)throw new Error('temporary load failure')}
  }));
  assert.equal(await load('/trophy-assets/laliga.webp'),null);
  assert.equal(attempts,2);
  const recovered=await load('/trophy-assets/laliga.webp');
  assert.ok(recovered);
  assert.equal(attempts,3);
  assert.strictEqual(await load('/trophy-assets/laliga.webp'),recovered);
  assert.equal(attempts,3);
  assert.match(sources[1],/^\/trophy-assets\/laliga\.webp\?retry=/);
});

test('simultaneous library and cabinet requests share image loading',async()=>{
  let attempts=0;
  const load=createTrophyImageLoader(()=>({async decode(){attempts++}}));
  const first=load('/trophy-assets/ucl.webp');
  const second=load('/trophy-assets/ucl.webp');
  assert.strictEqual(first,second);
  await first;
  assert.equal(attempts,1);
});

test('all catalog trophies have a packaged source image',async()=>{
  assert.deepEqual(illustrated,new Set(trophies.map(trophy=>trophy.id)));
  await Promise.all([...illustrated,'walnut'].map(id=>access(new URL('../public/trophy-assets/'+id+'.webp',import.meta.url))));
});
