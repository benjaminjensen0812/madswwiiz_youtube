import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {reactions,channelLookup,publicVideos} from '../server/reactions.mjs';
const id='UC1234567890123456789012',playlist='UU1234567890123456789012';
test('channel input resolves handles and canonical URLs without fetching arbitrary addresses',()=>{
  assert.deepEqual(channelLookup('@Example'),{forHandle:'@Example'});assert.deepEqual(channelLookup('https://www.youtube.com/@Example/videos'),{forHandle:'@Example'});assert.deepEqual(channelLookup('https://youtube.com/channel/'+id),{id});assert.deepEqual(channelLookup('https://youtube.com/user/Example'),{forUsername:'Example'});
  for(const value of ['https://evil.test/@Example','https://youtube.com.evil.test/@Example','https://youtube.com/watch?v=abc','https://youtube.com@evil.test/@Example','<script>'])assert.throws(()=>channelLookup(value));
});
test('only public videos from the selected channel are shown, newest first',()=>{
  const video=(id,publishedAt,extra={})=>({id,snippet:{title:'Example',channelId:'channel',publishedAt},status:{privacyStatus:'public',embeddable:true},...extra});
  const list=publicVideos([video('aaaaaaaaaaa','2026-11-01'),video('bbbbbbbbbbb','2026-11-03'),video('ccccccccccc','2026-11-04',{status:{privacyStatus:'public',embeddable:false}}),video('ddddddddddd','2026-11-04',{status:{privacyStatus:'private',embeddable:true}})],{id:'channel',title:'Channel'});
  assert.deepEqual(list.map(v=>v.id),['ccccccccccc','bbbbbbbbbbb','aaaaaaaaaaa']);
});
test('followed channels persist, feeds cache, failures retain cached data, and Patrick has access',async()=>{
  const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE studio_meta(id TEXT PRIMARY KEY,value TEXT NOT NULL)');
  const DB={prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){return db.prepare(sql).get(...args)},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}};
  const env={DB,ADMIN_EMAIL:'admin@test.dk',MADS_EMAIL:'mads@test.dk',PATRICK_EMAIL:'patrick@test.dk',YOUTUBE_API_KEY:'public-test-key',YOUTUBE_CLIENT_ID:'reactions-test',YOUTUBE_CLIENT_SECRET:'test',YOUTUBE_REFRESH_TOKEN:'test'};
  const req=(role='mads',body=null,feed=false,category='reactions')=>new Request('https://app.test/api/reactions?category='+category+(feed?'&feed=1':''),{method:body?'POST':'GET',headers:{'oai-authenticated-user-id':role,'oai-authenticated-user-email':role+'@test.dk',Origin:'https://app.test','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const original=global.fetch;let calls=0,offline=false;
  global.fetch=async(url,options)=>{calls++;url=new URL(url);if(offline)throw Error('offline');if(url.hostname==='oauth2.googleapis.com')return Response.json({access_token:'test',expires_in:3600});assert.equal(options.headers['x-goog-api-key'],'public-test-key');assert.equal(url.hostname,'www.googleapis.com');
    if(url.pathname.endsWith('/channels'))return Response.json({items:[{id,snippet:{title:'Example'},contentDetails:{relatedPlaylists:{uploads:playlist}}}]});
    if(url.pathname.endsWith('/playlistItems'))return Response.json({items:[{contentDetails:{videoId:'aaaaaaaaaaa'}}]});
    if(url.pathname.endsWith('/videos'))return Response.json({items:[{id:'aaaaaaaaaaa',snippet:{title:'Video',channelId:id,publishedAt:'2026-11-03T10:00:00Z'},status:{privacyStatus:'public',embeddable:true}}]});throw Error('Unexpected request');
  };
  try{
    assert.equal((await reactions(req('patrick'),env)).status,200);assert.equal((await reactions(req('unknown'),env)).status,403);
    assert.equal((await reactions(req('mads',{action:'add',channel:'https://evil.test/'}),env)).status,400);assert.equal(calls,0);
    const add=req('patrick',{action:'add',channel:'@Example'});let data=await(await reactions(add,env)).json();assert.equal(data.channels[0].id,id);
    data=await(await reactions(req('admin'),env)).json();assert.equal(data.channels.length,1);
    data=await(await reactions(req('mads',null,true),env)).json();assert.equal(data.videos[0].id,'aaaaaaaaaaa');assert.deepEqual((await (await reactions(req('mads',null,true,'sources'),env)).json()).videos,[]);
    assert.equal((await reactions(req('mads',{action:'add',channel:'@Example'},false,'sources'),env)).status,200);
    assert.equal((await (await reactions(req('mads',null,true,'sources'),env)).json()).videos[0].id,'aaaaaaaaaaa');
    const before=calls;
    await reactions(req('mads',null,true),env);assert.equal(calls,before);
    db.prepare("UPDATE studio_meta SET value=json_set(value,'$.expiresAt',0) WHERE id LIKE 'youtube-cache:%'").run();offline=true;
    data=await(await reactions(req('mads',null,true),env)).json();assert.equal(data.videos.length,1);assert.match(data.warnings[0],/senest hentede/);
    const bad=req('mads',{action:'remove',id});bad.headers.set('Origin','https://evil.test');assert.equal((await reactions(bad,env)).status,403);
    data=await(await reactions(req('mads',{action:'remove',id}),env)).json();assert.deepEqual(data.channels,[]);
    assert.equal((await (await reactions(req('mads',null,false,'sources'),env)).json()).channels[0].id,id);
    data=await(await reactions(req('mads',null,true),env)).json();assert.deepEqual(data.videos,[]);
  }finally{global.fetch=original;db.close()}
});
