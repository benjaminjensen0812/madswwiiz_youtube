globalThis.setupBulkImport=(dialog)=>{
  const $=selector=>dialog.querySelector(selector);
  const tabs=document.createElement('div');
  tabs.className='templateActions importModeTabs';
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','Importmetode');
  tabs.innerHTML='<button type="button" class="quiet" id="textImportTab" aria-pressed="true">Indsæt tekst</button><button type="button" class="quiet" id="filesImportTab" aria-pressed="false">Filer, mappe eller ZIP</button>';
  dialog.querySelector('.modalTop').after(tabs);
  const bulk=document.createElement('section');
  bulk.id='bulkImportPanel';
  bulk.hidden=true;
  bulk.innerHTML=`<p>Vælg Word-filer (.docx), en mappe eller en ZIP-fil fra Drev. Hvert filnavn bliver videoens titel. Inde i dokumentet bruges overskrifterne Intro og Koncept.</p>
    <p>Højst 200 dokumenter ad gangen. Vælg kanal, gennemgå kortene, og importér de videoer, der er klar.</p>
    <div class="templateActions"><button type="button" class="primary" id="chooseImportFiles">Vælg filer eller ZIP</button><button type="button" class="quiet" id="chooseImportFolder">Vælg mappe</button></div>
    <input id="bulkImportFiles" type="file" accept=".docx,.zip" multiple hidden><input id="bulkImportFolder" type="file" webkitdirectory multiple hidden>
    <fieldset class="importChannelChoices"><legend>Vælg kanal til alle dokumenter</legend><div class="channelTiles">${channels.map(channel=>`<label class="importChannelTile"><input type="radio" name="bulkVideoChannel" value="${escape(channel)}">${channelMark(channel)}</label>`).join('')}</div></fieldset>
    <p id="bulkImportStatus" role="status"></p><p id="bulkImportError" role="alert"></p>
    <div id="bulkImportRows"></div><button type="button" class="primary" id="commitBulkImport" disabled>Importér videoer</button>`;
  dialog.append(bulk);
  let rows=[],reading=false,generation=0,defaultChannel='';
  function setMode(files){
    $('#parseOldVideo').hidden=files;
    $('#confirmOldVideo').hidden=files||!$('#oldVideoTitle').value;
    $('#videoImportMessage').hidden=files;
    bulk.hidden=!files;
    dialog.classList.toggle('bulkImportOpen',files);
    $('#textImportTab').setAttribute('aria-pressed',String(!files));
    $('#filesImportTab').setAttribute('aria-pressed',String(files));
  }
  $('#textImportTab').onclick=()=>setMode(false);
  $('#filesImportTab').onclick=()=>setMode(true);
  $('#chooseImportFiles').onclick=()=>$('#bulkImportFiles').click();
  $('#chooseImportFolder').onclick=()=>$('#bulkImportFolder').click();
  function duplicate(row){
    const key=StudioBulkImport.key(row);
    return videos.some(video=>!video.inIdeas&&StudioBulkImport.key(video)===key)||rows.slice(0,rows.indexOf(row)).some(other=>other.selected&&!other.imported&&!StudioBulkImport.validate(other)&&StudioBulkImport.key(other)===key);
  }
  function rowStatus(row){
    if(row.imported)return 'Importeret';
    const error=StudioBulkImport.validate(row);
    if(error)return error;
    if(duplicate(row))return 'Dublet på denne kanal. Springes over.';
    return 'Klar til import';
  }
  function summary(){
    const count=rows.filter(row=>row.selected&&!row.imported&&!StudioBulkImport.validate(row)&&!duplicate(row)).length;
    $('#commitBulkImport').textContent='Importér '+count+' '+(count===1?'video':'videoer');
    $('#commitBulkImport').disabled=reading||count===0;
    for(const row of rows){
      const card=$('[data-import-row="'+row.id+'"]');
      if(!card)continue;
      card.querySelector('.bulkRowStatus').textContent=rowStatus(row);
    }
  }
  function draw(){
    $('#bulkImportRows').innerHTML=rows.map(row=>`<details class="bulkImportRow" data-import-row="${row.id}" ${row.warning||row.readError?'open':''}>
      <summary><label><input type="checkbox" data-bulk-select ${row.selected?'checked':''} ${row.imported||row.readError?'disabled':''}>Medtag</label><strong class="bulkRowTitle">${escape(row.title||'Uden titel')}</strong><span class="bulkRowStatus"></span></summary>
      <small>${escape(row.source)}</small>${row.warning?`<p class="bulkImportWarning">${escape(row.warning)}</p>`:''}
      <label>Kanal<select data-bulk-field="channel" ${row.imported?'disabled':''}><option value="">Vælg kanal</option>${channels.map(channel=>`<option ${row.channel===channel?'selected':''}>${channel}</option>`).join('')}</select></label>
      <label>Titel<input data-bulk-field="title" maxlength="100" value="${escape(row.title)}" ${row.imported?'disabled':''}></label>
      <label>Intro<textarea data-bulk-field="intro" maxlength="20000" ${row.imported?'disabled':''}>${escape(row.intro)}</textarea></label>
      <label>Koncept<textarea data-bulk-field="concept" maxlength="20000" ${row.imported?'disabled':''}>${escape(row.concept)}</textarea></label>
      </details>`).join('');
    summary();
  }
  bulk.addEventListener('change',event=>{
    if(event.target.name==='bulkVideoChannel'){
      defaultChannel=event.target.value;
      for(const row of rows)if(!row.imported)row.channel=defaultChannel;
      draw();
    }
    if(event.target.matches('[data-bulk-select]')){
      const row=rows.find(item=>item.id===event.target.closest('[data-import-row]').dataset.importRow);
      if(row)row.selected=event.target.checked;
      summary();
    }
  });
  bulk.addEventListener('input',event=>{
    const field=event.target.dataset.bulkField;
    if(!field)return;
    const card=event.target.closest('[data-import-row]');
    const row=rows.find(item=>item.id===card.dataset.importRow);
    if(!row||row.imported)return;
    row[field]=event.target.value;
    card.querySelector('.bulkRowTitle').textContent=row.title||'Uden titel';
    summary();
  });
  async function loadFiles(input){
    if(reading||!input.files.length)return;
    const token=++generation;
    const files=Array.from(input.files);
    input.value='';
    reading=true;rows=[];
    $('#bulkImportError').textContent='';
    $('#bulkImportStatus').textContent='Læser dokumenter…';
    $('#chooseImportFiles').disabled=true;$('#chooseImportFolder').disabled=true;
    draw();
    try{
      const result=await StudioBulkImport.readFiles(files,count=>{
        if(token===generation)$('#bulkImportStatus').textContent='Læst '+count+' dokumenter…';
      },()=>token!==generation);
      if(token!==generation)return;
      rows=result.rows.map(row=>({...row,channel:defaultChannel}));
      $('#bulkImportStatus').textContent=rows.length+' dokumenter fundet.'+(result.ignored?' '+result.ignored+' øvrige filer eller mapper sprunget over.':'');
      if(!rows.length)$('#bulkImportError').textContent='Der blev ikke fundet Word-filer (.docx).';
      draw();
    }catch(error){if(token===generation)$('#bulkImportError').textContent=error.message}
    finally{
      if(token===generation){reading=false;$('#chooseImportFiles').disabled=false;$('#chooseImportFolder').disabled=false;summary()}
    }
  }
  $('#bulkImportFiles').onchange=event=>loadFiles(event.target);
  $('#bulkImportFolder').onchange=event=>loadFiles(event.target);
  $('#commitBulkImport').onclick=()=>{
    if(reading||isManager()||!workspaceReady)return;
    const created=[],keys=new Set(videos.filter(video=>!video.inIdeas).map(StudioBulkImport.key));
    let duplicates=0;
    for(const row of rows){
      if(!row.selected||row.imported||StudioBulkImport.validate(row))continue;
      const key=StudioBulkImport.key(row);
      if(keys.has(key)){duplicates++;continue}
      const fields=VideoBrief.fields(row.title,row.intro,row.concept);
      created.push({id:row.id,...fields,channel:row.channel,archived:true,publishDate:'',dates:[day,day,day],plannedDates:[null,null,null],done:[true,true,true],inVideoBank:false});
      keys.add(key);row.imported=true;row.selected=false;
    }
    if(created.length){videos.unshift(...created);save();render()}
    $('#bulkImportStatus').textContent=created.length+' '+(created.length===1?'video oprettet.':'videoer oprettet.')+(duplicates?' '+duplicates+' '+(duplicates===1?'dublet sprunget over.':'dubletter sprunget over.'):'');
    draw();
  };
  function reset(){
    generation++;rows=[];reading=false;defaultChannel='';
    bulk.querySelectorAll('input[type="radio"]').forEach(input=>input.checked=false);
    $('#chooseImportFiles').disabled=false;$('#chooseImportFolder').disabled=false;
    $('#bulkImportRows').replaceChildren();
    $('#bulkImportStatus').textContent='';$('#bulkImportError').textContent='';
    setMode(false);summary();
  }
  dialog.addEventListener('close',()=>{generation++;reading=false});
  return {reset};
};
