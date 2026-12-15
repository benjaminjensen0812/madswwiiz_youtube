(()=>{
  const button=document.createElement('button');
  button.type='button';
  button.className='primary importOldVideo';
  button.textContent='＋ Importér gamle videoer';
  $('#videoLibraryControls').prepend(button);
  const dialog=document.createElement('dialog');
  dialog.id='importVideoDialog';
  dialog.setAttribute('aria-labelledby','importVideoHeading');
  dialog.innerHTML=`<div class="modalTop"><h2 id="importVideoHeading">Importér gamle videoer</h2><button type="button" class="quiet" id="closeVideoImport" aria-label="Luk import">✕</button></div>
    <form id="parseOldVideo"><label for="oldVideoText">Indsæt teksten fra dokumentet</label><p>Brug overskrifterne Titel, Intro og Koncept. Importér én video ad gangen.</p><textarea id="oldVideoText" maxlength="40500" required placeholder="Titel: Videoens titel&#10;&#10;Intro: Introen her…&#10;&#10;Koncept: Konceptet her…"></textarea><button class="primary">Fordel teksten</button></form>
    <p id="videoImportMessage" role="status"></p>
    <form id="confirmOldVideo" hidden>
      <fieldset class="importChannelChoices"><legend>Kanal</legend><div class="channelTiles">${channels.map(channel=>`<label class="importChannelTile"><input type="radio" name="oldVideoChannel" value="${escape(channel)}" required>${channelMark(channel)}</label>`).join('')}</div></fieldset>
      <label>Titel<input id="oldVideoTitle" maxlength="100" required></label>
      <label>Intro<textarea id="oldVideoIntro" maxlength="20000"></textarea></label>
      <label>Koncept<textarea id="oldVideoConcept" maxlength="20000"></textarea></label>
      <p id="videoImportError" role="alert"></p>
      <button class="primary">Tilføj til databasen</button>
    </form>`;
  document.body.append(dialog);
  const bulkImport=setupBulkImport(dialog);
  button.onclick=()=>{
    if(isManager())return;
    $('#parseOldVideo').reset();
    $('#confirmOldVideo').reset();
    $('#confirmOldVideo').hidden=true;
    $('#videoImportMessage').textContent='';
    $('#videoImportError').textContent='';

    bulkImport.reset();
    dialog.showModal();
    $('#oldVideoText').focus();
  };
  $('#closeVideoImport').onclick=()=>dialog.close();
  $('#parseOldVideo').onsubmit=event=>{
    event.preventDefault();
    const parsed=VideoBrief.parse($('#oldVideoText').value);
    $('#confirmOldVideo').hidden=true;
    if(parsed.error){$('#videoImportMessage').textContent=parsed.error;return}
    $('#oldVideoTitle').value=parsed.title;
    $('#oldVideoIntro').value=parsed.intro;
    $('#oldVideoConcept').value=parsed.concept;
    $('#confirmOldVideo').hidden=false;
    $('#videoImportMessage').textContent='Kontrollér felterne, vælg kanal, og tilføj videoen.';
  };
  $('#confirmOldVideo').onsubmit=event=>{
    event.preventDefault();
    if(isManager()||!workspaceReady)return;
    const fields=VideoBrief.fields($('#oldVideoTitle').value,$('#oldVideoIntro').value,$('#oldVideoConcept').value);
    const channel=dialog.querySelector('input[name="oldVideoChannel"]:checked')?.value||'';
    if(fields.error||!fields.title||!channels.includes(channel)){
      $('#videoImportError').textContent=fields.error||'Vælg titel og kanal.';
      return;
    }
    if(videos.some(video=>!video.inIdeas&&video.title===fields.title&&video.channel===channel&&video.archived)){
      $('#videoImportError').textContent='En video med samme titel og kanal findes allerede.';
      return;
    }
    videos.unshift({id:crypto.randomUUID(),...fields,channel,archived:true,publishDate:'',dates:[day,day,day],plannedDates:[null,null,null],done:[true,true,true],inVideoBank:false});
    save();
    dialog.close();
    render();
    toast('Den gamle video er tilføjet til databasen ✓');
  };
  const previous=render;
  render=function(){previous();button.hidden=isManager()};
  render();
})();
