(async()=>{
 const login=location.pathname==='/login.html',status=document.querySelector('[role=status]');
 const nativeFetch=window.fetch.bind(window);
 const redirect=()=>location.replace('/login.html');
 try{
  const config=await (await nativeFetch('/api/config')).json();
  if(!config.url||!config.key)throw Error(config.error||'Supabase mangler.');
  const auth=window.supabase.createClient(config.url,config.key,{auth:{detectSessionInUrl:false}}).auth;
  async function authorized(input,init){
   const req=new Request(input,init);
   const url=new URL(req.url);
   if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return nativeFetch(req);
   const {data:{session}}=await auth.getSession();
   if(session)req.headers.set('Authorization','Bearer '+session.access_token);
   const response=await nativeFetch(req);
   if(response.status===401&&!login)redirect();
   return response;
  }
  if(login){
   const form=document.querySelector('form'),button=form.querySelector('button');
   button.disabled=false;
   form.onsubmit=async e=>{
    e.preventDefault();button.disabled=true;status.textContent='';
    try{
     const {error}=await auth.signInWithPassword({email:form.elements[0].value.trim(),password:form.elements[1].value});
     if(error){status.textContent='Kontrollér e-mail og adgangskode.';return}
     const res=await authorized('/api/session');
     if(!res.ok){
      const detail=await res.json().catch(()=>null);
      status.textContent=detail?.error||'Creator Studio kunne ikke kontrollere din adgang ('+res.status+').';
      await auth.signOut({scope:'local'}).catch(()=>{});
      return;
     }
     location.replace('/');
    }catch{status.textContent='Forbindelsen mislykkedes. Prøv igen.'}finally{button.disabled=false}
   };
   return;
  }
  const session=await authorized('/api/session');
  if(!session.ok)return redirect();
  const identity=await session.json();
  window.fetch=authorized;
  window.studioLogout=async()=>{await auth.signOut({scope:'local'});redirect()};
  auth.onAuthStateChange((event,current)=>{
   if(event==='SIGNED_OUT'||(current&&current.user.id!==identity.id))redirect();
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  const scripts=await (await nativeFetch('/start.json')).json();
  for(const item of scripts)await new Promise((resolve,reject)=>{
    const el=Object.assign(document.createElement('script'),item,{onload:resolve,onerror:reject});
    document.body.append(el);
  });
  if(identity.role==='admin'){
   const button=document.createElement('button');
   button.className='quiet';button.textContent='Log ud';button.onclick=window.studioLogout;
   document.querySelector('main>header').append(button);
  }
  document.body.hidden=false;
 }catch(error){
  if(login)status.textContent=error.message;
  else redirect();
 }
})();
