import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {geminiIntro,introRequest,storedGeminiKey} from '../server/gemini-intro.mjs';
test('rewrite uses the current intro and instruction, and rejects oversized input',()=>{
  const body={intro:'Current intro',instruction:'Make it shorter',title:'Video',channel:'MadsTwiiz'},payload=introRequest(body);assert.match(payload.contents[0].parts[0].text,/Current intro/);assert.match(payload.contents[0].parts[0].text,/Make it shorter/);assert.ok(introRequest({...body,intro:''}));assert.equal(introRequest({...body,instruction:''}),null);assert.equal(introRequest({...body,intro:'x'.repeat(20001)}),null);assert.equal(introRequest(null),null);
});
test('Gemini keys are encrypted, never returned, role restricted and removable; generated output is bounded',async()=>{
  const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE studio_meta(id TEXT PRIMARY KEY,value TEXT NOT NULL)');const DB={prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){return db.prepare(sql).get(...args)},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}};
  const env={DB,ADMIN_EMAIL:'admin@test',MADS_EMAIL:'mads@test',PATRICK_EMAIL:'patrick@test',YOUTUBE_TOKEN_ENCRYPTION_KEY:Buffer.alloc(32,7).toString('base64')},key='test-gemini-credential-not-a-real-key';
  const req=(role,body)=>new Request('https://app.test/api/gemini-intro',{method:body?'POST':'GET',headers:{'oai-authenticated-user-id':role,'oai-authenticated-user-email':role+'@test',Origin:'https://app.test','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const original=global.fetch;let finishReason='STOP',calls=0;
  global.fetch=async(url,options)=>{calls++;assert.equal(options.headers['x-goog-api-key'],key);assert.ok(String(url).startsWith('https://generativelanguage.googleapis.com/v1beta/models/'));if(!options.body)return Response.json({name:'model'});const sent=JSON.parse(options.body);assert.match(sent.contents[0].parts[0].text,/Original intro/);return Response.json({candidates:[{finishReason,content:{parts:[{text:'hidden thinking',thought:true},{text:'New intro'}]}}]})};
  try{
    assert.equal((await geminiIntro(req('unknown'),env)).status,403);assert.equal((await geminiIntro(req('patrick',{action:'connect',key}),env)).status,403);
    let data=await(await geminiIntro(req('mads'),env)).json();assert.equal(data.configured,false);
    assert.equal((await geminiIntro(req('mads',{action:'connect',key}),env)).status,200);
    const stored=db.prepare("SELECT value FROM studio_meta WHERE id='gemini-intro-credential:v1'").get().value;assert.ok(!stored.includes(key));assert.equal(await storedGeminiKey(env),key);
    const status=await(await geminiIntro(req('patrick'),env)).json();assert.equal(status.configured,true);assert.equal(status.canConfigure,false);assert.ok(!JSON.stringify(status).includes(key));
    const body={action:'rewrite',intro:'Original intro',instruction:'Shorter',title:'Video',channel:'MadsTwiiz'};
    const bad=req('mads',body);bad.headers.set('Origin','https://evil.test');assert.equal((await geminiIntro(bad,env)).status,403);
    data=await(await geminiIntro(req('mads',body),env)).json();assert.equal(data.intro,'New intro');assert.ok(!JSON.stringify(data).includes(key));
    const before=calls;assert.equal((await geminiIntro(req('mads',body),env)).status,429);assert.equal(calls,before);
    db.prepare("DELETE FROM studio_meta WHERE id LIKE 'gemini-intro-rate:%'").run();finishReason='MAX_TOKENS';data=await(await geminiIntro(req('mads',body),env)).json();assert.equal(data.intro,undefined);assert.match(data.error,/beva/);
    assert.equal((await geminiIntro(req('mads',{action:'disconnect'}),env)).status,200);assert.equal(await storedGeminiKey(env),null);assert.equal((await geminiIntro(req('mads',body),env)).status,503);
  }finally{global.fetch=original;db.close()}
});
