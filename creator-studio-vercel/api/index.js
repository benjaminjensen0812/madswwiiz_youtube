import {sharedIdentity,sharedLogin} from '../server/shared-access.mjs';
import {connect,database} from '../server/database.mjs';
import {workspace,workspaceIdentity} from '../server/workspace.mjs';
import {appearance} from '../server/appearance.mjs';
import {todos} from '../server/todos.mjs';
import {templates} from '../server/templates.mjs';
import {reactions} from '../server/reactions.mjs';
import {geminiIntro} from '../server/gemini-intro.mjs';
let db;
const routes=new Map(Object.entries({workspace,appearance,todos,templates,reactions,'gemini-intro':geminiIntro}));
const fail=(status,error)=>Response.json({error},{status});
export async function dispatch(req,env=process.env){
 const url=new URL(req.url);
 const endpoint=url.searchParams.get('endpoint')||url.pathname.split('/').pop();
 if(endpoint==='badge'||url.pathname.startsWith('/graphics-badge/')){
   const file=url.searchParams.get('badge')||url.pathname.split('/').pop();
   if(!/^[a-z0-9_-]+\.(png|webp|jpe?g)$/i.test(file)||req.method!=='GET')return fail(404,'Ukendt logo');
   const r=await fetch('https://r2.thesportsdb.com/images/media/team/badge/'+file,{redirect:'error',signal:AbortSignal.timeout(8000)});
   const type=r.headers.get('content-type')||'';
   if(!r.ok||!/^image\/(png|webp|jpeg)$/i.test(type))return fail(404,'Intet logo');
   return new Response(r.body,{headers:{'Content-Type':type,'Cache-Control':'public,max-age=86400'}});
 }
 if(!['GET','POST'].includes(req.method))return fail(405,'Ukendt metode');
 const headers=new Headers(req.headers);
 headers.delete('oai-authenticated-user-id');headers.delete('oai-authenticated-user-email');
 if(env.SITE_PASSWORD){
  if(endpoint==='config')return Response.json({mode:'shared'});
  if(endpoint==='login'||endpoint==='logout')return sharedLogin(req,env,endpoint==='logout');
  if(!sharedIdentity(req,env))return fail(401,'Indtast adgangskoden.');
  headers.set('oai-authenticated-user-id','shared-workspace');
  headers.set('oai-authenticated-user-email',env.ADMIN_EMAIL||'shared@studio.local');
  env={...env,ADMIN_EMAIL:env.ADMIN_EMAIL||'shared@studio.local'};
 }else{
 const base=env.SUPABASE_URL?.replace(/\/$/,'');
 const key=env.SUPABASE_PUBLISHABLE_KEY;
 if(!base||!key||!env.DATABASE_URL||!env.MADS_EMAIL||!env.PATRICK_EMAIL)return fail(503,'Supabase er endnu ikke konfigureret.');
 if(!key.startsWith('sb_publishable_'))return fail(503,'Brug en offentlig Supabase Publishable key.');
 if(endpoint==='config')return Response.json({url:base,key});
 const token=req.headers.get('authorization');
 if(!/^Bearer [^ ]+$/.test(token||''))return fail(401,'Log ind igen.');
 const auth=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:token},signal:AbortSignal.timeout(9000)});
 if(!auth.ok)return fail(auth.status>=500?503:401,'Kunne ikke bekræfte login.');
 const user=await auth.json();
 if(!user.id||!user.email||!user.email_confirmed_at){
   console.warn('studio_auth: email_not_confirmed');
   return fail(403,'Din e-mail skal bekræftes i Supabase, før du kan åbne Creator Studio.');
 }

 headers.delete('authorization');
 headers.set('oai-authenticated-user-id',user.id);
 headers.set('oai-authenticated-user-email',user.email);
 }
 const verified=new Request(req,{headers});
 const identity=workspaceIdentity(verified,env);
 if(!identity){
   console.warn('studio_auth: role_not_assigned');
   return fail(403,'Dit login blev godkendt, men Creator Studio kunne ikke tildele kontoen en rolle.');
 }
 if(endpoint==='session')return Response.json(identity);
 const handler=routes.get(endpoint);
 if(!handler)return fail(404,'Ukendt funktion');
 try{
   db??=database(connect(env.DATABASE_URL));
   return await handler(verified,{...env,DB:db});
 }catch(error){
   const code=error?.code;
   const groups=[
     [['28P01','28000','XX000'],'DB_LOGIN','Kontrollér forbindelsesstrengen fra Supabase Transaction pooler i DATABASE_URL.'],
     [['42P01','3F000'],'DB_TABLES','Kør supabase/setup.sql i SQL Editor i det projekt, DATABASE_URL peger på.'],
     [['42501'],'DB_PERMISSIONS','Databasebrugeren har ikke adgang til workspace-tabellerne.'],
     [['ENOTFOUND','EAI_AGAIN','ENETUNREACH','EHOSTUNREACH','ECONNREFUSED','ETIMEDOUT','CONNECT_TIMEOUT','CONNECTION_CLOSED'],'DB_CONNECTION','Kontrollér værten og port 6543 i Supabase Transaction pooler.'],
     [['ERR_INVALID_URL'],'DB_URL','DATABASE_URL skal være en komplet PostgreSQL-forbindelsesstreng.'],
   ];
   const [,reference,message]=groups.find(([codes])=>codes.includes(code))??[[],'DB_UNKNOWN','Workspace kunne ikke hentes fra databasen.'];
   console.warn('studio_database:',endpoint,reference);
   return fail(503,message+' ('+reference+')');
 }
}
export default {async fetch(req){
 try{
   const response=await dispatch(req);
   if(!response.headers.has('Cache-Control'))response.headers.set('Cache-Control','private, no-store');
   return response;
 }catch{return Response.json({error:'Serveren kunne ikke gennemføre handlingen. Kontrollér forbindelsen og databasen.'},{status:503,headers:{'Cache-Control':'no-store'}})}
}};
