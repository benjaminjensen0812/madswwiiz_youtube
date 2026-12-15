function moveIdeaVideo(id,destination){
  const v=videos.find(v=>v.id===id);if(!v)return false;
  if(destination==='ideas'){
    if(v.inIdeas||v.publishDate)return false;
    v.inIdeas=true;delete v.inShorts;v.inVideoBank=false;v.publishDate='';v.plannedDates=[null,null,null];
  }else{
    if(!v.inIdeas||!['bank','unplaced',...briefReleaseWindow().dates].includes(destination))return false;
    delete v.inIdeas;v.inVideoBank=destination==='bank';v.publishDate=['bank','unplaced'].includes(destination)?'':destination;v.plannedDates=[null,null,null];
  }
  delete v.archived;
  save();return true;
}
(()=>{
const nav=document.createElement('button');nav.dataset.view='ideas';nav.innerHTML='✧ <span>Videoidéer</span>';document.querySelector('nav').append(nav);
const page=document.createElement('section');page.id='ideasPage';page.hidden=true;page.innerHTML='<label class="videoSearch">Søg i videoidéer<input id="ideaSearch" type="search" placeholder="Søg efter idé eller kanal…"></label><div id="ideaResults"></div>';document.querySelector('main').append(page);
const editor=document.createElement('dialog');editor.id='ideaEditor';editor.innerHTML=`<form id="ideaForm"><div class="modalTop"><span class="eyebrow">FRA TANKE TIL VIDEO</span><button type="button" class="quiet" id="closeIdea" aria-label="Luk videoidé">✕</button></div><h2 id="ideaHeading">Ny videoidé</h2><label for="ideaChannel">Kanal</label><select id="ideaChannel" required><option value="">Vælg kanal</option>${channels.map(c=>`<option>${c}</option>`).join('')}</select><label for="ideaTitle">Titel</label><input id="ideaTitle" maxlength="100" placeholder="Hvad kunne du lave en video om?"><label for="ideaIntro">Intro</label><textarea id="ideaIntro" maxlength="20000" placeholder="Hvordan starter videoen?"></textarea><label for="ideaConcept">Koncept</label><textarea id="ideaConcept" maxlength="20000" placeholder="Skriv dine tanker og noter…"></textarea><div id="ideaVariantsFields"><label for="ideaVariants">Tilføj varianter (valgfrit)</label><textarea id="ideaVariants" maxlength="5050" placeholder="Skriv én varianttitel pr. linje" rows="3"></textarea></div><p id="ideaError" role="alert"></p><button type="submit" class="primary">Gem videoidé</button></form>`;document.body.append(editor);
const ideaForm=$('#ideaForm');
const documentHeader=document.createElement('div');
documentHeader.className='ideaDocumentHeader';
const titleLabel=ideaForm.querySelector('label[for="ideaTitle"]');
titleLabel.className='visuallyHidden';
documentHeader.append(titleLabel,$('#ideaTitle'),$('#closeIdea'));
const documentToolbar=document.createElement('div');
documentToolbar.className='ideaDocumentToolbar';
documentToolbar.append(ideaForm.querySelector('label[for="ideaChannel"]'),$('#ideaChannel'));
const documentPage=document.createElement('div');
documentPage.className='ideaDocumentPage';
for(const field of ['ideaIntro','ideaConcept']){
  const heading=ideaForm.querySelector('label[for="'+field+'"]');
  heading.className='ideaDocumentHeading';
  documentPage.append(heading,$('#'+field));
}
documentPage.append($('#ideaVariantsFields'));
const documentFooter=document.createElement('div');
documentFooter.className='ideaDocumentFooter';
const variantsButton=document.createElement('button');
variantsButton.type='button';
variantsButton.className='primary';
variantsButton.textContent='＋ Tilføj varianter';
variantsButton.onclick=()=>{
  $('#ideaVariantsFields').hidden=false;
  resizeIdeaFields();
  $('#ideaVariants').focus();
  $('#ideaVariantsFields').scrollIntoView({behavior:'smooth',block:'center'});
};
documentFooter.append(ideaForm.querySelector('button[type="submit"]'),variantsButton);
ideaForm.replaceChildren(documentHeader,documentToolbar,documentPage,$('#ideaError'),documentFooter);
variantsButton.id='addIdeaVariants';

const richFields=['ideaIntro','ideaConcept'].map(id=>{
  const textarea=$('#'+id);
  const input=document.createElement('div');
  input.id=id;
  StudioRichText.editable(input,id==='ideaIntro'?'Intro':'Koncept');
  Object.defineProperty(input,'value',{get(){return input.innerText},set(value){input.textContent=value}});
  textarea.replaceWith(input);
  return input;
});
const backButton=document.createElement('button');
backButton.type='button';
backButton.className='quiet ideaBackButton';
backButton.textContent='← Tilbage';
backButton.onclick=()=>editor.close();
documentHeader.prepend(backButton);
documentToolbar.append(...documentFooter.children);
documentFooter.remove();
const ideaTools=StudioRichText.toolbar(editor,richFields,documentToolbar,'idea');
const sender=document.createElement('dialog');sender.id='ideaSender';sender.innerHTML=`<form id="ideaSendForm"><div class="modalTop"><span class="eyebrow">KLAR TIL NÆSTE SKRIDT</span><button type="button" class="quiet" id="closeIdeaSend" aria-label="Luk send videoidé">✕</button></div><h2 id="ideaSendTitle"></h2><div class="templateActions" style="margin-bottom:20px"><button type="button" class="primary" id="sendIdeaToBank">Videobanken</button><button type="button" class="primary" id="sendIdeaUnplaced">Ikke placeret</button></div><label for="ideaDestination">Dato i ugeplanen</label><select id="ideaDestination" required></select><p id="ideaSendError" role="alert"></p><button type="submit" class="primary">Send til dato</button></form>`;document.body.append(sender);
let copyingVideo=false;
let editingIdea=null,sendingIdea=null,confirmDeleteId=null,query='',ideaChannelFilter='';
let openedIdeaId=null;
const variantsPage=document.createElement('dialog');
variantsPage.id='ideaVariantsPage';
variantsPage.setAttribute('aria-labelledby','variantsPageTitle');
variantsPage.innerHTML='<div class="variantsPageHeader"><button type="button" class="quiet" id="backToIdeas">← Tilbage til videoidéer</button><button type="button" class="primary" id="editParentIdea">Rediger idé og tilføj varianter</button></div><h1 id="variantsPageTitle"></h1><div id="variantsPageChannel"></div><h2>Varianter</h2><div class="templateGrid" id="variantsPageCards"></div>';
document.body.append(variantsPage);
$('#backToIdeas').onclick=()=>variantsPage.close();
$('#editParentIdea').onclick=()=>{
  const video=videos.find(v=>v.id===openedIdeaId&&v.inIdeas);
  if(video)openEditor(video);
};
variantsPage.addEventListener('click',event=>page.onclick(event));
function openVariants(id){
  openedIdeaId=id;
  drawVariants();
  if(!variantsPage.open)variantsPage.showModal();
}
function drawVariants(){
  if(!openedIdeaId)return;
  const parent=videos.find(v=>v.id===openedIdeaId&&v.inIdeas);
  if(!parent){if(variantsPage.open)variantsPage.close();return}
  $('#variantsPageTitle').textContent=parent.title||'Idé uden titel';
  $('#variantsPageChannel').innerHTML=channelMark(channelLabel(parent));
  const children=videos.filter(v=>v.inIdeas&&v.ideaParentId===parent.id);
  $('#variantsPageCards').innerHTML=children.map(v=>renderIdeaCard(v,[],true)).join('')||'<p class="muted">Ingen varianter endnu. Tilføj varianter med knappen øverst.</p>';
}

function renderIdeaGroup(group){
  const roots=group.filter(idea=>!idea.ideaParentId);
  const rootIds=new Set(roots.map(idea=>idea.id));
  return group.filter(idea=>!rootIds.has(idea.ideaParentId)).map(idea=>{
    const variants=roots.includes(idea)?group.filter(child=>child.ideaParentId===idea.id):[];
    return renderIdeaCard(idea,variants);
  }).join('');
}
const renderIdeaCard=(v,variants=[],variant=false)=>`<article class="templateCard ideaCard" data-channel="${escape(v.channel||'')}"><button type="button" class="ideaOpen" ${variant?`data-edit-idea="${v.id}"`:`data-toggle-variants="${v.id}"`}><h3>${escape(v.title||'Idé uden titel')}</h3>${!variant&&variants.length?`<small>${variants.length} varianter</small>`:''}</button><div class="templateActions"><button type="button" class="primary" data-send-idea="${v.id}">Send til</button><button type="button" class="quiet" data-delete-idea="${v.id}">Slet idé</button></div>${confirmDeleteId===v.id?`<div class="ideaDeleteConfirm"><p>Slet denne videoidé?</p><button type="button" class="quiet" data-cancel-delete-idea>Behold</button><button type="button" class="deleteVideo" data-confirm-delete-idea="${v.id}">Ja, slet idé</button></div>`:''}</article>`;
function draw(){drawVariants();const ideas=videos.filter(v=>v.inIdeas&&(!ideaChannelFilter||v.channel===ideaChannelFilter)&&(`${v.title} ${v.intro||''} ${v.concept||''} ${v.channel||''}`).toLocaleLowerCase('da').includes(query.trim().toLocaleLowerCase('da')));
  $('#ideaResults').innerHTML=`<div class="ideasTop"><div><span class="eyebrow">PLADS TIL ALLE DINE IDÉER</span><p>Saml idéerne her. Send dem videre, når de er klar.</p></div><button type="button" class="primary" id="newIdea">＋ Ny videoidé</button></div><div class="channelTiles" role="group" aria-label="Filtrér videoidéer efter kanal">${channels.map(channel=>`<button type="button" data-idea-channel="${escape(channel)}" aria-pressed="${ideaChannelFilter===channel}">${channelMark(channel)}</button>`).join('')}</div><div class="ideaGroups">${[...channels,...(ideas.some(v=>!channels.includes(v.channel))?['Kanal ikke valgt']:[])].map(channel=>{const group=ideas.filter(v=>channelLabel(v)===channel);if(!group.length)return '';return `<section class="ideaGroup" aria-label="${escape(channel)}"><h2 class="templateGroupHeading">${channelMark(channel)}<span class="templateGroupCount">${group.length}</span></h2><div class="templateGrid">${renderIdeaGroup(group)}</div></section>`}).join('')||`<div class="empty">${query.trim()?'Ingen idéer matcher din søgning.':'Din næste video starter med en idé.<br>Opret din første videoidé her.'}</div>`}</div>`;
}
function openEditor(v=null){editingIdea=v?.id||null;$('#ideaChannel').value=v?.channel||'';$('#ideaTitle').value=v?.title||'';$('#ideaIntro').value=v?.intro||'';$('#ideaConcept').value=v?.concept||'';$('#ideaVariants').value='';$('#ideaVariantsFields').hidden=true;variantsButton.hidden=Boolean(v?.ideaParentId);$('#ideaError').textContent='';editor.showModal();
  for(const [index,field] of ['intro','concept'].entries())StudioRichText.show(richFields[index],v||{},field);
  ideaTools.reset();
  $('#ideaTitle').focus();resizeIdeaFields()}
function resizeIdeaFields(){
  for(const input of [$('#ideaVariants')]){
    input.style.height='auto';
    input.style.height=Math.max(140,input.scrollHeight)+'px';
  }
}
editor.addEventListener('input',resizeIdeaFields);
$('#closeIdea').onclick=()=>editor.close();$('#closeIdeaSend').onclick=()=>sender.close();
$('#ideaForm').onsubmit=e=>{e.preventDefault();if(!workspaceReady){$('#ideaError').textContent='Vent på forbindelsen til dit workspace.';return}const channel=$('#ideaChannel').value,brief=VideoBrief.fields($('#ideaTitle').value,$('#ideaIntro').value,$('#ideaConcept').value);if(!channels.includes(channel)||brief.error){$('#ideaError').textContent=brief.error||'Vælg en kanal.';return}const richText={intro:StudioRichText.read(richFields[0]),concept:StudioRichText.read(richFields[1])};
  if(Object.values(richText).some(value=>value.html.length>100000)){
    $('#ideaError').textContent='Der er for meget formatering. Forkort teksten eller ryd formateringen.';
    return;
  }
  const variantTitles=$('#ideaVariants').value.split(/\r?\n/).map(title=>title.trim()).filter(Boolean);
  if(variantTitles.length>50||variantTitles.some(title=>title.length>100)){
    $('#ideaError').textContent='Tilføj højst 50 varianter med maks. 100 tegn pr. titel.';
    return;
  }
  if(![brief.title,brief.intro,brief.concept].some(s=>s.trim())){
    $('#ideaError').textContent='Skriv en titel, intro eller et koncept til idéen.';
    return;
  }
  let v=videos.find(v=>v.id===editingIdea);
  if(editingIdea&&(!v||!v.inIdeas)){
    $('#ideaError').textContent='Idéen er flyttet eller slettet. Luk og prøv igen.';
    return;
  }
  const createIdea=content=>({id:crypto.randomUUID(),channel,inIdeas:true,inVideoBank:false,publishDate:'',dates:[day,day,day],plannedDates:[null,null,null],done:[false,false,false],...content});
  if(v)Object.assign(v,brief,{channel,richText});
  else {
    v=createIdea({...brief,richText});
    videos.unshift(v);
  }
  if(!v.ideaParentId&&variantTitles.length){
    videos.unshift(...variantTitles.map(title=>createIdea({...brief,richText:structuredClone(richText),title,ideaParentId:v.id})));

  }
  save();editor.close();render();toast('Videoidé gemt ✓')};
$('#ideaSearch').oninput=e=>{query=e.target.value;draw()};
page.onclick=e=>{
  const channelButton=e.target.closest('[data-idea-channel]');
  if(channelButton){
    const channel=channelButton.dataset.ideaChannel;
    ideaChannelFilter=ideaChannelFilter===channel?'':channel;
    draw();
    page.querySelector('[data-idea-channel="'+channel+'"]')?.focus();
    return;
  }
  if(e.target.closest('#newIdea')){openEditor();return}
  const toggle=e.target.closest('[data-toggle-variants]');
  if(toggle){
    const id=toggle.dataset.toggleVariants;
    const idea=videos.find(video=>video.id===id&&video.inIdeas);
    if(!idea)return;
    if(videos.some(video=>video.inIdeas&&video.ideaParentId===id))openVariants(id);
    else openEditor(idea);
    return;
  }
  const edit=e.target.closest('[data-edit-idea]');if(edit){openEditor(videos.find(v=>v.id===edit.dataset.editIdea));return}
  const send=e.target.closest('[data-send-idea]');if(send){const v=videos.find(v=>v.id===send.dataset.sendIdea);if(!v?.inIdeas)return;openDestinationPicker(v, false);return}
  const del=e.target.closest('[data-delete-idea]');if(del){confirmDeleteId=del.dataset.deleteIdea;draw();return}
  if(e.target.closest('[data-cancel-delete-idea]')){confirmDeleteId=null;draw();return}
  const confirmed=e.target.closest('[data-confirm-delete-idea]');if(confirmed){const i=videos.findIndex(v=>v.id===confirmed.dataset.confirmDeleteIdea&&v.inIdeas);if(i<0)return;const v=videos[i];v.deletedAt=new Date().toISOString();videos.splice(i,1);deletedVideos.push(v);confirmDeleteId=null;save();render();toast('Videoidé slettet')}
};
$('#ideaSendForm').onsubmit=e=>{
  e.preventDefault();
  sendIdeaTo($('#ideaDestination').value);
};
$('#sendIdeaToBank').onclick=()=>sendIdeaTo('bank');
$('#sendIdeaUnplaced').onclick=()=>sendIdeaTo('unplaced');
function openDestinationPicker(video, copy){
  sendingIdea=video.id;
  copyingVideo=copy;
  const title=video.title||'Video uden titel';
  $('#ideaSendTitle').textContent=copy?'Kopiér '+title:title;
  const dateSelect=$('#ideaDestination');
  dateSelect.replaceChildren(new Option('Vælg dato',''));
  const format=new Intl.DateTimeFormat('da-DK',{weekday:'long',day:'numeric',month:'short'});
  for(const date of briefReleaseWindow().dates){
    dateSelect.add(new Option(format.format(new Date(date+'T12:00:00')),date));
  }
  $('#ideaSendError').textContent='';
  sender.showModal();
}
function copyVideoTo(id,destination){
  const source=videos.find(video=>video.id===id);
  if(!source||!['bank','unplaced',...briefReleaseWindow().dates].includes(destination))return false;
  const inVideoBank=destination==='bank';
  const publishDate=inVideoBank||destination==='unplaced'?'':destination;
  videos.unshift({
    id:crypto.randomUUID(),
    title:source.title,
    channel:source.channel,
    intro:source.intro,
    concept:source.concept,
    ...(source.richText?{richText:structuredClone(source.richText)}:{}),
    publishDate,
    inVideoBank,
    dates:[day,day,day],
    plannedDates:[null,null,null],
    done:[false,false,false]
  });
  save();
  return true;
}
function sendIdeaTo(destination){
  const sent=copyingVideo?copyVideoTo(sendingIdea,destination):moveIdeaVideo(sendingIdea,destination);
  if(!sent){
    $('#ideaSendError').textContent='Videoen er ikke længere her, eller datoen er udløbet. Luk og prøv igen.';
    return;
  }
  sender.close();
  render();
  toast(copyingVideo?'Videoen er kopieret ✓':'Videoidéen er flyttet ✓');
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-copy-video]');
  if(!button)return;
  const video=videos.find(item=>item.id===button.dataset.copyVideo);
  if(video)openDestinationPicker(video,true);
});
const copyButton=document.createElement('button');
copyButton.type='button';
copyButton.className='quiet';
copyButton.textContent='Kopiér';
document.querySelector('#detailPlan .detailActions').prepend(copyButton);
copyButton.onclick=()=>{
  const video=videos.find(item=>item.id===detailVideoId);
  if(video)openDestinationPicker(video,true);
};
const recording=document.createElement('dialog');
recording.id='recordingMode';
recording.setAttribute('aria-labelledby','recordingTitle');
recording.innerHTML='<div class="recordingHeader"><h1 id="recordingTitle"></h1><button type="button" class="quiet" id="closeRecording">Tilbage til videokort</button></div><div class="recordingLayout"><div><section><h2>Intro</h2><div id="recordingIntro" class="recordingText"></div></section><section><h2>Koncept</h2><div id="recordingConcept" class="recordingText"></div></section></div><section><h2>Sæsonskema</h2><table><thead><tr><th scope="col">Sæson</th><th scope="col">Klub</th><th scope="col">Kamp</th><th scope="col">Trofæ</th></tr></thead><tbody></tbody></table></section></div>';
document.body.append(recording);
const recordingNotice=document.createElement('p');
recordingNotice.id='recordingNotice';
recordingNotice.setAttribute('role','status');
recordingNotice.textContent='Ændringer gemmes automatisk.';
recording.querySelector('.recordingHeader').after(recordingNotice);
StudioRichText.editable($('#recordingIntro'),'Intro');
StudioRichText.editable($('#recordingConcept'),'Koncept');
let recordingSaveTimer=null;
$('#recordingTitle').contentEditable='plaintext-only';
$('#recordingTitle').setAttribute('aria-label','Videoens titel');
$('#recordingTitle').setAttribute('role','textbox');
$('#recordingTitle').oninput=event=>{
  const video=videos.find(item=>item.id===detailVideoId);
  if(!video)return;
  let title=event.currentTarget.innerText.replace(/\n/g,' ');
  if(title.length>100){title=title.slice(0,100);event.currentTarget.textContent=title}
  video.title=title;
  clearTimeout(recordingSaveTimer);recordingSaveTimer=setTimeout(save,800);
};
$('#recordingTitle').onblur=()=>save();

$('#closeRecording').onclick=()=>recording.close();
const recordButton=document.createElement('button');
recordButton.type='button';
recordButton.className='quiet';
recordButton.textContent='Optagetilstand';
document.querySelector('#detailPlan .detailActions').prepend(recordButton);
recordButton.onclick=()=>{
  const video=videos.find(item=>item.id===detailVideoId);
  if(!video||activeProfile!=='mads')return;
  saveInlineText();
  $('#recordingTitle').textContent=video.title||'Video uden titel';
  for(const field of ['intro','concept']){
    const input=field==='intro'?$('#recordingIntro'):$('#recordingConcept');
    StudioRichText.show(input,video,field);
    input.oninput=()=>{
      const current=videos.find(item=>item.id===video.id);
      if(!current)return;
      if(!StudioRichText.store(input,current,field)){
        $('#recordingNotice').textContent='Teksten er for lang. Brug højst 20.000 tegn pr. felt.';
        return;
      }
      $('#recordingNotice').textContent='Ændringer gemmes automatisk.';
      clearTimeout(recordingSaveTimer);recordingSaveTimer=setTimeout(save,800);
    };
    input.onblur=()=>save();
  }

  const rows=video.recordingRows??Array.from({length:15},()=>['','','']);
  const body=recording.querySelector('tbody');
  body.replaceChildren();
  rows.forEach((cells,season)=>{
    const row=body.insertRow();
    const label=document.createElement('th');
    label.scope='row';
    label.textContent=season+1;
    row.append(label);
    cells.forEach((value,column)=>{
      const input=document.createElement('input');
      input.maxLength=250;
      input.value=value;
      input.setAttribute('aria-label',['Klub','Kamp','Trofæ'][column]+' i sæson '+(season+1));
      input.oninput=()=>{
        const current=videos.find(item=>item.id===video.id);
        if(!current)return;
        current.recordingRows??=rows;
        current.recordingRows[season][column]=input.value;
      };
      input.onchange=()=>save();
      row.insertCell().append(input);
    });
  });
  recording.showModal();
};
recording.addEventListener('close',()=>{save();const video=videos.find(item=>item.id===detailVideoId);if(video){$('#detailTitle').textContent=video.title||'Video uden titel';renderDetailTab()}});
const back=document.createElement('button');back.id='returnToIdeas';back.type='button';back.className='quiet';back.textContent='← Send tilbage til Videoidéer';$('#detailPlan').append(back);
const previousOpen=openVideoDetail;openVideoDetail=function(id){previousOpen(id);recordButton.hidden=activeProfile!=='mads';const v=videos.find(v=>v.id===id);back.hidden=!v||v.inIdeas||Boolean(v.publishDate)};
back.onclick=()=>{saveInlineText();if(!moveIdeaVideo(detailVideoId,'ideas'))return;$('#videoDetail').close();render();toast('Videoen er sendt tilbage til Videoidéer ✓')};
nav.onclick=()=>{view='ideas';confirmDeleteId=null;render()};
const before=render;render=function(){before();const active=view==='ideas';page.hidden=!active;nav.classList.toggle('active',active);if(!active)return;$('#title').textContent='Videoidéer';$('#subtitle').textContent='Et hjem til idéerne, før de rammer din uge.';$('.toolbar').style.display='none';['.hero','#list','#weekOverview','#calendar','#focusTimer','#newVideo'].forEach(s=>{const el=$(s);if(el)el.hidden=true});document.querySelectorAll('main>.sectionline').forEach(n=>n.hidden=true);draw()};
render();
})();
