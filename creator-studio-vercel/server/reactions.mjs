import {workspaceIdentity} from './workspace.mjs';
import {cachedYoutube,publicYoutubeData} from './youtube-analytics.mjs';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const channelId=id=>/^UC[\w-]{22}$/.test(id||'');
export function channelLookup(input){
  if(typeof input!=='string'||input.length>250)throw Error('Indsæt et @kanalnavn eller et YouTube-kanallink.');
  let value=input.trim();
  if(channelId(value))return {id:value};
  if(/^https?:\/\//i.test(value)||/^(www\.)?youtube\.com\//i.test(value)){
    const url=new URL(/^https?:\/\//i.test(value)?value:'https://'+value);
    if(!['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)||url.username||url.password)throw Error('Brug et link til en YouTube-kanal.');
    const parts=url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if(parts[0]==='channel'&&channelId(parts[1]))return {id:parts[1]};
    if(parts[0]==='user'&&/^[\w.-]{1,100}$/.test(parts[1]||''))return {forUsername:parts[1]};
    if(!parts[0]?.startsWith('@'))throw Error('Brug kanalens @navn eller linket fra dens kanalside.');
    value=parts[0];
  }
  if(!/^@?[\p{L}\p{N}_.\-·]{1,100}$/u.test(value))throw Error('Brug kanalens @navn eller linket fra dens kanalside.');
  return {forHandle:value.startsWith('@')?value:'@'+value};
}
export function publicVideos(items,channel){return items.filter(v=>/^[\w-]{11}$/.test(v.id)&&v.status?.privacyStatus==='public'&&v.snippet?.channelId===channel.id&&Number.isFinite(Date.parse(v.snippet.publishedAt))).map(v=>({id:v.id,title:v.snippet.title,channelId:channel.id,channelTitle:channel.title,publishedAt:v.snippet.publishedAt})).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt))}
async function followed(env,prefix){const rows=await env.DB.prepare("SELECT value FROM studio_meta WHERE id LIKE ?").bind(prefix+"%").all();return rows.results.map(r=>JSON.parse(r.value)).sort((a,b)=>a.title.localeCompare(b.title,'da'))}
export async function reactions(request,env){
  const user=workspaceIdentity(request,env);if(!user)return reply({error:'Ingen adgang til Inspiration.'},403);
  if(!env.DB)return reply({error:'Fælles lagring er ikke tilgængelig.'},503);
  try{
    const url=new URL(request.url);
    const category=url.searchParams.get('category')??'reactions';
    if(category!=='reactions'&&category!=='sources')return reply({error:'Ukendt inspirationskategori.'},400);
    const prefix=category==='sources'?'inspiration-channel:':'reaction-channel:';
    if(request.method==='GET'){
      const channels=await followed(env,prefix);if(url.searchParams.get('feed')!=='1')return reply({channels});
      const feeds=await Promise.all(channels.slice(0,12).map(async channel=>{try{const entry=await cachedYoutube(env,'public-uploads:'+channel.id,600000,async()=>{
        const list=await publicYoutubeData(env,'playlistItems',{part:'contentDetails',playlistId:channel.uploads,maxResults:15});
        const ids=(list.items||[]).map(v=>v.contentDetails?.videoId).filter(id=>/^[\w-]{11}$/.test(id||''));if(!ids.length)return [];
        const data=await publicYoutubeData(env,'videos',{part:'snippet,status',id:ids.join(',')});return publicVideos(data.items||[],channel);
      });return {videos:entry.data,warning:entry.stale?channel.title+': viser senest hentede videoer.':null,updatedAt:entry.fetchedAt}}catch(e){return {videos:[],warning:channel.title+': '+e.message}}}));
      return reply({channels,videos:feeds.flatMap(f=>f.videos).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)),warnings:feeds.map(f=>f.warning).filter(Boolean),updatedAt:feeds.map(f=>f.updatedAt).filter(Boolean).sort()[0]||null});
    }
    if(request.method!=='POST')return reply({error:'Ugyldig metode.'},405);
    if(request.headers.get('Origin')!==url.origin)return reply({error:'Ugyldig oprindelse.'},403);
    if(!request.headers.get('Content-Type')?.startsWith('application/json'))return reply({error:'Forventede JSON.'},415);
    const text=await request.text();if(text.length>1000)return reply({error:'For mange data.'},413);let body;try{body=JSON.parse(text)}catch{return reply({error:'Ugyldige data.'},400)}
    if(body.action==='remove'){
      if(!channelId(body.id))return reply({error:'Ugyldig kanal.'},400);
      await env.DB.prepare('DELETE FROM studio_meta WHERE id=?').bind(prefix+body.id).run();return reply({channels:await followed(env,prefix)});
    }
    if(body.action!=='add')return reply({error:'Ugyldig handling.'},400);
    let lookup;try{lookup=channelLookup(body.channel)}catch(e){return reply({error:e.message},400)}
    const data=await publicYoutubeData(env,'channels',{part:'snippet,contentDetails',...lookup});const c=data.items?.[0];
    if(!c||!channelId(c.id)||!/^UU[\w-]{22}$/.test(c.contentDetails?.relatedPlaylists?.uploads||''))return reply({error:'Kanalen blev ikke fundet. Prøv dens @navn eller /channel/-link.'},404);
    const channel={id:c.id,title:c.snippet.title,uploads:c.contentDetails.relatedPlaylists.uploads};
    const result=await env.DB.prepare("INSERT INTO studio_meta(id,value) SELECT ?,? WHERE (SELECT COUNT(*) FROM studio_meta WHERE id LIKE ?)<12 ON CONFLICT(id) DO NOTHING").bind(prefix+channel.id,JSON.stringify(channel),prefix+"%").run();
    const channels=await followed(env,prefix);if(!result.meta.changes&&!channels.some(c=>c.id===channel.id))return reply({error:'Du kan følge op til 12 kanaler. Fjern en for at tilføje en ny.'},400);
    return reply({channels});
  }catch(e){return reply({error:e.message||'Videoerne kunne ikke hentes.'},e.status||502)}
}
