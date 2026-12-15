import {workspaceIdentity} from './workspace.mjs';

const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export function cleanTodo(value){
  if(!value||typeof value.id!=='string'||!/^[-\w]{1,100}$/.test(value.id))return null;
  if(typeof value.title!=='string'||!value.title.trim()||value.title.length>300)return null;
  if(typeof value.done!=='boolean'||!['normal','high'].includes(value.priority))return null;
  if(typeof value.dueDate!=='string')return null;
  if(value.dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(value.dueDate)||!Number.isFinite(Date.parse(value.dueDate+'T12:00:00Z'))||new Date(value.dueDate+'T12:00:00Z').toISOString().slice(0,10)!==value.dueDate))return null;
  return {id:value.id,title:value.title.trim(),done:value.done,priority:value.priority,dueDate:value.dueDate};
}

export async function todos(request,env){
  const user=workspaceIdentity(request,env);
  if(!user||!['mads','admin'].includes(user.role))return reply({error:'Ingen adgang.'},403);
  if(!env.DB)return reply({error:'Lagring er ikke tilgængelig.'},503);
  if(request.method==='GET'){
    const rows=await env.DB.prepare("SELECT value FROM studio_meta WHERE id LIKE 'todo:%'").all();
    return reply({tasks:rows.results.map(row=>JSON.parse(row.value)).filter(task=>!task.deleted)});
  }
  if(request.method!=='POST')return reply({error:'Ugyldig metode.'},405);
  if(request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'Ugyldig oprindelse.'},403);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return reply({error:'Forventede JSON.'},415);
  let body;
  try{
    const raw=await request.text();
    if(raw.length>5000)return reply({error:'For mange data.'},413);
    body=JSON.parse(raw);
  }catch{return reply({error:'Ugyldige data.'},400)}
  const task=cleanTodo(body.task);
  if(!task||!Number.isSafeInteger(body.baseVersion)||body.baseVersion<0||!['save','delete','restore'].includes(body.action))return reply({error:'Kontrollér opgaven og datoen.'},400);
  const key='todo:'+task.id;
  const previous=await env.DB.prepare('SELECT value FROM studio_meta WHERE id=?').bind(key).first();
  const existing=previous?JSON.parse(previous.value):null;
  const deleted=body.action==='delete';
  // An identical retry after a lost response acknowledges the saved operation.
  if(existing&&existing.version===body.baseVersion+1&&existing.deleted===deleted&&Object.keys(task).every(field=>task[field]===existing[field]))return reply({task:existing});
  if((existing?.version||0)!==body.baseVersion||existing?.deleted&&body.action!=='restore')return reply({error:'Opgaven er ændret på en anden enhed. Hent listen igen og prøv på ny.'},409);
  if(!existing&&body.action!=='save')return reply({error:'Opgaven findes ikke.'},404);
  const now=new Date().toISOString();
  const next={...task,version:body.baseVersion+1,deleted,createdAt:existing?.createdAt||now,completedAt:task.done?(existing?.done?existing.completedAt:now):null};
  const value=JSON.stringify(next);
  const result=body.baseVersion===0
    ?await env.DB.prepare('INSERT INTO studio_meta(id,value) VALUES (?,?) ON CONFLICT(id) DO NOTHING').bind(key,value).run()
    :await env.DB.prepare("UPDATE studio_meta SET value=? WHERE id=? AND json_extract(value,'$.version')=?").bind(value,key,body.baseVersion).run();
  if(!result.meta.changes)return reply({error:'Opgaven er ændret på en anden enhed. Hent listen igen og prøv på ny.'},409);
  return reply({task:next});
}
