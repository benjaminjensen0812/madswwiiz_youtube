import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';import {cleanVideo} from '../server/workspace.mjs';
const source=readFileSync(new URL('../client/ideas.js',import.meta.url),'utf8'),app=readFileSync(new URL('../client/app.js',import.meta.url),'utf8');
const video=()=>({id:'idea',title:'Keep this title',intro:'Intro',concept:'Concept',channel:'MadsTwiiz',inIdeas:true,inVideoBank:false,publishDate:'',dates:['2026-11-03','2026-11-03','2026-11-03'],plannedDates:[null,null,null],done:[true,false,false]});
test('ideas move without copying or switching page, and preserve all text and completion',()=>{
  let saves=0;const c=vm.createContext({videos:[video()],view:'ideas',save(){saves++},briefReleaseWindow:()=>({dates:['2026-11-03','2026-11-17']})});
  vm.runInContext(source.slice(0,source.indexOf('(()=>{')),c);
  for(const target of ['bank','unplaced','2026-11-17']){
    const v=c.videos[0];if(!v.inIdeas){v.publishDate='';assert.equal(c.moveIdeaVideo(v.id,'ideas'),true)}
    assert.equal(c.moveIdeaVideo(v.id,target),true);assert.equal(c.videos.length,1);assert.equal(c.view,'ideas');assert.equal(v.inIdeas,undefined);assert.equal(v.inVideoBank,target==='bank');assert.equal(v.publishDate,target.startsWith('2026')?target:'');assert.equal(v.title,'Keep this title');assert.equal(v.intro,'Intro');assert.equal(v.concept,'Concept');assert.deepEqual(v.done,[true,false,false]);
    c.videos[0]=cleanVideo(v);assert.ok(c.videos[0]);
  }
  assert.equal(c.moveIdeaVideo('idea','ideas'),false);c.videos[0].publishDate='';c.view='week';assert.equal(c.moveIdeaVideo('idea','ideas'),true);assert.equal(c.view,'week');
  assert.equal(c.moveIdeaVideo('idea','2099-01-01'),false);assert.ok(saves>0);assert.equal(cleanVideo(c.videos[0]).inIdeas,true);
});
test('server validates idea state and client sync preserves the flag',()=>{
  for(const bad of [{inIdeas:'yes'},{inVideoBank:true},{publishDate:'2026-11-03'},{plannedDates:['2026-11-03',null,null]}])assert.equal(cleanVideo({...video(),...bad}),null);
  const c=vm.createContext({});vm.runInContext(app.slice(app.indexOf('function normalizedVideo('),app.indexOf('function signature(')),c);assert.equal(c.normalizedVideo(video()).inIdeas,true);assert.equal(c.normalizedVideo({...video(),inIdeas:false}).inIdeas,undefined);
});
test('idea deletion creates a synchronized tombstone and stays on the idea page',()=>{
  const page={},v=video(),c=vm.createContext({page,videos:[v],deletedVideos:[],confirmDeleteId:v.id,Date,save(){},render(){},toast(){},view:'ideas'});
  vm.runInContext(source.slice(source.indexOf('page.onclick='),source.indexOf("$('#ideaSendForm').onsubmit=")),c);
  page.onclick({target:{closest:s=>s==='[data-confirm-delete-idea]'?{dataset:{confirmDeleteIdea:v.id}}:null}});
  assert.equal(c.videos.length,0);assert.equal(c.deletedVideos.length,1);assert.ok(cleanVideo(c.deletedVideos[0]).deletedAt);assert.equal(c.view,'ideas');
});
test('ideas are excluded from weekly cards, the video list, and task dates',()=>{
  const board={},ideas=video(),normal={...video(),id:'normal',title:'Normal video',inIdeas:false};
  const c=vm.createContext({day:'2026-11-03',today:'2026-11-03',bankExpanded:false,videos:[ideas,normal],weekDates:()=>['2026-11-03'],$:()=>board,escape:s=>s,briefCard:v=>v.title,renderBankChannels:()=>''});
  vm.runInContext(app.slice(app.indexOf('function renderWeekBoard('),app.indexOf('function moveBoardVideo(')),c);c.renderWeekBoard();assert.match(board.innerHTML,/Normal video/);assert.doesNotMatch(board.innerHTML,/Keep this title/);
  vm.runInContext(app.slice(app.indexOf('function plannedDate('),app.indexOf('function weekDates(')),c);assert.equal(c.plannedDate({...ideas,plannedDates:['2026-11-03',null,null]},0),null);
});
