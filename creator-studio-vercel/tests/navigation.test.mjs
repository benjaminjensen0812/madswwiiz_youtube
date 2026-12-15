import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../client/app.js',import.meta.url),'utf8');
test('Patrick can open week, all videos, templates, ideas and inspiration while Mads excludes Inspiration and Analytics',()=>{
  let manager=true,rendered;
  const buttons=['today','week','timer','calendar','videos','templates','ideas','reactions','analytics'].map(view=>({dataset:{view},hidden:false}));
  const c=vm.createContext({isManager:()=>manager,activeProfile:'patrick',view:'week',render:()=>{rendered=c.view},document:{body:{classList:{toggle:(key,on)=>assert.equal(on,!manager)}},querySelectorAll:s=>s==='[data-view]'?buttons:[]},$:()=>({})});
  vm.runInContext(source.slice(source.indexOf('const fullRender=render;'),source.indexOf('function chooseProfile(')),c);
  for(const view of buttons.map(b=>b.dataset.view)){c.view=view;c.render();assert.equal(rendered,['week','videos','templates','ideas','reactions'].includes(view)?view:'week')}
  assert.deepEqual(buttons.filter(b=>!b.hidden).map(b=>b.dataset.view),['week','videos','templates','ideas','reactions']);
  manager=false;c.activeProfile='mads';c.view='calendar';c.render();assert.equal(rendered,'calendar');assert.deepEqual(buttons.filter(b=>b.hidden).map(b=>b.dataset.view),['reactions','analytics']);
  for(const name of ['analytics','reactions']){c.view=name;c.render();assert.equal(rendered,'week')}
});
