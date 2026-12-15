import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';import {workspace} from '../server/workspace.mjs';
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./legacy.sql',import.meta.url),'utf8'));
const adapter={prepare(sql){let values=[];return {bind(...v){values=v;return this},async all(){return {results:db.prepare(sql).all(...values)}},async first(){return db.prepare(sql).get(...values)||null},async run(){const r=db.prepare(sql).run(...values);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){db.exec('BEGIN');try{const results=[];for(const stmt of statements)results.push(await stmt.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}};
const env={DB:adapter,ADMIN_EMAIL:'admin@example.test',MADS_EMAIL:'mads@example.test',PATRICK_EMAIL:'patrick@example.test'};const request=(role='admin',body)=>new Request('https://example.test/api/workspace',{method:body?'POST':'GET',headers:{'oai-authenticated-user-id':role,'oai-authenticated-user-email':role+'@example.test','Origin':'https://example.test','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
const video={id:'video-a',title:'Testvideo',channel:'MadsTwiiz',dates:['2026-11-02','2026-11-02','2026-11-02'],publishDate:'2026-11-08',done:[false,false,false],plannedDates:[null,null,null]};
test('shared workspace enforces identity, preserves status, and detects concurrent changes',async()=>{assert.equal((await workspace(request('unknown'),env)).status,403);assert.equal((await workspace(request('patrick',{action:'initialize',videos:[video]}),env)).status,403);assert.equal((await workspace(request('admin',{action:'initialize',videos:[video]}),env)).status,200);let snapshot=await (await workspace(request('patrick'),env)).json();assert.equal(snapshot.videos.length,1);assert.equal(snapshot.user.role,'patrick');assert.equal((await workspace(request('patrick',{video:{...video,done:[true,false,false]},baseVersion:1}),env)).status,403);const updated={...video,title:'Managerens ændring'};assert.equal((await workspace(request('patrick',{video:updated,baseVersion:1}),env)).status,200);assert.equal((await workspace(request('mads',{video:{...video,title:'Gammel ændring'},baseVersion:1}),env)).status,409);assert.equal((await workspace(request('mads',{video:{...updated,done:[true,true,true]},baseVersion:2}),env)).status,200);snapshot=await (await workspace(request('patrick'),env)).json();assert.deepEqual(snapshot.videos[0].done,[true,true,true]);assert.equal(snapshot.videos[0].title,'Managerens ændring');const deleted={...snapshot.videos[0],deletedAt:new Date().toISOString()};assert.equal((await workspace(request('patrick',{video:deleted,baseVersion:3}),env)).status,200);assert.equal((await workspace(request('admin',{action:'initialize',videos:[]}),env)).status,200);assert.equal((await (await workspace(request(),env)).json()).videos.length,1)});

test('retrying an acknowledged import or edit does not duplicate or increment the saved video',async()=>{
  await workspace(request('admin',{action:'initialize',videos:[]}),env);
  const imported={...video,id:'retry-import',archived:true,publishDate:'',done:[true,true,true]};
  for(let attempt=0;attempt<2;attempt++){
    const response=await workspace(request('mads',{video:imported,baseVersion:0}),env);
    assert.equal(response.status,200);
    assert.equal((await response.json()).version,1);
  }
  assert.equal((await workspace(request('mads',{video:{...imported,title:'Conflicting create'},baseVersion:0}),env)).status,409);
  const edited={...imported,title:'Rettet titel'};
  for(let attempt=0;attempt<2;attempt++){
    const response=await workspace(request('mads',{video:edited,baseVersion:1}),env);
    assert.equal(response.status,200);
    assert.equal((await response.json()).version,2);
  }
  assert.equal((await workspace(request('mads',{video:{...edited,title:'Concurrent change'},baseVersion:1}),env)).status,409);
  db.prepare('DELETE FROM studio_videos WHERE id=?').run(imported.id);
});
