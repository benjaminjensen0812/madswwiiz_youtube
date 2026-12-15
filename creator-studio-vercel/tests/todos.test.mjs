import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {todos,cleanTodo} from '../server/todos.mjs';

function setup(){
  const db=new DatabaseSync(':memory:');
  db.exec('CREATE TABLE studio_meta(id TEXT PRIMARY KEY,value TEXT NOT NULL)');
  const DB={prepare(sql){
    let args=[];
    return {
      bind(...values){args=values;return this},
      async first(){return db.prepare(sql).get(...args)},
      async all(){return {results:db.prepare(sql).all(...args)}},
      async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}
    };
  }};
  return {DB,ADMIN_EMAIL:'admin@test.dk',MADS_EMAIL:'mads@test.dk',PATRICK_EMAIL:'patrick@test.dk'};
}
const task={id:'task-123',title:'Ring til revisor',done:false,priority:'normal',dueDate:''};
function req(body,role='mads',origin='https://app.test'){
  return new Request('https://app.test/api/todos',{
    method:body?'POST':'GET',
    headers:{'oai-authenticated-user-id':role,'oai-authenticated-user-email':role+'@test.dk',Origin:origin,'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
}
test('tasks persist, reject stale changes and acknowledge identical retries',async()=>{
  const env=setup(),create={task,action:'save',baseVersion:0};
  assert.equal((await todos(req(create),env)).status,200);
  assert.equal((await todos(req(create),env)).status,200);
  assert.equal((await(await todos(req(),env)).json()).tasks.length,1);
  const complete={task:{...task,done:true},action:'save',baseVersion:1};
  assert.equal((await todos(req(complete),env)).status,200);
  assert.equal((await todos(req({...complete,task:{...task,title:'Stale'}}),env)).status,409);
  const saved=(await(await todos(req(),env)).json()).tasks[0];
  assert.equal(saved.done,true);
  assert.ok(saved.completedAt);
  assert.equal((await todos(req({task:saved,action:'delete',baseVersion:2}),env)).status,200);
  assert.equal((await(await todos(req(),env)).json()).tasks.length,0);
  assert.equal((await todos(req({task:saved,action:'save',baseVersion:3}),env)).status,409);
  assert.equal((await todos(req({task:saved,action:'restore',baseVersion:3}),env)).status,200);
  assert.equal((await(await todos(req(),env)).json()).tasks.length,1);
});
test('task API checks access, origin and valid dates',async()=>{
  const env=setup(),body={task,action:'save',baseVersion:0};
  assert.equal((await todos(req(undefined,'patrick'),env)).status,403);
  assert.equal((await todos(req(body,'mads','https://other.test'),env)).status,403);
  assert.equal(cleanTodo({...task,dueDate:'2026-02-30'}),null);
  assert.equal(cleanTodo({...task,title:' '}),null);
  assert.equal(cleanTodo({...task,id:'<script>'}),null);
  assert.equal(cleanTodo({...task,dueDate:'2026-11-20'}).dueDate,'2026-11-20');
});
