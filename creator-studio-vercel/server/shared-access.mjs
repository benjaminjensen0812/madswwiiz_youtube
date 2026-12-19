import {createHmac,timingSafeEqual} from 'node:crypto';
const age=60*60*24*365;
const equal=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
const signature=(value,env)=>createHmac('sha256',env.SITE_SESSION_SECRET).update(value).digest('base64url');
export function sharedIdentity(req,env){
 if(!env.SITE_PASSWORD||!env.SITE_SESSION_SECRET)return false;
 const token=req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith('studio_access='))?.slice(14)||'';
 const [expires,mac]=token.split('.');
 return /^\d+$/.test(expires||'')&&Number(expires)>Date.now()&&equal(mac||'',signature(expires,env));
}
export async function sharedLogin(req,env,logout=false){
 const origin=new URL(req.url).origin;
 if(req.method!=='POST'||req.headers.get('origin')!==origin)return Response.json({error:'Ugyldig anmodning.'},{status:403});
 const cookie=value=>`studio_access=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${value?age:0}${new URL(req.url).protocol==='https:'?'; Secure':''}`;
 if(logout)return Response.json({ok:true},{headers:{'Set-Cookie':cookie('')}});
 if(!env.SITE_PASSWORD||!env.SITE_SESSION_SECRET)return Response.json({error:'Adgangskoden er ikke konfigureret.'},{status:503});
 const text=await req.text();if(text.length>2000)return Response.json({error:'Ugyldig adgangskode.'},{status:400});
 let password;try{password=JSON.parse(text).password}catch{}
 if(typeof password!=='string'||!equal(password,env.SITE_PASSWORD))return Response.json({error:'Forkert adgangskode.'},{status:401});
 const expires=String(Date.now()+age*1000);
 return Response.json({ok:true},{headers:{'Set-Cookie':cookie(expires+'.'+signature(expires,env))}});
}
