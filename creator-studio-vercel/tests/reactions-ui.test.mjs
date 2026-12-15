import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../client/reactions.js',import.meta.url),'utf8');
test('ordinary workspace refreshes preserve the current list and leaving hides the page',()=>{
  let draws=0,loads=0,manager=false;
  const nodes={},page={},nav={classList:{toggle(){}}};
  const c=vm.createContext({render(){},nav,page,view:'reactions',visible:false,isManager:()=>manager,$:id=>nodes[id]||=({style:{}}),document:{querySelectorAll:()=>[]},draw(){draws++},load(){loads++}});
  vm.runInContext(source.slice(source.indexOf('const before=render;'),source.lastIndexOf('render();')),c);
  c.render();c.render();assert.equal(draws,1);assert.equal(loads,1);assert.equal(page.hidden,false);
  c.view='week';c.render();assert.equal(page.hidden,true);
  c.view='reactions';manager=true;c.render();assert.equal(page.hidden,false);
});
