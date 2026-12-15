import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../client/app.js',import.meta.url),'utf8');
const localDay=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
test('new video allows no release date or a date up to fourteen days ahead',()=>{
  const nodes=Object.fromEntries(['#briefChannel','#saveBrief','#closeBrief','#briefForm','#briefDate','#briefError','#briefVideoTitle','#briefIntro','#briefConcept','#briefModal'].map(id=>[id,{value:'',close(){},focus(){}}]));nodes['#briefChannel'].value='Main';
  const c=vm.createContext({$:id=>nodes[id],channels:['Main'],videos:[],briefEditing:null,briefRichText:null,structuredClone,briefBank:false,day:'2026-11-02',localDay,Date,crypto:{randomUUID:()=>String(Math.random())},VideoBrief:{fields:()=>({title:'Example',intro:'',concept:''})},save(){},render(){},toast(){},shortDate:s=>s});
  vm.runInContext(source.slice(source.indexOf('function briefReleaseWindow('),source.indexOf('function configureReleaseDate(')),c);
  const range=c.briefReleaseWindow('2026-12-25');assert.equal(range.min,'2026-12-25');assert.equal(range.max,'2027-01-08');assert.equal(range.dates.length,15);
  const start=source.indexOf("$('#briefChannel').onchange=");vm.runInContext(source.slice(start,source.indexOf('\n',start)),c);
  const submit=()=>nodes['#briefForm'].onsubmit({preventDefault(){}});
  submit();assert.equal(c.videos[0].publishDate,'');assert.equal(c.videos[0].inVideoBank,false);
  nodes['#briefDate'].value=c.briefReleaseWindow().max;submit();assert.equal(c.videos[0].publishDate,nodes['#briefDate'].value);
  nodes['#briefDate'].value='2099-01-01';submit();assert.equal(c.videos.length,2);assert.match(nodes['#briefError'].textContent,/14 dage/);
  c.briefRichText={intro:{text:'',html:'<p><b></b></p>'}};nodes['#briefDate'].value='';submit();assert.equal(c.videos[0].richText.intro.html,'<p><b></b></p>');
});
