(()=>{
const nav=document.createElement('button');nav.dataset.view='reactions';nav.innerHTML='▷ <span>Inspiration</span>';document.querySelector('nav').append(nav);
const page=document.createElement('section');page.id='reactionsPage';page.hidden=true;page.innerHTML=`<div class="inspirationCategories" role="group" aria-label="Inspirationskategori"><button type="button" data-inspiration-category="sources" aria-pressed="true">Inspirationskilder</button><button type="button" data-inspiration-category="reactions" aria-pressed="false">Reaktionsvideoer</button></div><h2 id="inspirationCategoryTitle">Inspirationskilder</h2><form id="reactionAdd"><label for="reactionChannel">Tilføj en YouTube-kanal</label><div><input id="reactionChannel" required maxlength="250" placeholder="@kanalnavn eller youtube.com/@kanalnavn" autocomplete="off"><button type="submit" class="primary">＋ Følg kanal</button></div><small>Op til 12 kanaler · gemmes i dit workspace</small></form><p id="reactionError" role="alert"></p><div class="reactionToolbar"><div id="reactionFilters" role="group" aria-label="Vælg kanaler"></div><button type="button" class="quiet" id="reactionRefresh">↻ Opdatér</button></div><div id="reactionFollowing"></div><p id="reactionStatus" role="status"></p><div class="reactionGrid" id="reactionVideos"></div><p class="reactionFootnote">De seneste uploads fra dine valgte kanaler, nyeste først. Nogle videoer kan være begrænset af YouTube eller ejeren.</p>`;document.querySelector('main').append(page);
let category='sources',categoryRevision=0;
let channels=[],videos=[],warnings=[],selected=new Set(),ready=false,flight=null,lastLoaded=0,busy=false,visible=false,limit=12;
const date=s=>new Date(s).toLocaleDateString('da-DK',{day:'numeric',month:'short',year:'numeric'});
function draw(){
  $('#reactionFilters').innerHTML=`<button type="button" data-reaction-filter="all" aria-pressed="${!selected.size}">Alle kanaler</button>`+channels.map(c=>`<button type="button" data-reaction-filter="${c.id}" aria-pressed="${selected.has(c.id)}">${escape(c.title)}</button>`).join('');
  $('#reactionFollowing').innerHTML=channels.length?`<details><summary>Administrér kanaler (${channels.length}/12)</summary>${channels.map(c=>`<div><a href="https://www.youtube.com/channel/${c.id}" target="_blank" rel="noopener noreferrer">${escape(c.title)} ↗</a><button type="button" class="quiet" data-reaction-remove="${c.id}" aria-label="Fjern ${escape(c.title)}" ${busy?'disabled':''}>Fjern kanal</button></div>`).join('')}</details>`:'';
  const shown=videos.filter(v=>!selected.size||selected.has(v.channelId));
  $('#reactionStatus').textContent=warnings.join(' ');
  $('#reactionVideos').innerHTML=shown.slice(0,limit).map(v=>`<article class="reactionVideo"><a class="reactionThumbnail" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener noreferrer" aria-label="Se ${escape(v.title)} på YouTube"><img loading="lazy" decoding="async" src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt=""><span aria-hidden="true">▶</span></a><div><span class="reactionVideoMeta">${escape(v.channelTitle)} · ${date(v.publishedAt)}</span><h3>${escape(v.title)}</h3><a href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener noreferrer">Åbn på YouTube ↗</a></div></article>`).join('')||`<div class="empty">${!ready?'Henter inspirationsvideoer…':!channels.length?'Følg din første kanal for at se de seneste videoer.':'Ingen videoer at vise fra de valgte kanaler endnu.'}</div>`;
  if(shown.length>limit)$('#reactionVideos').insertAdjacentHTML('beforeend','<button type="button" class="quiet reactionMore" id="reactionMore">Vis flere videoer ↓</button>');
}
async function request(body){const r=await fetch('/api/reactions?category='+category+(body?'':'&feed=1'),{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(45000),cache:'no-store'});const data=await r.json();if(!r.ok)throw Error(data.error||'Videoerne kunne ikke hentes.');return data}
async function load(force=false){if(!workspaceReady)return;if(flight)return flight;if(!force&&ready&&Date.now()-lastLoaded<60000)return;
  $('#reactionRefresh').disabled=true;$('#reactionError').textContent='';if(!ready)$('#reactionStatus').textContent='Henter de seneste videoer…';
  const revision=categoryRevision;
  flight=(async()=>{try{const data=await request();if(revision!==categoryRevision)return;channels=data.channels;videos=data.videos;warnings=data.warnings||[];selected=new Set([...selected].filter(id=>channels.some(c=>c.id===id)));ready=true;lastLoaded=Date.now();draw()}catch(e){if(revision!==categoryRevision)return;$('#reactionError').textContent=e.message;$('#reactionStatus').textContent='';if(!ready)$('#reactionVideos').innerHTML='<div class="empty">Videoerne kunne ikke hentes. Tryk Opdatér for at prøve igen.</div>'}finally{if(revision===categoryRevision){flight=null;$('#reactionRefresh').disabled=false}}})();return flight;
}
async function change(body){if(busy)return;busy=true;$('#reactionAdd button').disabled=true;$('#reactionError').textContent='';try{const data=await request(body);channels=data.channels;selected=new Set([...selected].filter(id=>channels.some(c=>c.id===id)));videos=videos.filter(v=>channels.some(c=>c.id===v.channelId));$('#reactionChannel').value='';if(flight)await flight;await load(true);toast(body.action==='add'?'Kanalen er tilføjet ✓':'Kanalen er fjernet')}catch(e){$('#reactionError').textContent=e.message}finally{busy=false;$('#reactionAdd button').disabled=false;$('#reactionFollowing').querySelectorAll('button').forEach(b=>b.disabled=false)}}
$('#reactionAdd').onsubmit=e=>{e.preventDefault();change({action:'add',channel:$('#reactionChannel').value})};
page.onclick=e=>{
  const tab=e.target.closest('[data-inspiration-category]');
  if(tab){
    if(busy||tab.dataset.inspirationCategory===category)return;
    category=tab.dataset.inspirationCategory;
    categoryRevision++;
    channels=[];videos=[];warnings=[];selected.clear();ready=false;flight=null;lastLoaded=0;limit=12;
    $('#reactionChannel').value='';
    $('#inspirationCategoryTitle').textContent=tab.textContent;
    page.querySelectorAll('[data-inspiration-category]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button===tab));
    });
    draw();
    load();
    return;
  }
  const filter=e.target.closest('[data-reaction-filter]');if(filter){const id=filter.dataset.reactionFilter;if(id==='all')selected.clear();else if(selected.has(id))selected.delete(id);else selected.add(id);limit=12;draw();return}const remove=e.target.closest('[data-reaction-remove]');if(remove){change({action:'remove',id:remove.dataset.reactionRemove});return}if(e.target.closest('#reactionRefresh'))load(true);if(e.target.closest('#reactionMore')){limit+=12;draw()}};
nav.onclick=()=>{view='reactions';render();load()};
const before=render;render=function(){before();const active=view==='reactions';page.hidden=!active;nav.classList.toggle('active',active);if(!active){visible=false;return}$('#title').textContent='Inspiration';$('#subtitle').textContent='Inspiration fra de kanaler, du følger.';$('.toolbar').style.display='none';['.hero','#list','#weekOverview','#calendar','#focusTimer','#newVideo'].forEach(s=>{const el=$(s);if(el)el.hidden=true});document.querySelectorAll('main>.sectionline').forEach(n=>n.hidden=true);if(!visible){visible=true;draw();load()}};
render();
})();
