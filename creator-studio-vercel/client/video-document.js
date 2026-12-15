(()=>{
  const detail=$('#videoDetail'),form=$('#detailPlan');
  const close=$('#closeDetail'),status=$('#detailStatus'),notice=$('#detailNotice');
  const channelLabel=$('#detailChannel').closest('label');
  const dateLabel=$('#detailDate').closest('label');
  const actions=form.querySelector('.detailActions');
  const returnToIdeas=$('#returnToIdeas');
  const legacy=document.createElement('div');
  legacy.hidden=true;
  legacy.append(detail.querySelector('.modalTop'),$('#detailTitle'),detail.querySelector('.detailTabs'),$('#detailPanel'));

  const header=document.createElement('div');
  header.className='ideaDocumentHeader';
  const back=document.createElement('button');
  back.type='button';back.className='quiet ideaBackButton';back.textContent='← Tilbage';
  const titleLabel=document.createElement('label');
  titleLabel.htmlFor='videoDocumentTitle';titleLabel.className='visuallyHidden';titleLabel.textContent='Titel';
  const title=document.createElement('input');
  title.id='videoDocumentTitle';title.maxLength=100;title.placeholder='Videoens titel';
  header.append(back,titleLabel,title,close);

  const toolbar=document.createElement('div');
  toolbar.className='ideaDocumentToolbar';
  $('#editBrief').hidden=true;
  const saveButton=actions.querySelector('button[type="submit"]');
  saveButton.textContent='Gem ændringer';
  if(returnToIdeas)actions.append(returnToIdeas);
  toolbar.append(channelLabel,dateLabel,actions);
  const paper=document.createElement('div');
  paper.className='ideaDocumentPage';
  const fields=['intro','concept'].map(field=>{
    const label=document.createElement('label');
    label.htmlFor='videoDocument'+field;
    label.className='ideaDocumentHeading';
    label.textContent=field==='intro'?'Intro':'Koncept';
    const input=document.createElement('div');
    input.id=label.htmlFor;
    StudioRichText.editable(input,label.textContent);
    paper.append(label,input);
    return input;
  });
  const error=document.createElement('p');
  error.id='videoDocumentError';error.setAttribute('role','alert');
  const sync=document.createElement('small');
  sync.className='videoDocumentSync';sync.setAttribute('role','status');
  form.replaceChildren(header,toolbar,status,notice,paper,error,sync);
  detail.replaceChildren(legacy,form);
  detail.removeAttribute('aria-labelledby');detail.setAttribute('aria-label','Videodokument');
  const tools=StudioRichText.toolbar(detail,fields,toolbar,'videoDocument');
  let timer=null,dirty=false;

  function capture(){
    const video=videos.find(item=>item.id===detailVideoId);
    if(!video)return false;
    const intro=StudioRichText.read(fields[0]),concept=StudioRichText.read(fields[1]);
    if([intro,concept].some(field=>field.text.length>20000||field.html.length>100000)){
      error.textContent='Brug højst 20.000 tegn pr. felt, eller ryd noget af formateringen.';
      return false;
    }
    error.textContent='';
    video.title=title.value;
    video.intro=intro.text;video.concept=concept.text;
    video.richText={...video.richText,intro,concept};
    $('#detailTitle').textContent=video.title||'Video uden titel';
    return true;
  }
  function flush(){
    clearTimeout(timer);
    if(dirty){dirty=false;save()}
  }
  function markChanged(){
    if(!capture())return;
    dirty=true;clearTimeout(timer);timer=setTimeout(flush,600);
  }
  function populate(){
    const video=videos.find(item=>item.id===detailVideoId);
    if(!video)return;
    clearTimeout(timer);dirty=false;error.textContent='';
    title.value=video.title||'';
    StudioRichText.show(fields[0],video,'intro');
    StudioRichText.show(fields[1],video,'concept');
    tools.reset();
    sync.textContent=$('#syncStatus').textContent;
  }
  title.oninput=markChanged;
  title.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();fields[0].focus()}};
  for(const field of fields){field.addEventListener('input',markChanged);field.addEventListener('blur',flush)}
  title.addEventListener('blur',flush);
  back.onclick=()=>{if(capture()){flush();detail.close();render()}};
  close.onclick=()=>back.click();
  detail.addEventListener('cancel',event=>{if(!capture())event.preventDefault();else flush()});
  detail.addEventListener('close',flush);
  toolbar.addEventListener('click',flush,true);
  form.addEventListener('submit',event=>{
    if(!capture()){event.preventDefault();event.stopImmediatePropagation();return}
    flush();
  },true);
  new MutationObserver(()=>{sync.textContent=$('#syncStatus').textContent}).observe($('#syncStatus'),{childList:true,characterData:true,subtree:true});
  const previousOpen=openVideoDetail;
  openVideoDetail=function(id){previousOpen(id);populate();title.focus()};
  const previousTab=renderDetailTab;
  renderDetailTab=function(){previousTab();if(detail.open)populate()};
})();
