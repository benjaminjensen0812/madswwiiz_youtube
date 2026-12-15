import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../client/templates.js',import.meta.url),'utf8');
test('templates appear under their own channel heading without repeated branding on cards',()=>{
  const page={innerHTML:''};
  const c=vm.createContext({page,error:'',ready:true,pageQuery:'',pageChannelFilter:'',pickerQuery:'',channels:['Main','Second','Empty'],items:[{id:'1',title:'First video',channel:'Main'},{id:'2',title:'Second video',channel:'Second'}],escape:s=>s,channelMark:s=>`<span class="channelIdentity">${s}</span>`});
  vm.runInContext(source.slice(source.indexOf('function matchesTemplate('),source.indexOf('const prev=render;')),c);
  c.draw();
  const groups=page.innerHTML.match(/<section class="templateChannelGroup"[\s\S]*?<\/section>/g);
  assert.equal(groups.length,2);
  assert.match(groups[0],/First video/);assert.doesNotMatch(groups[0],/Second video/);
  assert.match(groups[1],/Second video/);assert.doesNotMatch(page.innerHTML,/aria-label="Empty"/);
  for(const card of page.innerHTML.match(/<article[\s\S]*?<\/article>/g))assert.doesNotMatch(card,/channelIdentity|channelLogo|templateChannel/);
  c.pageQuery='SECOND video';c.draw();assert.match(page.innerHTML,/Second video/);assert.doesNotMatch(page.innerHTML,/First video/);
  c.pageQuery='';c.pageChannelFilter='Main';c.draw();assert.match(page.innerHTML,/First video/);assert.doesNotMatch(page.innerHTML,/Second video/);c.pageChannelFilter='';
  c.pageQuery='does not exist';c.draw();assert.match(page.innerHTML,/Ingen skabeloner matcher/);assert.doesNotMatch(page.innerHTML,/class="templateChannelGroup"/);
});

test('choosing, rechoosing and clearing a template keeps the picker and dialog open',()=>{
  const dropdown={open:true},dialog={open:true},choices={},fields=Object.fromEntries(['#briefVideoTitle','#briefIntro','#briefConcept','#briefChannel','#saveBrief'].map(id=>[id,{value:'old',disabled:false}]));
  const picker={querySelector:()=>({focus(){}})};let applied;
  const c=vm.createContext({selectedTemplate:'',items:[{id:'a',title:'Example'}],$:id=>id==='#videoTemplate'?picker:id==='#templateDropdown'?dropdown:fields[id],options:id=>{c.selectedTemplate=id},applyTemplate:t=>{applied=t},updateChannelLogos(){}});
  const start=source.indexOf("$('#videoTemplate').onclick=");
  vm.runInContext(source.slice(start,source.indexOf("\n$('#templatePickerSearch').oninput=",start)),c);
  const click=id=>picker.onclick({target:{closest:()=>({dataset:{templateChoice:id}})}});
  click('a');assert.equal(applied.title,'Example');assert.equal(dropdown.open,true);assert.equal(dialog.open,true);
  click('a');assert.equal(dropdown.open,true);
  click('');assert.equal(dropdown.open,true);assert.equal(fields['#briefVideoTitle'].value,'');assert.equal(fields['#saveBrief'].disabled,true);
});

test('picker defaults to all channels and channel filters preserve selection',()=>{
  const nodes=Object.fromEntries(['#templateDropdownLabel','#videoTemplate','#templatePickerStatus','#templateChannelFilters'].map(id=>[id,{}]));
  const c=vm.createContext({selectedTemplate:'a',templateChannelFilter:'',pickerQuery:'',items:[{id:'a',title:'Main template',channel:'Main'},{id:'b',title:'Second template',channel:'Second'}],channels:['Main','Second','Empty'],ready:true,error:'',$:id=>nodes[id],escape:s=>s,channelMark:s=>s});
  vm.runInContext(source.slice(source.indexOf('function matchesTemplate('),source.indexOf('function draw(')),c);
  c.options();assert.doesNotMatch(nodes['#templateChannelFilters'].innerHTML,/data-template-channel="Empty"/);assert.match(nodes['#videoTemplate'].innerHTML,/Main template/);assert.match(nodes['#videoTemplate'].innerHTML,/Second template/);
  c.templateChannelFilter='Second';c.options();assert.doesNotMatch(nodes['#videoTemplate'].innerHTML,/Main template/);assert.match(nodes['#videoTemplate'].innerHTML,/Second template/);assert.match(nodes['#videoTemplate'].innerHTML,/Ingen skabelon/);assert.equal(c.selectedTemplate,'a');
  c.pickerQuery='SECOND TEMPLATE';c.options();assert.match(nodes['#videoTemplate'].innerHTML,/Second template/);
  c.pickerQuery='missing';c.options();assert.doesNotMatch(nodes['#videoTemplate'].innerHTML,/Second template/);assert.match(nodes['#templatePickerStatus'].textContent,/Ingen skabeloner matcher/);
});

test('template render tolerates removed widgets and hides the task heading immediately',()=>{
  const nodes=Object.fromEntries(['#title','#subtitle','.hero','.toolbar','#list','#weekOverview','#calendar','#focusTimer','#newVideo'].map(id=>[id,{style:{}}]));
  const heading={hidden:false};let drawn=false;
  const c=vm.createContext({render(){},page:{},searchBar:{},nav:{classList:{toggle(){}}},view:'templates',$:id=>nodes[id]||null,document:{querySelectorAll:()=>[heading]},draw(){drawn=true}});
  vm.runInContext(source.slice(source.indexOf('const prev=render;'),source.indexOf('async function request(')),c);c.render();assert.equal(heading.hidden,true);assert.equal(drawn,true);
});

test('template refresh shares requests and reuses fresh data',async()=>{
  let calls=0,finish,draws=0;
  const c=vm.createContext({workspaceReady:true,busy:false,modal:{open:false},refreshFlight:null,ready:false,lastFetched:0,items:[],error:'',view:'templates',Date,request:()=>{calls++;return new Promise(resolve=>finish=resolve)},options(){},draw(){draws++}});
  vm.runInContext(source.slice(source.indexOf('async function refresh('),source.indexOf('function open(t=')),c);
  const a=c.refresh(),b=c.refresh();assert.equal(calls,1);finish({templates:[{id:'a',title:'A'}]});await Promise.all([a,b]);await c.refresh();assert.equal(calls,1);assert.equal(draws,1);
  const forced=c.refresh(true);assert.equal(calls,2);finish({templates:[{id:'a',title:'A'}]});await forced;assert.equal(draws,1);
});
