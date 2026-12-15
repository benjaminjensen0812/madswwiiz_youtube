(()=>{
let selectedTemplate='',items=[],ready=false,error='',busy=false,editingId=null,templateChannelFilter='',refreshFlight=null,lastFetched=0,pickerQuery='',pageQuery='',pageChannelFilter='';
const nav=document.createElement('button');nav.dataset.view='templates';nav.innerHTML='▧ <span>Skabeloner</span>';document.querySelector('nav').append(nav);nav.onclick=()=>{view='templates';render();refresh()};
const page=document.createElement('section');page.id='templatesPage';page.hidden=true;document.querySelector('main').append(page);
const searchBar=document.createElement('div');searchBar.className='templatePageSearch';searchBar.hidden=true;searchBar.innerHTML='<label for="templatePageSearch">Søg efter skabelon</label><input type="search" id="templatePageSearch" placeholder="Søg efter titel eller kanal…" autocomplete="off">';page.before(searchBar);searchBar.querySelector('input').oninput=e=>{pageQuery=e.target.value;draw()};
const modal=document.createElement('dialog');modal.id='templateModal';modal.innerHTML=`<form id="templateForm"><div class="modalTop"><span class="eyebrow">VIDEOSKABELON</span><button type="button" id="closeTemplate" class="quiet" aria-label="Luk skabelon">✕</button></div><h2 id="templateHeading">Ny skabelon</h2><label>Navn / videotitel<input id="templateTitle" maxlength="100" required placeholder="Fx Karrieremode – nyt afsnit"></label><label>Kanal<select id="templateChannel" required><option value="">Vælg kanal</option>${channels.map(c=>`<option>${c}</option>`).join('')}</select></label><label>Intro<textarea id="templateIntro" maxlength="20000" placeholder="Intro (valgfrit)"></textarea></label><label>Koncept<textarea id="templateConcept" maxlength="20000" placeholder="Koncept (valgfrit)"></textarea></label><p id="templateError" role="alert"></p><button type="submit" class="primary" id="saveTemplate">Gem skabelon</button><button type="button" class="deleteVideo" id="deleteTemplate" hidden>Slet skabelon</button><div id="templateDeleteConfirm" hidden><p>Vil du slette denne skabelon? Videoer, du allerede har oprettet med den, bliver bevaret.</p><div class="templateActions"><button type="button" id="cancelTemplateDelete" class="quiet">Behold skabelon</button><button type="button" id="confirmTemplateDelete" class="deleteVideo">Ja, slet skabelon</button></div></div></form>`;document.body.append(modal);

const templateForm=$('#templateForm');
const templateHeader=document.createElement('div');
templateHeader.className='ideaDocumentHeader';
const templateBack=document.createElement('button');
templateBack.type='button';
templateBack.className='quiet ideaBackButton';
templateBack.textContent='← Tilbage';
templateBack.onclick=()=>$('#closeTemplate').click();
const templateTitleLabel=document.createElement('label');
templateTitleLabel.htmlFor='templateTitle';
templateTitleLabel.className='visuallyHidden';
templateTitleLabel.textContent='Titel';
templateHeader.append(templateBack,templateTitleLabel,$('#templateTitle'),$('#closeTemplate'));
const templateToolbar=document.createElement('div');
templateToolbar.className='ideaDocumentToolbar';
const templateChannelLabel=document.createElement('label');
templateChannelLabel.htmlFor='templateChannel';
templateChannelLabel.textContent='Kanal';
templateToolbar.append(templateChannelLabel,$('#templateChannel'),$('#saveTemplate'),$('#deleteTemplate'));
const templateDocument=document.createElement('div');
templateDocument.className='ideaDocumentPage';
const templateRichFields=['templateIntro','templateConcept'].map((id,index)=>{
  const input=document.createElement('div');
  input.id=id;
  StudioRichText.editable(input,index===0?'Intro':'Koncept');
  Object.defineProperty(input,'value',{get(){return input.innerText},set(value){input.textContent=value}});
  const label=document.createElement('label');
  label.htmlFor=id;
  label.className='ideaDocumentHeading';
  label.textContent=index===0?'Intro':'Koncept';
  templateDocument.append(label,input);
  return input;
});
templateDocument.append($('#templateError'),$('#templateDeleteConfirm'));
templateForm.replaceChildren(templateHeader,templateToolbar,templateDocument);
modal.setAttribute('aria-label','Skabelon');
const templateTools=StudioRichText.toolbar(modal,templateRichFields,templateToolbar,'template');
const picker=document.createElement('div');picker.id='templatePicker';picker.innerHTML='<span class="templateChoiceLabel" id="templateChoiceLabel">Videoskabelon</span><details id="templateDropdown" class="templateDropdown"><summary id="templateDropdownLabel">Vælg skabelon</summary><div class="templatePickerSearch"><label for="templatePickerSearch">Søg efter skabelon</label><input type="search" id="templatePickerSearch" placeholder="Søg efter titel eller kanal…" autocomplete="off"></div><div id="templateChannelFilters" class="templateChannelFilters" role="group" aria-label="Filtrér skabeloner efter kanal"></div><div id="videoTemplate" class="templateChoices" role="group" aria-labelledby="templateChoiceLabel"></div><small id="templatePickerStatus" role="status"></small></details>';const channelLabel=document.querySelector('label[for="briefChannel"]');channelLabel.before(picker);
function matchesTemplate(t,query){const words=query.trim().toLocaleLowerCase('da').split(/\s+/).filter(Boolean),text=(t.title+' '+t.channel).toLocaleLowerCase('da');return words.every(word=>text.includes(word))}
function options(selected=selectedTemplate){const availableChannels=channels.filter(channel=>items.some(t=>t.channel===channel));if(templateChannelFilter&&!availableChannels.includes(templateChannelFilter))templateChannelFilter='';selectedTemplate=items.some(t=>t.id===selected)?selected:'';$('#templateDropdownLabel').textContent=items.find(t=>t.id===selectedTemplate)?.title||'Vælg skabelon';const choices=[{id:'',title:'Ingen skabelon',channel:'Start med tomme felter'},...items.filter(t=>(!templateChannelFilter||t.channel===templateChannelFilter)&&matchesTemplate(t,pickerQuery))];$('#templateChannelFilters').innerHTML=['',...availableChannels].map(channel=>`<button type="button" data-template-channel="${escape(channel)}" aria-pressed="${templateChannelFilter===channel}">${channel?channelMark(channel):'Alle'}</button>`).join('');$('#videoTemplate').innerHTML=choices.map(t=>`<button type="button" class="templateChoice ${selectedTemplate===t.id?'selected':''}" data-template-choice="${t.id}" aria-pressed="${selectedTemplate===t.id}"><strong>${escape(t.title)}</strong><span>${channelMark(t.channel)}</span></button>`).join('');$('#templatePickerStatus').textContent=error?'Skabeloner kunne ikke hentes. Du kan stadig oprette en video.':ready?(choices.length===1&&pickerQuery.trim()?'Ingen skabeloner matcher din søgning.':''):'Henter skabeloner…'}
function draw(){page.innerHTML=`<div class="channelTiles" role="group" aria-label="Filtrér skabeloner efter kanal">${channels.filter(channel=>items.some(item=>item.channel===channel)).map(channel=>`<button type="button" data-page-template-channel="${escape(channel)}" aria-pressed="${pageChannelFilter===channel}">${channelMark(channel)}</button>`).join('')}</div><div class="templatePageTop"><button type="button" class="primary" id="newTemplate">＋ Ny skabelon</button></div>${error?`<p role="alert">${escape(error)} <button class="quiet" id="retryTemplates">Prøv igen</button></p>`:''}<div class="templateGroups">${channels.map(channel=>{const group=items.filter(t=>t.channel===channel&&(!pageChannelFilter||t.channel===pageChannelFilter)&&matchesTemplate(t,pageQuery));if(!group.length)return '';return `<section class="templateChannelGroup" aria-label="${escape(channel)}"><h2 class="templateGroupHeading">${channelMark(channel)}<span class="templateGroupCount">${group.length}</span></h2><div class="templateGrid">${group.map(t=>`<article class="templateCard ideaCard" data-channel="${escape(channel)}"><button type="button" class="ideaOpen" data-edit-template="${t.id}"><h3>${escape(t.title)}</h3></button><div class="templateActions"><button type="button" class="primary" data-use-template="${t.id}">Brug i ny video</button></div></article>`).join('')||`<p class="templateGroupEmpty">${ready?'Ingen skabeloner til denne kanal endnu.':'Henter skabeloner…'}</p>`}</div></section>`}).join('')||`<p class="templateGroupEmpty">${ready?(pageQuery.trim()?'Ingen skabeloner matcher din søgning.':'Du har ingen skabeloner endnu.'):'Henter skabeloner…'}</p>`}</div>`}
const prev=render;render=function(){prev();page.hidden=view!=='templates';searchBar.hidden=page.hidden;nav.classList.toggle('active',view==='templates');if(view!=='templates')return;$('#title').textContent='Skabeloner';$('#subtitle').textContent='';$('.hero').hidden=true;$('.toolbar').style.display='none';$('#list').hidden=true;$('#weekOverview').hidden=true;$('#calendar').hidden=true;if($('#aiPlanner'))$('#aiPlanner').hidden=true;$('#focusTimer').hidden=true;if($('#undoDelete'))$('#undoDelete').hidden=true;document.querySelectorAll('main>.sectionline').forEach(n=>n.hidden=true);$('#newVideo').hidden=true;draw()};
async function request(body){const r=await fetch('/api/templates',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(15000)});const data=await r.json();if(!r.ok)throw Error(data.error||'Skabelonen kunne ikke gemmes.');return data}
async function refresh(force=false){if(!workspaceReady||busy||modal.open)return;if(refreshFlight)return refreshFlight;if(!force&&ready&&Date.now()-lastFetched<10000)return;refreshFlight=(async()=>{try{const data=await request();const next=data.templates.sort((a,b)=>a.title.localeCompare(b.title,'da'));const changed=!ready||error||JSON.stringify(next)!==JSON.stringify(items);items=next;ready=true;error='';lastFetched=Date.now();if(changed){options();if(view==='templates')draw()}}catch(e){error=e.message;options();if(view==='templates')draw()}finally{refreshFlight=null}})();return refreshFlight}
function open(t=null){editingId=t?.id||null;$('#templateTitle').value=t?.title||'';$('#templateChannel').value=t?.channel||'';$('#templateIntro').value=t?.intro||'';$('#templateConcept').value=t?.concept||'';$('#templateError').textContent='';$('#deleteTemplate').hidden=!t;$('#templateDeleteConfirm').hidden=true;updateChannelLogos();modal.showModal();for(const [index,field] of ['intro','concept'].entries())StudioRichText.show(templateRichFields[index],t||{},field);templateTools.reset();$('#templateTitle').focus()}
function applyTemplate(t){if(!t)return;briefRichText=t.richText?structuredClone(t.richText):null;$('#briefVideoTitle').value=t.title;$('#briefIntro').value=t.intro;$('#briefConcept').value=t.concept;$('#briefChannel').value=t.channel;$('#saveBrief').disabled=false;$('#briefError').textContent='';updateChannelLogos()}
const originalOpen=openBrief;openBrief=function(v=null,bank=false){originalOpen(v,bank);picker.hidden=Boolean(v);templateChannelFilter='';pickerQuery='';$('#templatePickerSearch').value='';$('#templateDropdown').open=false;options('');refresh()};$('#videoTemplate').onclick=e=>{const b=e.target.closest('[data-template-choice]');if(!b)return;if(b.dataset.templateChoice===selectedTemplate)return;const id=b.dataset.templateChoice;options(id);if(id)applyTemplate(items.find(t=>t.id===id));else{briefRichText=null;['#briefVideoTitle','#briefIntro','#briefConcept','#briefChannel'].forEach(id=>$(id).value='');$('#saveBrief').disabled=true;updateChannelLogos();}$('#videoTemplate').querySelector(`[data-template-choice="${id}"]`)?.focus({preventScroll:true});};
$('#templatePickerSearch').oninput=e=>{pickerQuery=e.target.value;options()};
$('#templateChannelFilters').onclick=e=>{const b=e.target.closest('[data-template-channel]');if(!b)return;templateChannelFilter=b.dataset.templateChannel;options();$('#templateChannelFilters').querySelector(`[data-template-channel="${templateChannelFilter}"]`)?.focus({preventScroll:true})};
page.onclick=e=>{
  const channelButton=e.target.closest('[data-page-template-channel]');
  if(channelButton){
    const channel=channelButton.dataset.pageTemplateChannel;
    pageChannelFilter=pageChannelFilter===channel?'':channel;
    draw();
    page.querySelector('[data-page-template-channel="'+channel+'"]')?.focus();
    return;
  }if(e.target.closest('#newTemplate')){open();return}if(e.target.closest('#retryTemplates')){refresh();return}const edit=e.target.closest('[data-edit-template]');if(edit){open(items.find(t=>t.id===edit.dataset.editTemplate));return}const use=e.target.closest('[data-use-template]');if(use){const t=items.find(t=>t.id===use.dataset.useTemplate);if(!t)return;view='week';render();openBrief();options(t.id);applyTemplate(t)}};
$('#closeTemplate').onclick=()=>{if(!busy)modal.close()};modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()});$('#deleteTemplate').onclick=()=>{$('#templateDeleteConfirm').hidden=false};$('#cancelTemplateDelete').onclick=()=>{$('#templateDeleteConfirm').hidden=true};
async function mutate(action){if(busy)return;const existing=items.find(t=>t.id===editingId);const template=action==='delete'?existing:{id:editingId||crypto.randomUUID(),title:$('#templateTitle').value.trim(),channel:$('#templateChannel').value,intro:$('#templateIntro').value.trim(),concept:$('#templateConcept').value.trim(),richText:{intro:StudioRichText.read(templateRichFields[0]),concept:StudioRichText.read(templateRichFields[1])}};if(!template)return;
if(action==='save'&&(!template.title||template.intro.length>20000||template.concept.length>20000||Object.values(template.richText).some(field=>field.html.length>100000))){
  $('#templateError').textContent='Skriv en titel, og brug højst 20.000 tegn pr. tekstfelt.';
  return;
}
busy=true;modal.querySelectorAll('button').forEach(b=>b.disabled=true);$('#templateError').textContent='Gemmer…';try{await request({action,template,baseVersion:existing?.version||0});modal.close();toast(action==='delete'?'Skabelonen er slettet':'Skabelonen er gemt ✓')}catch(e){$('#templateError').textContent=e.message}finally{busy=false;modal.querySelectorAll('button').forEach(b=>b.disabled=false);if(!modal.open)await refresh(true)}}
$('#templateForm').onsubmit=e=>{e.preventDefault();mutate('save')};$('#confirmTemplateDelete').onclick=()=>mutate('delete');const warmup=setInterval(()=>{if(workspaceReady){clearInterval(warmup);refresh()}},250);setInterval(()=>{if(!document.hidden&&(view==='templates'||$('#briefModal').open))refresh()},15000);refresh();render();
})();
