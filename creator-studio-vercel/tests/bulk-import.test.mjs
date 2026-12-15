import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as fflate from 'fflate';

const context=vm.createContext({fflate,crypto,TextDecoder,setTimeout});
vm.runInContext(readFileSync(new URL('../client/video-brief.js',import.meta.url),'utf8'),context);
vm.runInContext(readFileSync(new URL('../client/bulk-import.js',import.meta.url),'utf8'),context);
const importer=context.StudioBulkImport;

test('document names supply titles and section headings split intro and concept',()=>{
  const parsed=importer.parseText('Drev/Mine videoer/Jeg tester fodbold.DOCX','En titel fra dokumentets forside\nIntro\nVelkommen!\n\nAndet afsnit.\nKoncept:\nVi tester fodbold.');
  assert.equal(parsed.title,'Jeg tester fodbold');
  assert.equal(parsed.intro,'Velkommen!\n\nAndet afsnit.');
  assert.equal(parsed.concept,'Vi tester fodbold.');
  assert.equal(parsed.warning,'');
  assert.equal(importer.parseText('C:\\Drev\\Video.docx','INTRO: Hej\nKONCEPT: Planen').title,'Video');
});

test('missing or repeated headings require review and oversized content is rejected',()=>{
  const missing=importer.parseText('Video.docx','Hele dokumentet uden overskrifter');
  assert.ok(missing.warning);
  assert.equal(missing.concept,'Hele dokumentet uden overskrifter');
  assert.match(importer.validate({...missing,channel:'MadsTwiiz'}),/Intro og Koncept/);
  const repeated=importer.parseText('Video.docx','Intro\nFørste\nIntro\nAnden\nKoncept\nPlan');
  assert.ok(repeated.warning);
  assert.equal(repeated.intro,'Første\nAnden');
  assert.ok(importer.parseText('Video.docx','x'.repeat(40501)).readError);
});

test('validation requires channel and valid fields, and duplicate keys normalize titles',()=>{
  const row={title:'Video',intro:'Intro',concept:'Koncept',channel:'MadsTwiiz'};
  assert.equal(importer.validate(row),'');
  assert.equal(importer.key({...row,title:' VIDEO '}),importer.key(row));
  assert.notEqual(importer.key({...row,channel:'Bare Mads'}),importer.key(row));
  assert.match(importer.validate({...row,channel:''}),/kanal/);
  assert.match(importer.validate({...row,title:'x'.repeat(101)}),/100/);
  assert.match(importer.validate({...row,intro:'x'.repeat(20001)}),/20.000/);
});

const file=(name,data)=>({name,size:data.byteLength,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)});
test('ZIP import ignores other files and marks broken DOCX files without creating videos',async()=>{
  const archive=fflate.zipSync({'Mappe/Video.docx':new Uint8Array([1,2,3]),'Mappe/billede.png':new Uint8Array([1])});
  const result=await importer.readFiles([file('Drev.zip',archive)]);
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].title,'Video');
  assert.equal(result.rows[0].selected,false);
  assert.ok(result.rows[0].readError);
  assert.equal(result.ignored,1);
});

test('ZIP batches enforce document limits and cancelled reads return no rows',async()=>{
  const archive=fflate.zipSync(Object.fromEntries(Array.from({length:201},(_,i)=>['Video '+i+'.docx',new Uint8Array([1])])));
  await assert.rejects(importer.readFiles([file('Drev.zip',archive)]),/200/);
  const result=await importer.readFiles([file('Drev.zip',archive)],()=>{},()=>true);
  assert.equal(result.rows.length,0);
});
