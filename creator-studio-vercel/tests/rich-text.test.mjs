import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {cleanVideo} from '../server/workspace.mjs';
import {cleanTemplate} from '../server/templates.mjs';

const video=()=>({id:'formatted',title:'Video',intro:'Intro',concept:'Koncept',channel:'MadsTwiiz',dates:['2026-11-04','2026-11-04','2026-11-04'],done:[false,false,false],publishDate:'',plannedDates:[null,null,null]});

test('formatted text survives server validation and client synchronization',()=>{
  const original={...video(),richText:{intro:{text:'Intro',html:'<p><b>Intro</b></p>'},concept:{text:'Koncept',html:'<table><tbody><tr><td>Koncept</td></tr></tbody></table>'}}};
  const saved=cleanVideo(original);
  assert.deepEqual(saved.richText,original.richText);
  const source=readFileSync(new URL('../client/app.js',import.meta.url),'utf8');
  const context=vm.createContext({});
  vm.runInContext(source.slice(source.indexOf('function normalizedVideo('),source.indexOf('function signature(')),context);
  assert.equal(JSON.stringify(context.normalizedVideo(saved).richText),JSON.stringify(original.richText));
});

test('legacy plain text stays compatible and malformed formatting is rejected',()=>{
  assert.equal(cleanVideo(video()).richText,undefined);
  for(const richText of [[],{intro:{text:3,html:'<b>Intro</b>'}},{intro:{text:'Intro',html:3}},{concept:{text:'Koncept',html:'x'.repeat(100001)}}]){
    assert.equal(cleanVideo({...video(),richText}),null);
  }
});

test('templates preserve formatting while accepting older plain text templates',()=>{
  const template={...video(),richText:{intro:{text:'Intro',html:'<b>Intro</b>'}}};
  assert.deepEqual(cleanTemplate(template).richText,template.richText);
  assert.equal(cleanTemplate(video()).richText,undefined);
  assert.equal(cleanTemplate({...template,richText:{intro:{html:7,text:'Intro'}}}),null);
});

test('date-free archived imports survive sync and stay outside task planning',()=>{
  const archived=cleanVideo({...video(),archived:true,done:[true,true,true],plannedDates:['2026-11-04',null,null]});
  assert.equal(archived.archived,true);
  assert.equal(archived.publishDate,'');
  const source=readFileSync(new URL('../client/app.js',import.meta.url),'utf8');
  const context=vm.createContext({});
  vm.runInContext(source.slice(source.indexOf('function normalizedVideo('),source.indexOf('function signature(')),context);
  vm.runInContext(source.slice(source.indexOf('function plannedDate('),source.indexOf('function weekDates(')),context);
  assert.equal(context.normalizedVideo(archived).archived,true);
  assert.equal(context.plannedDate(archived,0),null);
});
