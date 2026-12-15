import {workspaceIdentity} from './workspace.mjs';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const encoder=new TextEncoder(),credentialId='gemini-intro-credential:v1';
async function encryptionKey(env){
  const root=env.GEMINI_KEY_ENCRYPTION_KEY||env.YOUTUBE_TOKEN_ENCRYPTION_KEY;if(!root)throw Error('Sikker nøglelagring er ikke konfigureret.');
  const material=await crypto.subtle.importKey('raw',Uint8Array.from(atob(root),c=>c.charCodeAt(0)),'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:encoder.encode('creator-studio-gemini'),info:encoder.encode('intro-credential-v1')},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function storedGeminiKey(env){
  if(env.GEMINI_API_KEY)return env.GEMINI_API_KEY;
  const row=await env.DB.prepare('SELECT value FROM studio_meta WHERE id=?').bind(credentialId).first();if(!row)return null;
  const {iv,data}=JSON.parse(row.value);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(atob(iv),c=>c.charCodeAt(0))},await encryptionKey(env),Uint8Array.from(atob(data),c=>c.charCodeAt(0))));
}
async function geminiFetch(url,key,body){
  let r;try{r=await fetch(url,{method:body?'POST':'GET',headers:{'x-goog-api-key':key,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(45000)})}catch{throw Object.assign(Error('Gemini svarer ikke lige nu. Din intro er bevaret. Prøv igen.'),{status:502})}
  let data;try{data=await r.json()}catch{throw Object.assign(Error('Gemini returnerede et ugyldigt svar. Din intro er bevaret.'),{status:502})}
  if(r.ok)return data;
  let message;
  const reasons=Array.isArray(data.error?.details)?data.error.details.map(detail=>detail.reason):[];
  if(r.status===429)message='Gemini har nået sin grænse. Kontrollér kvoten i Google AI Studio.';
  else if(r.status===401||r.status===403||reasons.includes('API_KEY_INVALID'))message='Gemini afviste API-adgangen. Kontrollér nøglen og projektets tilladelser i Google AI Studio.';
  else if(data.error?.status==='FAILED_PRECONDITION')message='Google afviste projektets adgang til modellen. Kontrollér projektets fakturering og adgang i Google AI Studio.';
  else if(r.status===404)message='Den valgte Gemini-model er ikke tilgængelig.';
  else if(r.status>=500)message='Gemini har en midlertidig serverfejl. Prøv igen om lidt.';
  else message='Gemini afviste omskrivningen.';
  throw Object.assign(Error(message+' (Google HTTP '+r.status+'). Din intro er bevaret.'),{status:r.status===429?429:502});
}
export function introRequest(body){
  if(!body||typeof body.instruction!=='string'||!body.instruction.trim()||body.instruction.length>4000||typeof body.intro!=='string'||body.intro.length>20000||typeof body.title!=='string'||body.title.length>100||typeof body.channel!=='string'||body.channel.length>100)return null;
  return {systemInstruction:{parts:[{text:'Du er en dansk manuskriptredaktør for YouTube-videoer. Omskriv kun introen efter brugerens ønske. Brug den nuværende intro, titel og kanal som kontekst. Bevar sproget, navne og fakta medmindre brugeren ønsker en ændring. Hvis introen er tom, skriv en ny intro. Returnér udelukkende den færdige introtekst, uden forklaring, overskrift eller markdown-kodeblok. Skriv aldrig mere end 20000 tegn.'}]},contents:[{role:'user',parts:[{text:JSON.stringify({ønske:body.instruction.trim(),nuværendeIntro:body.intro,videotitel:body.title,kanal:body.channel})}]}],generationConfig:{maxOutputTokens:8192}};
}
export async function geminiIntro(request,env){
  const user=workspaceIdentity(request,env);if(!user)return reply({error:'Ingen adgang.'},403);if(!env.DB)return reply({error:'Lagring er ikke tilgængelig.'},503);
  const canConfigure=['mads','admin'].includes(user.role),model=env.GEMINI_MODEL||'gemini-3.1-flash-lite';
  if(!/^[a-zA-Z0-9._-]+$/.test(model))return reply({error:'Gemini-modellen er ikke konfigureret korrekt.'},503);
  try{
    if(request.method==='GET')return reply({configured:Boolean(await storedGeminiKey(env)),canConfigure,canDisconnect:canConfigure&&!env.GEMINI_API_KEY});
    if(request.method!=='POST')return reply({error:'Ugyldig metode.'},405);
    if(request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'Ugyldig oprindelse.'},403);
    if(!request.headers.get('Content-Type')?.startsWith('application/json'))return reply({error:'Forventede JSON.'},415);
    const reader=request.body?.getReader();if(!reader)return reply({error:'Manglende data.'},400);let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>120000){await reader.cancel();return reply({error:'For mange data.'},413)}parts.push(value)}const raw=new Uint8Array(size);let offset=0;for(const p of parts){raw.set(p,offset);offset+=p.length}let body;try{body=JSON.parse(new TextDecoder().decode(raw))}catch{return reply({error:'Ugyldige data.'},400)}
    if(!body||typeof body!=='object')return reply({error:'Ugyldige data.'},400);
    if(body.action==='connect'){
      if(!canConfigure)return reply({error:'Kun Mads og ejeren kan tilslutte Gemini.'},403);
      if(env.GEMINI_API_KEY)return reply({error:'Gemini er allerede tilsluttet i serverindstillingerne.'},400);
      if(typeof body.key!=='string'||body.key.trim().length<20||body.key.length>512||/[\r\n]/.test(body.key))return reply({error:'Indsæt en gyldig Gemini API-nøgle.'},400);
      const key=body.key.trim(),aes=await encryptionKey(env);await geminiFetch('https://generativelanguage.googleapis.com/v1beta/models/'+model,key);
      const iv=crypto.getRandomValues(new Uint8Array(12)),data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,encoder.encode(key))),encode=b=>btoa(String.fromCharCode(...b));
      await env.DB.prepare('INSERT INTO studio_meta(id,value) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').bind(credentialId,JSON.stringify({iv:encode(iv),data:encode(data)})).run();return reply({configured:true,canConfigure,canDisconnect:true});
    }
    if(body.action==='disconnect'){
      if(!canConfigure)return reply({error:'Ingen adgang.'},403);if(env.GEMINI_API_KEY)return reply({error:'Nøglen administreres i serverindstillingerne.'},400);
      await env.DB.prepare('DELETE FROM studio_meta WHERE id=?').bind(credentialId).run();return reply({configured:false,canConfigure,canDisconnect:true});
    }
    if(body.action!=='rewrite')return reply({error:'Ugyldig handling.'},400);const payload=introRequest(body);if(!payload)return reply({error:'Beskriv ændringen med højst 4000 tegn. Introen må højst være 20000 tegn.'},400);
    const key=await storedGeminiKey(env);if(!key)return reply({error:'Tilslut Gemini først.',setupRequired:true},503);
    const rate=await env.DB.prepare('INSERT INTO studio_meta(id,value) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value WHERE CAST(studio_meta.value AS INTEGER)<?').bind('gemini-intro-rate:'+user.id,String(Date.now()),Date.now()-10000).run();if(!rate.meta.changes)return reply({error:'Vent et øjeblik, før du sender igen.'},429);
    const data=await geminiFetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',key,payload),candidate=data.candidates?.[0],text=candidate?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('').trim();
    if(!text||text.length>20000||candidate.finishReason&&candidate.finishReason!=='STOP')return reply({error:'Gemini kunne ikke færdiggøre introen. Prøv en kortere eller mere præcis besked. Din intro er bevaret.'},502);
    return reply({intro:text});
  }catch(e){return reply({error:e.status?e.message:'Gemini-forbindelsen kunne ikke bruges. Din intro er bevaret.'},e.status||503)}
}
