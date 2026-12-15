import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../client/gemini-intro.js',import.meta.url),'utf8');
function harness(){
  const nodes=new Map(),created=[];const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',hidden:false,open:true,addEventListener(){},setAttribute(){},before(){},after(){},append(){},focus(){},dispatchEvent(){}});return nodes.get(id)};
  let finish;
  const c=vm.createContext({$:node,document:{querySelector:node,createElement:()=>{const element=node('created-'+created.length);created.push(element);return element}},workspaceRole:'mads',openBrief(){},fetch:async(url,options)=>options?.method==='POST'?new Promise(resolve=>finish=resolve):Response.json({configured:true,canConfigure:true,canDisconnect:true}),Response,AbortSignal,AbortController,Event,setTimeout:()=>0,clearTimeout(){}});vm.runInContext(source,c);
  return {c,node,toggle:()=>created.find(n=>n.id==='introAiToggle'),resolve:intro=>finish(Response.json({intro}))};
}
test('Gemini replaces intro and Undo restores exactly the prior text',async()=>{
  const h=harness();h.node('#briefIntro').value='Original';h.node('#introAiInstruction').value='Shorter';await h.toggle().onclick();
  const pending=h.node('#introAiRewrite').onclick();h.resolve('New intro');await pending;assert.equal(h.node('#briefIntro').value,'New intro');h.node('#introAiUndo').onclick();assert.equal(h.node('#briefIntro').value,'Original');
});
test('editing during a request or changing videos preserves the user draft',async()=>{
  const h=harness();await h.toggle().onclick();
  h.node('#briefIntro').value='Original';h.node('#introAiInstruction').value='Shorter';let pending=h.node('#introAiRewrite').onclick();h.node('#briefIntro').value='My new edit';h.resolve('Gemini suggestion');await pending;assert.equal(h.node('#briefIntro').value,'My new edit');assert.equal(h.node('#introAiResult').value,'Gemini suggestion');
  pending=h.node('#introAiRewrite').onclick();h.c.openBrief();h.node('#briefIntro').value='Different video';h.resolve('Old reply');await pending;assert.equal(h.node('#briefIntro').value,'Different video');
});
