let videoQuery='',videoChannel='';
let originalLocalWorkspace=null;try{originalLocalWorkspace=localStorage.getItem('creator-studio-v1')}catch{}
let workspaceReady=false,workspaceRole=null;
let activeProfile=null;try{const p=localStorage.getItem('creator-profile')||sessionStorage.getItem('creator-profile');if(['mads','patrick'].includes(p))activeProfile=p}catch{}
const isManager=()=>activeProfile==='patrick';
const channels=['MadsTwiiz','MadsTwiiz2nd','Bare Mads','Mads Gaming'];const channelLabel=v=>channels.includes(v.channel)?v.channel:'Kanal ikke valgt';
const $=s=>document.querySelector(s), localDay=(d=new Date())=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10), today=localDay();let calendarMonth=today.slice(0,7),day=today,view='week',filter='all',editing=null;const names=['Optag','Rediger','Thumbnail'],icons=['◉','✂','▧'];let videos;try{videos=JSON.parse(localStorage.getItem('creator-studio-v1'))}catch{}if(!Array.isArray(videos))videos=[{id:crypto.randomUUID(),title:'Jeg prøver en ny morgenrutine i 7 dage',dates:[today,today,today],done:[false,false,false]},{id:crypto.randomUUID(),title:'En dag bag kameraet',dates:[today,today,localDay(new Date(Date.now()+86400000))],done:[false,false,false]},{id:crypto.randomUUID(),title:'Mine favoritter lige nu',dates:[localDay(new Date(Date.now()-86400000)),today,today],done:[true,false,false]}];const deletedVideos=videos.filter(v=>v.deletedAt);videos=videos.filter(v=>!v.deletedAt);const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));function save(){try{localStorage.setItem('creator-studio-v1',JSON.stringify([...videos,...deletedVideos]))}catch{toast('Browseren kunne ikke gemme ændringerne.')}}function shortDate(s){return new Date(s+'T12:00:00').toLocaleDateString('da-DK',{day:'numeric',month:'short'})}
function releaseDateWindow(anchor=localDay(new Date())){const start=new Date(anchor+'T12:00:00'),end=new Date(start);end.setDate(end.getDate()+((7-end.getDay())%7)+7);const dates=[];for(const d=new Date(start);d<=end;d.setDate(d.getDate()+1))dates.push(localDay(d));return {min:anchor,max:localDay(end),dates}}
function briefReleaseWindow(anchor=localDay(new Date())){const start=new Date(anchor+'T12:00:00'),dates=[];for(let i=0;i<=14;i++){const d=new Date(start);d.setDate(d.getDate()+i);dates.push(localDay(d))}return {min:anchor,max:dates.at(-1),dates}}
function configureReleaseDate(value,field=$('#detailDate'),range=releaseDateWindow()){field.innerHTML='<option value="">Ikke planlagt</option>'+range.dates.map(date=>'<option value="'+date+'">'+new Date(date+'T12:00:00').toLocaleDateString('da-DK',{weekday:'short',day:'numeric',month:'short'})+(date===range.min?' · I dag':'')+'</option>').join('');if(value&&!range.dates.includes(value)){const option=document.createElement('option');option.value=value;option.textContent=shortDate(value)+' · nuværende dato';option.disabled=true;field.append(option)}field.value=value||''}
function progressMood(percent){const p=Math.max(0,Math.min(100,percent));return {color:'hsl('+Math.round(p*1.35)+' 78% 52%)',stage:p===0?0:p===100?5:1+Math.min(3,Math.floor(p/25))}}
function dragEdgeSpeed(position,size){const edge=Math.min(110,size/4);if(position<edge)return -Math.min(900,Math.max(0,(edge-position)/edge)*900);if(position>size-edge)return Math.min(900,Math.max(0,(position-(size-edge))/edge)*900);return 0}
function plannedDate(v,i){if(v.inIdeas||v.archived)return null;return v.plannedDates?.[i]||null}
function weekDates(anchor){const d=new Date(anchor+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);return Array.from({length:7},(_,i)=>{const date=new Date(d);date.setDate(d.getDate()+i);return localDay(date)})}
function inWeek(value,anchor=day){if(!value)return false;const dates=weekDates(anchor);return value>=dates[0]&&value<=dates[6]}
function inTaskView(v,i){if(v.inIdeas)return false;return view==='videos'||(view==='week'?inWeek(v.publishDate):plannedDate(v,i)===day)}
function followCapyMood(delay=0){
 const caption=$('#capyCaption'),previous=caption.dataset.stage;
 if(!['today','week'].includes(view))return;
 queueMicrotask(()=>{
  const stage=caption.dataset.stage;
  if(['today','week'].includes(view)&&previous!=='5'&&stage==='5'){
   showDayParty(view);
  }else if(stage!==previous)StudioAudio.mood(Number(stage),delay);
 });
}
function toggleVideoStep(v,i){v.done[i]=!v.done[i];if(v.done.every(Boolean))v.lastCompletedStep=i;else delete v.lastCompletedStep}
function reopenVideo(v){if(!v.done.every(Boolean))return null;const i=[0,1,2].includes(v.lastCompletedStep)?v.lastCompletedStep:2;v.done[i]=false;delete v.lastCompletedStep;return i}
function matchesFilter(v,i){return filter==='all'||(filter==='done'?v.done[i]:!v.done[i])}
function byReleaseDate(a,b){return (a.publishDate||'9999-12-31').localeCompare(b.publishDate||'9999-12-31')}

const dayTaskPicker=$('#dayTaskPicker');
let taskPickerDate;
function openDayTaskPicker(){
  if(view!=='today'||isManager())return;
  taskPickerDate=day;
  $('#dayTaskDate').textContent=new Date(day+'T12:00:00').toLocaleDateString('da-DK',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const candidates=videos.filter(v=>!v.inIdeas&&!v.archived&&v.done.some((done,i)=>!done&&plannedDate(v,i)!==taskPickerDate));
  const groups=[
    ['Planlagte udgivelser',candidates.filter(v=>!v.inVideoBank&&v.publishDate).sort(byReleaseDate)],
    ['Videobanken',candidates.filter(v=>v.inVideoBank)],
    ['YT Shorts/Tiktoks',candidates.filter(v=>v.inShorts)],
    ['Ikke placeret',candidates.filter(v=>!v.inShorts&&!v.inVideoBank&&!v.publishDate)],
  ];
  $('#dayTaskChoices').innerHTML=groups.map(([label,items])=>`
    <section class="dayTaskGroup">
      <h3>${label}</h3>
      ${items.length?items.map(v=>`
        <fieldset class="dayTaskVideo">
          <legend>${escape(v.title||'Video uden titel')}</legend>
          <p>${channelMark(channelLabel(v))}${v.publishDate?' · Udgives '+shortDate(v.publishDate):''}</p>
          <div class="dayTaskOptions">${names.map((name,i)=>{
            const date=plannedDate(v,i);
            if(v.done[i])return '';
            const alreadyPlanned=date===taskPickerDate;
            return `<label><input type="checkbox" name="task" value="${escape(v.id)}" data-index="${i}" ${alreadyPlanned?'checked disabled':''}>
              ${name}${date?` <small>${alreadyPlanned?'På dagsplanen':'Flyt fra '+shortDate(date)}</small>`:''}</label>`;
          }).join('')}</div>
        </fieldset>`).join(''):'<p class="dayTaskEmpty">Ingen opgaver at vælge her.</p>'}
    </section>`).join('');
  $('#addDayTasks').disabled=true;
  dayTaskPicker.showModal();
}
const selectedDayTasks=()=>$('#dayTaskChoices').querySelectorAll('input:checked:not(:disabled)');
$('#chooseTasksMore').onclick=openDayTaskPicker;
$('#closeDayTaskPicker').onclick=()=>dayTaskPicker.close();
$('#dayTaskChoices').onchange=()=>{$('#addDayTasks').disabled=!selectedDayTasks().length};
$('#dayTaskForm').onsubmit=e=>{
  e.preventDefault();
  if(view!=='today'||isManager())return;
  let count=0;
  for(const input of selectedDayTasks()){
    const video=videos.find(v=>v.id===input.value);
    const index=Number(input.dataset.index);
    if(!video||video.inIdeas||video.archived||video.done[index]||plannedDate(video,index)===taskPickerDate)continue;
    video.plannedDates||=[null,null,null];
    video.plannedDates[index]=taskPickerDate;
    count++;
  }
  if(!count)return;
  save();
  dayTaskPicker.close();
  if(filter==='done')filter='open';
  render();
  ($('#chooseTasksMore').hidden?$('#chooseTasks'):$('#chooseTasksMore'))?.focus();
  toast(`${count} ${count===1?'opgave tilføjet':'opgaver tilføjet'} til ${shortDate(taskPickerDate)} ✓`);
};
function render(){
 $('#day').value=day;
 const tasks=videos.filter(v=>!v.inIdeas).flatMap(v=>v.done.map((done,i)=>({v,i,done}))).filter(t=>view==='week'?inTaskView(t.v,t.i):plannedDate(t.v,t.i)===day),done=tasks.filter(t=>t.done).length,pct=tasks.length?(done===tasks.length?100:Math.min(99,Math.round(done/tasks.length*100))):0;
 $('#dateLabel').textContent=new Date(day+'T12:00:00').toLocaleDateString('da-DK',{weekday:'long',day:'numeric',month:'long'});
 $('#title').textContent=view==='today'?'Min dag':view==='week'?'Min uge':'Alle videoer';
 $('#subtitle').textContent='';
 $('#heroTitle').textContent=tasks.length&&done===tasks.length?'Alt i kassen. Godt arbejde!':done?'Du er godt i gang.':view==='week'?'Hvad vil du nå i denne uge?':'Hvad vil du nå i dag?';
 $('#heroSub').textContent=tasks.length?`${tasks.length-done} ${tasks.length-done===1?'opgave':'opgaver'} tilbage i din plan.`:'';
 const mood=progressMood(pct);$('.hero').style.setProperty('--progress-color',mood.color);$('#capyMood').style.backgroundPosition=((mood.stage%3)*50)+'% '+(Math.floor(mood.stage/3)*100)+'%';$('#capyMood').setAttribute('aria-label',['Rasende capybara','Sur capybara','Fokuseret capybara','Optimistisk capybara','Glad capybara','Jublende capybara'][mood.stage]);$('#capyCaption').dataset.stage=String(mood.stage);$('#capyCaption').textContent=['Kom så!','Vi er i gang','Godt på vej','Det lysner!','Næsten i mål!','Alt er klaret!'][mood.stage];$('#progress').setAttribute('role','progressbar');$('#progress').setAttribute('aria-valuenow',String(pct));$('#progress').setAttribute('aria-valuemin','0');$('#progress').setAttribute('aria-valuemax','100');$('#progress').style.width=pct+'%';$('#ring').style.setProperty('--pct',pct+'%');$('#percent').innerHTML=pct+'<span>%</span>';$('#progressText').textContent=`${done} af ${tasks.length} opgaver klaret`;
 $('#navcount').textContent=videos.filter(v=>!v.inIdeas).reduce((n,v)=>n+v.done.filter((d,i)=>!d&&plannedDate(v,i)===day).length,0);$('#allCount').textContent=['today','week'].includes(view)?tasks.length:videos.filter(v=>!v.inIdeas).length*3;$('.hero .eyebrow').textContent=view==='week'?'UGENS FREMSKRIDT':'DAGENS FREMSKRIDT';$('#today').textContent=view==='week'?'Denne uge':'I dag';$('#prev').setAttribute('aria-label',view==='week'?'Forrige uge':'Forrige dag');$('#next').setAttribute('aria-label',view==='week'?'Næste uge':'Næste dag');
 $('.hero').hidden=!['today','week'].includes(view);$('.toolbar').style.display=['today','week'].includes(view)?'flex':'none';
 $('.toolbar .tabs').hidden=view==='week';$('#videoLibraryControls').hidden=view!=='videos';$('#listTitle').textContent=view==='today'?'Dagens opgaver':view==='week'?'Ugens videoer':'';
 const search=videoQuery.trim().toLocaleLowerCase('da');
 if(view==='videos'){
   $('#videoChannelFilters').innerHTML=channels.map(channel=>`<button type="button" data-library-channel="${escape(channel)}" aria-pressed="${!search&&channel===videoChannel}">${channelMark(channel)}</button>`).join('');
 }
 const shown=videos.filter(v=>{
   if(v.inIdeas)return false;
   if(view!=='videos')return v.done.some((_,i)=>inTaskView(v,i)&&matchesFilter(v,i));
   if(!search)return !videoChannel||v.channel===videoChannel;
   return [v.title||'Video uden titel',channelLabel(v)].some(value=>value.toLocaleLowerCase('da').includes(search));
 });
 if(view==='week'||view==='today')shown.sort(byReleaseDate);
 $('#listMeta').textContent=shown.length+' '+(shown.length===1?'video':'videoer');
 $('#chooseTasksMore').hidden=view!=='today'||isManager()||!shown.length;
 const videoCard=(v,n)=>`<article class="video"><div class="videoHead"><div class="videoIcon">${['▶','◈','▥'][n%3]}</div><div class="videoName"><h3>${escape(v.title||'Video uden titel')}</h3><span class="channelTag">${channelMark(channelLabel(v))}</span><small>${v.done.filter(Boolean).length} af 3 trin klaret${v.publishDate?' · Udgives '+shortDate(v.publishDate):''}</small></div><span class="badge">${v.done.every(Boolean)?'✓ Klar til upload':v.done.some(Boolean)?'I gang':'Planlagt'}</span><button class="edit" data-edit="${v.id}" aria-label="Rediger video">⋯</button></div><div class="steps">${names.map((name,i)=>({name,i})).filter(({i})=>inTaskView(v,i)&&matchesFilter(v,i)).map(({name,i})=>`<div class="taskCell"><button class="step ${v.done[i]?'done':''} scheduled" data-id="${v.id}" data-step="${i}" ${isManager()?'disabled':''} aria-pressed="${v.done[i]}" aria-label="${name}: ${escape(v.title||'Video uden titel')}"><span class="check">${v.done[i]?'✓':''}</span><span><span class="stepName">${icons[i]} ${name}</span><small>${plannedDate(v,i)?'Planlagt '+(plannedDate(v,i)===today?'i dag':shortDate(plannedDate(v,i))):'Ikke på dagsplanen'}</small></span></button>${(view==='week'?inWeek(plannedDate(v,i)):plannedDate(v,i)===day)?`<button class="planTask removeTask" data-plan="remove" data-id="${v.id}" data-index="${i}" aria-label="Fjern ${name}: ${escape(v.title||'Video uden titel')} fra dagsplanen">− Fjern fra dagen</button>`:!v.done[i]?`<button class="planTask" data-plan="add" data-id="${v.id}" data-index="${i}" aria-label="Tilføj ${name}: ${escape(v.title||'Video uden titel')} til dagsplanen">＋ ${plannedDate(v,i)?'Flyt til':'Tilføj til'} ${day===today?(isManager()?'i dag':'Min dag'):shortDate(day)}</button>`:''}</div>`).join('')}</div></article>`;
 const currentDate=localDay(new Date());
 const libraryCard=v=>`<article class="video libraryVideoCard"><div class="videoHead"><div class="videoName"><h3><button type="button" class="libraryOpen">${escape(v.title||'Video uden titel')}</button></h3><div class="libraryChannel">${channelMark(channelLabel(v))}</div>${v.publishDate?`<small>Udgivelsesdato · ${shortDate(v.publishDate)}</small>`:''}</div><span class="badge">${v.archived||v.publishDate && v.publishDate<=currentDate?'Uploadet':'Ikke uploadet'}</span><div class="libraryCardActions"><button type="button" class="quiet libraryCopy" data-copy-video="${v.id}">Kopiér</button><button type="button" class="edit" data-edit="${v.id}" aria-label="Flere indstillinger">⋯</button></div></div></article>`;
 const renderCards=items=>items.map(view==='videos'?libraryCard:videoCard).join('');
 const cards=renderCards(shown);
 const grouped=view==='videos' && cards ? '<div class="videoLibraryGrid">'+cards+'</div>' : cards;
 $('#list').innerHTML=grouped||`<div class="empty">✦<br>${view==='week'?'Ingen videoer eller opgaver i denne uge.':view==='today'?(filter==='all'?'Din dagsplan er tom.':filter==='done'?'Ingen færdige opgaver i denne dagsplan endnu.':'Ingen manglende opgaver i denne dagsplan.'):(search?'Ingen videoer matcher din søgning.':videoChannel?'Ingen videoer på denne kanal.':'Ingen videoer endnu.')}${view==='today'&&!isManager()?'<br><button type="button" class="primary" id="chooseTasks">Vælg opgaver →</button>':''}</div>`;
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('selected',b.dataset.filter===filter));
}
let toastTimer;function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2600)}function celebrate(el,full){if(!matchMedia('(prefers-reduced-motion: reduce)').matches){const r=el.getBoundingClientRect();for(let i=0;i<(full?50:20);i++){const e=document.createElement('i');e.className='confetti';e.style.cssText=`left:${r.left+r.width/2}px;top:${r.top+r.height/2}px;background:${['#f04756','#ff9ca5','#b62838','#f3e1e5'][i%4]};--x:${(Math.random()-.5)*350}px;--y:${(Math.random()-.7)*300}px`;document.body.append(e);setTimeout(()=>e.remove(),950)}}StudioAudio.complete(full)}$('#list').onclick=e=>{if(isManager()&&e.target.closest('[data-step]'))return;if(e.target.closest('#chooseTasks')){openDayTaskPicker();return}const plan=e.target.closest('[data-plan]');if(plan){const v=videos.find(v=>v.id===plan.dataset.id),i=Number(plan.dataset.index);if(!v)return;setTaskPlan(v,i,plan.dataset.plan==='add'?day:null);return}const edit=e.target.closest('[data-edit]');if(edit){openModal(videos.find(v=>v.id===edit.dataset.edit));return}const b=e.target.closest('[data-step]');if(!b)return;const v=videos.find(v=>v.id===b.dataset.id),i=+b.dataset.step;toggleVideoStep(v,i);followCapyMood(v.done[i]?(v.done.every(Boolean)?0.69:0.28):0);if(v.done[i]){celebrate(b,v.done.every(Boolean));toast(v.done.every(Boolean)?'✦ Alle tre trin klaret. Videoen er i mål!':['Sådan! Ét skridt tættere på. ✨','Yes! Det er god fremdrift. ✦','I kassen. Godt arbejde! ✓'][Math.floor(Math.random()*3)])}save();render()};function openModal(v){$('#removeRelease').hidden=!v?.publishDate;$('#deleteVideo').hidden=!v;$('#deleteConfirm').hidden=true;$('#saveVideo').hidden=false;editing=v?.id||null;$('#modalTitle').textContent=v?'Din videoplan':'Hvad skal du skabe?';$('#videoTitle').value=v?.title||'';$('#videoChannel').value=channels.includes(v?.channel)?v.channel:'';$('#publishDate').value=v?(v.publishDate||''):(view==='calendar'?day:'');$('#modal').showModal();$('#videoTitle').focus()}$('#newVideo').onclick=()=>openModal();$('#close').onclick=()=>$('#modal').close();$('#modal').onclick=e=>{if(e.target===$('#modal')){const r=$('#modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#modal').close()}};$('#form').onsubmit=e=>{e.preventDefault();const title=$('#videoTitle').value.trim();if(!title){$('#videoTitle').focus();return}const dates=editing?[...videos.find(v=>v.id===editing).dates]:[day,day,day];const publishDate=$('#publishDate').value;const channel=$('#videoChannel').value;if(!channels.includes(channel)){$('#videoChannel').focus();return}if(editing){Object.assign(videos.find(v=>v.id===editing),{title,dates,publishDate,channel})}else{videos.unshift({id:crypto.randomUUID(),title,dates,publishDate,channel,done:[false,false,false]})}save();$('#modal').close();render();toast('Din videoplan er gemt ✓')};document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;if(view==='videos'||view==='today')filter='open';render()});document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render()});$('#day').onchange=e=>{if(e.target.value){day=e.target.value;render()}};function shift(n){const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+n*(view==='week'?7:1));day=localDay(d);render()}$('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1);$('#today').onclick=()=>{day=today;render()};
const baseRender=render;render=function(){baseRender();const active=view==='calendar';$('#calendar').hidden=!active;$('#list').hidden=active;$('.sectionline').hidden=active;if(active){$('.hero').style.display='none';$('#title').textContent='Plads til de næste store idéer.';$('#subtitle').textContent='Planlæg dine udgivelser. Se vejen fra optagelse til upload.';renderCalendar()}else{$('.hero').style.display=['today','week'].includes(view)?'flex':'none'}};
function calendarEvents(){return videos.filter(v=>!v.inIdeas).flatMap(v=>[...v.done.map((_,i)=>({date:plannedDate(v,i),i})).filter(t=>t.date).map(({date,i})=>({date,label:names[i],title:v.title,channel:channelLabel(v),id:v.id,done:v.done[i],videoComplete:v.done.every(Boolean),kind:'task'})),...(v.publishDate?[{date:v.publishDate,label:'Udgivelse',title:v.title,channel:channelLabel(v),id:v.id,done:v.done.every(Boolean),videoComplete:v.done.every(Boolean),kind:'release'}]:[])])}
function renderCalendar(){const [y,m]=calendarMonth.split('-').map(Number),first=new Date(y,m-1,1,12),offset=(first.getDay()+6)%7,start=new Date(y,m-1,1-offset,12),events=calendarEvents(),releases=events.filter(e=>e.kind==='release'&&e.date>=today).sort((a,b)=>a.date.localeCompare(b.date)),selected=events.filter(e=>e.date===day);$('#calendar').innerHTML=`<div class="calendarTop"><div><span class="eyebrow">DIN UDGIVELSESPLAN</span><h2>${first.toLocaleDateString('da-DK',{month:'long',year:'numeric'})}</h2></div><div class="monthControls"><button data-month="-1" aria-label="Forrige måned">‹</button><button id="calToday">Denne måned</button><button data-month="1" aria-label="Næste måned">›</button><input type="month" id="monthPicker" aria-label="Vælg måned" value="${calendarMonth}"></div></div><div class="calendarLegend"><span>● Udgivelse</span><span>○ Produktion</span><span>✓ Trin klaret</span><span class="completeLegend">● Video færdig</span></div><div class="calendarScroll"><div class="calendarGrid">${['MAN','TIR','ONS','TOR','FRE','LØR','SØN'].map(d=>`<div class="weekday">${d}</div>`).join('')}${Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);const date=localDay(d),items=events.filter(e=>e.date===date);return `<div class="calDay ${d.getMonth()!==m-1?'outside':''} ${date===day?'selectedDay':''}"><button class="dayNumber ${date===today?'isToday':''}" data-day="${date}" aria-label="Vis ${date}">${d.getDate()}</button>${items.slice(0,3).map(e=>`<button class="calEvent ${e.kind} ${e.done?'completed':''} ${e.videoComplete?'videoComplete':''}" data-cal-edit="${e.id}" title="${escape(e.channel+' · '+e.label+': '+e.title)}"><span>${e.videoComplete?'✓':e.kind==='release'?'●':e.done?'✓':'○'} ${e.label}</span><b>${escape(e.title)}</b><small class="calendarChannel">${escape(e.channel)}</small></button>`).join('')}${items.length>3?`<button class="moreEvents" data-day="${date}">+${items.length-3} flere</button>`:''}</div>`}).join('')}</div></div><div class="calendarBottom"><section class="agenda"><div class="sectionline"><h3>${new Date(day+'T12:00:00').toLocaleDateString('da-DK',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</h3></div>${selected.map(e=>`<button class="agendaItem ${e.videoComplete?'videoComplete':''}" data-cal-edit="${e.id}"><span class="eventDot ${e.kind}"></span><span><b>${escape(e.title)}</b><small>${escape(e.channel)} · ${e.label}${e.done?' · Trin klaret':''}</small></span><span class="agendaArrow">↗</span></button>`).join('')||'<p class="muted">Ingen deadlines denne dag. Nye videoer oprettes i Min uge.</p>'}</section><section class="upcoming"><span class="eyebrow">KOMMENDE UDGIVELSER</span>${releases.slice(0,8).map(e=>`<button class="agendaItem ${e.videoComplete?'videoComplete':''}" data-cal-edit="${e.id}"><span class="releaseDate">${shortDate(e.date)}<small>${e.date.slice(0,4)}</small></span><span><b>${escape(e.title)}</b><small>${escape(e.channel)} · ${e.done?'Klar til upload':'Under produktion'}</small></span></button>`).join('')||'<p class="muted">Sæt en udgivelsesdato på en video, så dukker den op her.</p>'}</section></div>`}
$('#calendar').onclick=e=>{const edit=e.target.closest('[data-cal-edit]');if(edit){openVideoDetail(edit.dataset.calEdit);return}const date=e.target.closest('[data-day]');if(date){day=date.dataset.day;render();return}const month=e.target.closest('[data-month]');if(month){const [y,m]=calendarMonth.split('-').map(Number),d=new Date(y,m-1+Number(month.dataset.month),1,12);calendarMonth=localDay(d).slice(0,7);render();return}if(e.target.closest('#calToday')){calendarMonth=today.slice(0,7);day=today;render()}if(e.target.closest('#addOnDay'))openModal()};$('#calendar').onchange=e=>{if(e.target.id==='monthPicker'&&e.target.value){calendarMonth=e.target.value;render()}};save();render();
$('#deleteVideo').onclick=()=>{const v=videos.find(v=>v.id===editing);if(!v)return;$('#deleteQuestion').textContent='Vil du slette “'+v.title+'”?';$('#deleteConfirm').hidden=false;$('#deleteVideo').hidden=true;$('#saveVideo').hidden=true;$('#cancelDelete').focus()};
$('#cancelDelete').onclick=()=>{$('#deleteConfirm').hidden=true;$('#deleteVideo').hidden=false;$('#saveVideo').hidden=false;$('#deleteVideo').focus()};
$('#confirmDelete').onclick=()=>{const index=videos.findIndex(v=>v.id===editing);if(index<0)return;const [v]=videos.splice(index,1);v.deletedAt=new Date().toISOString();deletedVideos.push(v);save();editing=null;$('#modal').close();render();toast('Videoen er slettet.');};

const fullRender=render;render=function(){
 const creator=activeProfile==='mads';
 document.body.classList.toggle('madsStudio',creator);
 if(creator && ['analytics','reactions'].includes(view))view='week';
 if(isManager()&&!['week','videos','templates','ideas','reactions'].includes(view))view='week';fullRender();document.querySelectorAll('[data-view]').forEach(b=>b.hidden=creator&&['analytics','reactions'].includes(b.dataset.view)||isManager()&&!['week','videos','templates','ideas','reactions'].includes(b.dataset.view));if(isManager()&&view==='videos')$('#subtitle').textContent='Planlæg videoer og se status. Det er Mads, der krydser opgaverne af.';$('#switchProfile').textContent=(isManager()?'Patrick':activeProfile==='mads'?'Mads':'Vælg profil')+' · Skift profil';document.querySelectorAll('.profile .avatar').forEach(n=>n.textContent=isManager()?'P':'M');document.querySelectorAll('.profile>div').forEach(n=>n.innerHTML=isManager()?'Patrick<small>Manager</small>':'Mads<small>Creator mode: on</small>')};
function chooseProfile(profile){if(workspaceRole&&workspaceRole!=='admin'&&profile!==workspaceRole)return;if(!['mads','patrick'].includes(profile))return;activeProfile=profile;try{localStorage.setItem('creator-profile',profile)}catch{}view='week';filter='all';$('#profilePicker').close();render()}
function showProfiles(){$('#cancelProfile').hidden=!activeProfile;$('#profilePicker').showModal()}
$('#profilePicker').onclick=e=>{const b=e.target.closest('[data-profile]');if(b)chooseProfile(b.dataset.profile)};
$('#profilePicker').addEventListener('cancel',e=>{if(!activeProfile)e.preventDefault()});
$('#cancelProfile').onclick=()=>$('#profilePicker').close();$('#switchProfile').onclick=showProfiles;
$('#removeRelease').onclick=()=>{const v=videos.find(v=>v.id===editing);if(!v)return;v.publishDate='';save();$('#modal').close();render();toast('Udgivelsen er fjernet fra kalenderen. Videoen er bevaret.')};
render();

let focusState=FocusClock.create(),focusSound=true,focusAudio=null,focusImmersive=false;
const focusGoalMs=5*60*60*1000;
let focusDays={},focusStartedAt=null,focusPeriod='week',focusOffset=0,focusHistoryStamp='';
try{
  const saved=JSON.parse(localStorage.getItem('creator-focus-clock-v1'));
  if(FocusClock.valid(saved)){
    focusState=saved;
    if(saved.focusDays&&typeof saved.focusDays==='object'){
      focusDays=Object.fromEntries(Object.entries(saved.focusDays).filter(([date,ms])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(ms)&&ms>=0));
    }
    if(saved.running)focusStartedAt=Number.isFinite(saved.focusStartedAt)?saved.focusStartedAt:saved.deadline-saved.remaining;
  }
}catch{}
function saveFocus(){
  try{localStorage.setItem('creator-focus-clock-v1',JSON.stringify({...focusState,focusDays,focusStartedAt}))}catch{}
}
function addFocusTime(totals,start,end){
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return;
  while(start<end){
    const date=new Date(start);
    const midnight=new Date(date.getFullYear(),date.getMonth(),date.getDate()+1).getTime();
    const stop=Math.min(midnight,end);
    const key=localDay(date);
    totals[key]=(totals[key]||0)+stop-start;
    start=stop;
  }
}
function logFocusRun(now=Date.now()){
  if(!focusState.running)return;
  addFocusTime(focusDays,focusStartedAt,Math.min(now,focusState.deadline));
  focusStartedAt=null;
  focusHistoryStamp='';
}
function focusDuration(ms){
  const minutes=Math.floor(ms/60000);
  if(!minutes)return ms>0?'< 1 min':'0 min';
  return minutes>=60?Math.floor(minutes/60)+' t '+minutes%60+' min':minutes+' min';
}
function focusStreak(totals,today){
  const date=new Date(today.getFullYear(),today.getMonth(),today.getDate());
  if((totals[localDay(date)]||0)<focusGoalMs)date.setDate(date.getDate()-1);
  let count=0;
  while((totals[localDay(date)]||0)>=focusGoalMs){
    count++;
    date.setDate(date.getDate()-1);
  }
  return count;
}
function openFocusEdit(key){
  const now=Date.now(), totals={...focusDays};
  if(focusState.running)addFocusTime(totals,focusStartedAt,Math.min(now,focusState.deadline));
  const minutes=Math.min(1440,Math.floor((totals[key]||0)/60000));
  const form=$('#focusEditForm');
  form.dataset.date=key;
  $('#focusEditDate').textContent=shortDate(key);
  $('#focusEditHours').value=String(Math.floor(minutes/60));
  $('#focusEditMinutes').value=String(minutes%60);
  $('#focusEditError').textContent='';
  form.hidden=false;
  $('#focusEditHours').focus();
}
function saveFocusEdit(form){
  const key=form.dataset.date,now=Date.now();
  if(!key||key>localDay(new Date(now))||!form.reportValidity())return;
  const minutes=Number($('#focusEditHours').value)*60+Number($('#focusEditMinutes').value);
  if(minutes>1440){$('#focusEditError').textContent='Vælg højst 24 timer.';return}
  settleFocus();
  if(focusState.running){
    logFocusRun(now);
    focusStartedAt=now;
  }
  focusDays[key]=minutes*60000;
  focusHistoryStamp='';
  saveFocus();
  form.hidden=true;
  renderFocusHistory();
  toast('Fokustid gemt ✓');
}
function renderFocusHistory(){
  const panel=$('#focusHistory');
  if(!panel)return;
  const now=Date.now();
  const stamp=Math.floor(now/1000)+':'+focusPeriod+':'+focusOffset;
  if(stamp===focusHistoryStamp)return;
  focusHistoryStamp=stamp;
  const totals={...focusDays};
  if(focusState.running)addFocusTime(totals,focusStartedAt,Math.min(now,focusState.deadline));
  const current=new Date(now);
  const start=new Date(current.getFullYear(),current.getMonth(),current.getDate());
  const end=new Date(start);
  if(focusPeriod==='week'){
    start.setDate(start.getDate()-(start.getDay()+6)%7+7*focusOffset);
    end.setTime(start.getTime());
    end.setDate(start.getDate()+7);
  }else{
    start.setDate(1);
    start.setMonth(start.getMonth()+focusOffset);
    end.setTime(start.getTime());
    end.setMonth(start.getMonth()+1);
  }
  const rows=[];
  for(const date=new Date(start);date<end;date.setDate(date.getDate()+1)){
    const key=localDay(date);
    rows.push({date:new Date(date),key,ms:totals[key]||0});
  }
  const total=rows.reduce((sum,row)=>sum+row.ms,0);
  const activeDays=rows.filter(row=>row.ms>0).length;
  const label=focusPeriod==='week'?shortDate(rows[0].key)+' – '+shortDate(rows.at(-1).key)+' '+rows.at(-1).date.getFullYear():start.toLocaleDateString('da-DK',{month:'long',year:'numeric'});
  const todayKey=localDay(current);
  const todayTotal=totals[todayKey]||0;
  const streak=focusStreak(totals,current);
  $('#focusHistoryToday').textContent=focusDuration(todayTotal);
  $('#focusGoalProgress').value=Math.min(todayTotal,focusGoalMs);
  $('#focusGoalStatus').textContent=todayTotal>=focusGoalMs?'Dagens mål nået ✓':focusDuration(focusGoalMs-todayTotal)+' til dagens mål';
  $('#focusStreak').textContent=streak+' '+(streak===1?'dag':'dage')+' i træk';
  $('#focusHistoryPeriod').textContent=label;
  $('#focusHistoryTotal').textContent=focusDuration(total);
  $('#focusHistoryDays').textContent=activeDays+' af '+rows.length;
  $('#focusHistoryNext').disabled=focusOffset>=0;
  panel.querySelectorAll('[data-focus-period]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.focusPeriod===focusPeriod)));
  const rowMarkup=rows.map(row=>`<tr${row.key===localDay(current)?' class="isToday"':''}><th scope="row">${row.date.toLocaleDateString('da-DK',{weekday:'short',day:'numeric',month:'short'})}</th><td>${row.key>localDay(current)?'—':escape(focusDuration(row.ms))}${row.ms>=focusGoalMs?' ✓':''}</td><td>${row.key<=todayKey?`<button type="button" class="quiet" data-focus-edit="${row.key}" aria-label="Ret fokustid for ${row.key}">Ret</button>`:''}</td></tr>`).join('');
  const body=$('#focusHistoryRows');
  if(body.dataset.markup!==rowMarkup){body.innerHTML=rowMarkup;body.dataset.markup=rowMarkup}
}

function focusChime(){if(!focusSound||!focusAudio)return;try{[523.25,659.25,783.99,1046.5].forEach((f,i)=>{const osc=focusAudio.createOscillator(),gain=focusAudio.createGain(),at=focusAudio.currentTime+i*.15;osc.type='sine';osc.frequency.value=f;osc.connect(gain);gain.connect(focusAudio.destination);gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.1,at+.025);gain.gain.exponentialRampToValueAtTime(.001,at+.8);osc.start(at);osc.stop(at+.85)})}catch{}}
function prepareFocusAudio(){if(!focusSound)return;try{focusAudio=focusAudio||new(window.AudioContext||window.webkitAudioContext)();focusAudio.resume()}catch{}}
function settleFocus(){const next=FocusClock.tick(focusState);if(next!==focusState){logFocusRun();focusState=next;saveFocus();if(activeProfile==='mads'){focusChime();toast('✦ Fokus-session klaret. Godt arbejde!');if(view==='timer'){$('#focusTimer').classList.add('focusFinished');setTimeout(()=>$('#focusTimer').classList.remove('focusFinished'),1800)}}}}
function renderFocus(){const marks=Array.from({length:60},(_,i)=>{const a=i*Math.PI/30,x=Math.sin(a),y=-Math.cos(a),inner=i%5===0?163:167;return `<line x1="${180+x*inner}" y1="${180+y*inner}" x2="${180+x*171}" y2="${180+y*171}" class="${i%5===0?'major':''}"/>`}).join('');$('#focusTimer').innerHTML=`<div class="focusTop"><span class="focusEyebrow">◌ FOCUS MODE</span><div><button class="focusIcon" id="focusAudio" aria-pressed="${focusSound}">${focusSound?'♫ Lyd til':'♫ Lyd fra'}</button><button class="focusIcon" id="focusExpand" aria-pressed="${focusImmersive}">${focusImmersive?'↙ Tilbage':'↗ Kun fokus'}</button></div></div><div class="focusStage"><div class="focusHalo"></div><div class="focusDial"><svg viewBox="0 0 360 360" aria-hidden="true"><g class="focusTicks">${marks}</g><circle class="focusTrack" cx="180" cy="180" r="145"/><circle class="focusArc" id="focusArc" cx="180" cy="180" r="145" pathLength="100" stroke-dasharray="100"/></svg><div class="focusCenter"><span class="focusMode" id="focusMode">KLAR TIL FOKUS</span><strong id="focusTime" role="timer" aria-live="off">25:00</strong><span class="focusCaption" id="focusCaption">MINUTTER TIL DIG OG DIT ARBEJDE</span></div></div></div><div class="focusSettings"><div class="focusPresets">${[15,25,45,60].map(n=>`<button data-focus-minutes="${n}">${n} min</button>`).join('')}</div><label class="focusCustom">Din tid<input type="number" id="focusMinutes" min="1" max="240" step="1" value="${Math.round(focusState.duration/60000)}" inputmode="numeric" aria-label="Antal minutter"><span>min</span></label></div><div class="focusActions"><button id="focusReset" class="focusReset" aria-label="Nulstil timer">↺</button><button id="focusStart" class="focusStart">▶ Start fokus</button><span class="focusSpacer"></span></div><p id="focusFeedback" class="focusFeedback" role="status"></p><div class="focusBottom"><span class="focusDot"></span><span id="focusBottomLabel">FIND DIT TEMPO</span></div><section id="focusHistory" class="focusHistory" aria-labelledby="focusHistoryTitle"><h2 id="focusHistoryTitle">Dit fokusoverblik</h2><div class="focusHistorySummary"><div><span>Fokustid i dag</span><strong id="focusHistoryToday"></strong><button type="button" class="quiet" id="focusEditToday">Ret dagens tid</button></div><div><span>Fokustid i perioden</span><strong id="focusHistoryTotal"></strong></div><div><span>Dage med fokus</span><strong id="focusHistoryDays"></strong></div></div><div class="focusGoal"><strong>Dagligt mål · 5 timer</strong><strong id="focusStreak"></strong><progress id="focusGoalProgress" max="18000000" value="0" aria-label="Fremskridt mod dagens mål"></progress><span id="focusGoalStatus"></span></div><form id="focusEditForm" hidden><strong>Ret fokustid · <span id="focusEditDate"></span></strong><div><label>Timer<input id="focusEditHours" type="number" required min="0" max="24" step="1"></label><label>Minutter<input id="focusEditMinutes" type="number" required min="0" max="59" step="1"></label></div><button type="submit" class="primary">Gem tid</button><button type="button" class="quiet" id="focusEditCancel">Annuller</button><p id="focusEditError" role="alert"></p></form><div class="focusHistoryControls"><div role="group" aria-label="Periode"><button type="button" data-focus-period="week">Uge</button><button type="button" data-focus-period="month">Måned</button></div><div><button type="button" id="focusHistoryPrev" aria-label="Forrige periode">‹</button><strong id="focusHistoryPeriod"></strong><button type="button" id="focusHistoryNext" aria-label="Næste periode">›</button></div></div><table><thead><tr><th scope="col">Dag</th><th scope="col">Fokustid</th><th scope="col"><span class="focusEditColumn">Ret tid</span></th></tr></thead><tbody id="focusHistoryRows"></tbody></table><p>Timeren registrerer fokustid automatisk. Du kan også rette tiden manuelt. Historikken gemmes i denne browser.</p></section>`;$('#focusEditForm').onsubmit=e=>{e.preventDefault();saveFocusEdit(e.currentTarget)};focusHistoryStamp='';updateFocus()}
function updateFocus(){if(!$('#focusTime'))return;renderFocusHistory();const remaining=FocusClock.remaining(focusState),seconds=Math.ceil(remaining/1000),minutes=Math.floor(seconds/60),fraction=Math.max(0,Math.min(1,remaining/focusState.duration));$('#focusTime').textContent=String(minutes).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');$('#focusArc').style.strokeDashoffset=String((1-fraction)*100);$('#focusMode').textContent=focusState.completed?'SESSION KLARET':focusState.running?'DU ER I FOKUS':remaining<focusState.duration?'PÅ PAUSE':'KLAR TIL FOKUS';$('#focusCaption').textContent=focusState.completed?'GODT ARBEJDE. TRÆK VEJRET.':'MINUTTER TIL DIG OG DIT ARBEJDE';$('#focusStart').textContent=focusState.completed?'↻ En runde mere':focusState.running?'Ⅱ Pause':remaining<focusState.duration?'▶ Fortsæt':'▶ Start fokus';$('#focusMinutes').disabled=focusState.running;document.querySelectorAll('[data-focus-minutes]').forEach(b=>{b.disabled=focusState.running;b.classList.toggle('selected',Number(b.dataset.focusMinutes)*60000===focusState.duration)});$('#focusTimer').classList.toggle('isRunning',focusState.running);$('#focusTimer').classList.toggle('isComplete',focusState.completed);$('#focusBottomLabel').textContent=focusState.completed?'DU GJORDE PLADS TIL FREMSKRIDT':focusState.running?'ÉN TING. FULDT FOKUS.':remaining<focusState.duration?'TAG DEN TID, DU HAR BRUG FOR':'FIND DIT TEMPO';const badge=document.querySelector('[data-view="timer"] span');if(badge)badge.textContent=focusState.running?'Fokus · '+$('#focusTime').textContent:'Fokustimer'}
function setFocusMinutes(value){const min=Number(value);if(!Number.isInteger(min)||min<1||min>240){$('#focusFeedback').textContent='Vælg mellem 1 og 240 hele minutter.';return false}if(focusState.running)return false;focusState=FocusClock.create(min);saveFocus();$('#focusMinutes').value=String(min);$('#focusFeedback').textContent='';updateFocus();return true}
$('#focusTimer').onchange=e=>{if(e.target.id==='focusMinutes'&&activeProfile==='mads')setFocusMinutes(e.target.value)};
$('#focusTimer').onclick=e=>{if(activeProfile!=='mads')return;
  const editDay=e.target.closest('[data-focus-edit]');
  if(editDay){openFocusEdit(editDay.dataset.focusEdit);return}
  if(e.target.closest('#focusEditToday')){openFocusEdit(localDay());return}
  if(e.target.closest('#focusEditCancel')){$('#focusEditForm').hidden=true;return}
  const period=e.target.closest('[data-focus-period]');
  if(period){focusPeriod=period.dataset.focusPeriod;focusOffset=0;renderFocusHistory();return}
  if(e.target.closest('#focusHistoryPrev')){focusOffset--;renderFocusHistory();return}
  if(e.target.closest('#focusHistoryNext')){focusOffset=Math.min(0,focusOffset+1);renderFocusHistory();return}
  const preset=e.target.closest('[data-focus-minutes]');if(preset){setFocusMinutes(preset.dataset.focusMinutes);return}if(e.target.closest('#focusStart')){settleFocus();if(focusState.running){const now=Date.now();logFocusRun(now);focusState=FocusClock.pause(focusState,now)}else{if(!$('#focusMinutes').checkValidity()){$('#focusFeedback').textContent='Vælg mellem 1 og 240 hele minutter.';return}prepareFocusAudio();focusStartedAt=Date.now();focusHistoryStamp='';focusState=FocusClock.start(focusState,focusStartedAt)}saveFocus();updateFocus();return}if(e.target.closest('#focusReset')){logFocusRun();focusState=FocusClock.reset(focusState);saveFocus();$('#focusFeedback').textContent='';updateFocus()}if(e.target.closest('#focusAudio')){focusSound=!focusSound;if(focusSound)prepareFocusAudio();$('#focusAudio').textContent=focusSound?'♫ Lyd til':'♫ Lyd fra';$('#focusAudio').setAttribute('aria-pressed',String(focusSound))}if(e.target.closest('#focusExpand')){focusImmersive=!focusImmersive;document.body.classList.toggle('focusImmersive',focusImmersive);$('#focusExpand').textContent=focusImmersive?'↙ Tilbage':'↗ Kun fokus';$('#focusExpand').setAttribute('aria-pressed',String(focusImmersive))}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focusImmersive){focusImmersive=false;document.body.classList.remove('focusImmersive');if(view==='timer')renderFocus()}});
const beforeFocusRender=render;render=function(){beforeFocusRender();const active=view==='timer'&&activeProfile==='mads';$('#focusTimer').hidden=!active;$('#newVideo').hidden=active;if(!active){focusImmersive=false;document.body.classList.remove('focusImmersive');return}$('#calendar').hidden=true;$('#list').hidden=true;document.querySelectorAll('main>.sectionline').forEach(n=>n.hidden=true);$('.hero').hidden=true;$('.toolbar').style.display='none';$('#title').textContent='Tid til fordybelse.';$('#subtitle').textContent='';settleFocus();renderFocus()};
setInterval(()=>{settleFocus();if(view==='timer'&&activeProfile==='mads')updateFocus()},250);document.addEventListener('visibilitychange',()=>{settleFocus();if(view==='timer'&&activeProfile==='mads')updateFocus()});render();

let syncShadow=new Map(),syncVersions=new Map(),syncQueue=[],syncWorking=false,syncUser=null;
function normalizedVideo(v){return {id:v.id,title:v.title,intro:v.intro||'',concept:v.concept||'',channel:v.channel||null,dates:v.dates,done:v.done,...(v.archived?{archived:true}:{}),...(v.richText?{richText:v.richText}:{}),...(v.recordingRows?{recordingRows:v.recordingRows}:{}),publishDate:v.publishDate||'',inVideoBank:Boolean(v.inVideoBank),...(v.inShorts?{inShorts:true}:{}),...(v.inIdeas?{inIdeas:true}:{}),...(v.ideaParentId?{ideaParentId:v.ideaParentId}:{}),...([0,1,2].includes(v.lastCompletedStep)?{lastCompletedStep:v.lastCompletedStep}:{}),plannedDates:v.plannedDates||[null,null,null],...(v.deletedAt?{deletedAt:v.deletedAt}:{})}}
function signature(v){return JSON.stringify(normalizedVideo(v))}
function allLocalVideos(){return [...videos,...deletedVideos]}
function persistQueue(){try{localStorage.setItem('creator-sync-pending-v1',JSON.stringify({email:syncUser,operations:syncQueue}))}catch{}}
function setSyncStatus(text,error=false){if($('#videoDetail').open&&$('#detailNotice').dataset.statusSave==='true')$('#detailNotice').textContent=text==='Synkroniseret'?'Status gemt automatisk ✓':text==='Gemmer…'?'Gemmer status…':text;$('#syncStatus').textContent=text;$('#syncStatus').classList.toggle('syncError',error)}
function applyShared(snapshot){videos=snapshot.videos.filter(v=>!v.deletedAt);deletedVideos.splice(0,deletedVideos.length,...snapshot.videos.filter(v=>v.deletedAt));syncVersions=new Map(snapshot.videos.map(v=>[v.id,v._version]));syncShadow=new Map(allLocalVideos().map(v=>[v.id,signature(v)]));localSave();if(!$('#modal').open&&!$('#briefModal').open&&!$('#videoDetail').open&&!$('#ideaEditor')?.open&&!$('#ideaSender')?.open&&!$('#importVideoDialog')?.open)render()}
const localSave=save;save=function(){localSave();if(!workspaceReady)return;for(const v of allLocalVideos()){const sig=signature(v);if(syncShadow.get(v.id)===sig)continue;const waiting=syncQueue.filter(op=>op.video.id===v.id).length;syncQueue.push({video:JSON.parse(sig),baseVersion:(syncVersions.get(v.id)||0)+waiting});syncShadow.set(v.id,sig)}persistQueue();if(syncQueue.length){setSyncStatus('Gemmer…');drainSync()}};
async function sharedRequest(body){const r=await fetch('/api/workspace',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(15000)});let data;try{data=await r.json()}catch{throw Error('Serveren kunne ikke svare. Prøv igen.')}if(!r.ok){const err=Error(data.error||'Ændringen kunne ikke gemmes.');err.status=r.status;throw err}return data}
async function drainSync(){if(syncWorking||!workspaceReady||!syncQueue.length)return;syncWorking=true;try{while(syncQueue.length){const op=syncQueue[0];const result=await sharedRequest({action:'save',...op});syncVersions.set(op.video.id,result.version);syncQueue.shift();persistQueue()}setSyncStatus('Synkroniseret')}catch(err){if([400,403,409].includes(err.status)){try{localStorage.setItem('creator-sync-recovery-v1',JSON.stringify(syncQueue))}catch{}syncQueue=[];persistQueue();setSyncStatus('Ændring afvist — prøv igen',true);toast(err.message);try{applyShared(await sharedRequest())}catch{}}else{setSyncStatus('Offline · ændringer afventer',true)}}finally{syncWorking=false}}
async function refreshShared(){if(!workspaceReady||$('#modal').open||$('#briefModal').open||$('#videoDetail').open||$('#ideaEditor')?.open||$('#ideaSender')?.open||$('#importVideoDialog')?.open||boardDragging)return;if(syncQueue.length){await drainSync();return}if(syncWorking)return;syncWorking=true;try{const snapshot=await sharedRequest();if(syncQueue.length)return;if(snapshot.user.role!==workspaceRole){location.reload();return}const incoming=JSON.stringify(snapshot.videos.map(v=>[v.id,v._version]));const existing=JSON.stringify([...syncVersions]);if(incoming!==existing)applyShared(snapshot);setSyncStatus('Synkroniseret')}catch{setSyncStatus('Forbindelse afbrudt',true)}finally{syncWorking=false}}
async function startShared(){try{await sharedRequest({action:'initialize',videos:[]});await bootShared()}catch(err){$('#syncMessage').textContent=err.message}}
async function bootShared(){workspaceReady=false;if($('#profilePicker').open)$('#profilePicker').close();if(!$('#syncGate').open)$('#syncGate').showModal();$('#syncRetry').hidden=true;$('#startShared').hidden=true;try{let snapshot=await sharedRequest();workspaceRole=snapshot.user.role;syncUser=snapshot.user.email;
 if(!snapshot.initialized){if(workspaceRole==='admin'&&originalLocalWorkspace){let legacy;try{legacy=JSON.parse(originalLocalWorkspace)}catch{}if(Array.isArray(legacy)){try{localStorage.setItem('creator-before-cloud-backup-v1',originalLocalWorkspace)}catch{}await sharedRequest({action:'initialize',videos:legacy.map(normalizedVideo)});snapshot=await sharedRequest()}else throw Error('Den lokale kalender kunne ikke overføres. Den er bevaret i browseren.')}else{$('#syncMessage').textContent=workspaceRole==='admin'?'Denne browser har ingen tidligere kalender. Åbn først appen i browseren med de eksisterende videoer for at overføre dem, eller start tomt her.':'Ejeren skal først overføre den eksisterende kalender til fælles lagring.';$('#startShared').hidden=workspaceRole!=='admin';return}}
 applyShared(snapshot);let pending;try{pending=JSON.parse(localStorage.getItem('creator-sync-pending-v1'))}catch{}if(pending?.email===syncUser&&Array.isArray(pending.operations)){syncQueue=pending.operations.filter(op=>{const v=allLocalVideos().find(v=>v.id===op.video?.id);return !v||signature(v)!==signature(op.video)});for(const op of syncQueue){const target=op.video.deletedAt?deletedVideos:videos,other=op.video.deletedAt?videos:deletedVideos;const oi=other.findIndex(v=>v.id===op.video.id);if(oi>=0)other.splice(oi,1);const i=target.findIndex(v=>v.id===op.video.id);if(i>=0)target[i]=op.video;else target.push(op.video)}syncShadow=new Map(allLocalVideos().map(v=>[v.id,signature(v)]))}
 workspaceReady=true;$('#syncGate').close();setSyncStatus('Synkroniseret');if(workspaceRole!=='admin'){activeProfile=workspaceRole;try{sessionStorage.setItem('creator-profile',activeProfile)}catch{}view='week';$('#switchProfile').textContent='Log ud';$('#switchProfile').onclick=()=>{window.studioLogout()};$('#cancelProfile').hidden=true}else if(!activeProfile)showProfiles();else view='week';render();if(workspaceRole!=='admin'){$('#switchProfile').textContent=(workspaceRole==='mads'?'Mads':'Patrick')+' · Log ud'}if(syncQueue.length)drainSync();
 }catch(err){$('#syncTitle').textContent='Workspace kunne ikke åbnes';$('#syncMessage').textContent=err.message;$('#syncRetry').hidden=false;setSyncStatus('Ikke forbundet',true)}}
const beforeSharedRender=render;render=function(){beforeSharedRender();if(workspaceRole&&workspaceRole!=='admin')$('#switchProfile').textContent=(workspaceRole==='mads'?'Mads':'Patrick')+' · Log ud'};
$('#syncGate').addEventListener('cancel',e=>e.preventDefault());$('#syncRetry').onclick=bootShared;$('#startShared').onclick=startShared;
setInterval(()=>{if(!document.hidden)refreshShared()},5000);window.addEventListener('online',refreshShared);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshShared()});bootShared();

let installPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});$('#installApp').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null}else{$('#installHelp').showModal()}};$('#closeInstall').onclick=()=>$('#installHelp').close();if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js').catch(()=>{})}

$('#videoChannelFilters').onclick=e=>{
  const button=e.target.closest('[data-library-channel]');
  if(!button)return;
  const channel=button.dataset.libraryChannel;
  videoChannel=!videoQuery && videoChannel===channel?'':channel;
  videoQuery='';
  $('#videoSearch').value='';
  render();
  $('#videoChannelFilters').querySelectorAll('[data-library-channel]').forEach(item=>{if(item.dataset.libraryChannel===channel)item.focus()});
};
$('#videoSearch').oninput=e=>{videoQuery=e.target.value;render()};


const beforeWeekRender=render;render=function(){beforeWeekRender();const active=view==='week';$('#weekOverview').hidden=!active;if(!active)return;const dates=weekDates(day);$('#dateLabel').textContent=shortDate(dates[0])+' – '+shortDate(dates[6])+' '+dates[6].slice(0,4);$('#weekOverview').innerHTML=dates.map(date=>{const tasks=videos.filter(v=>!v.inIdeas).flatMap(v=>v.done.map((done,i)=>({done,date:plannedDate(v,i)}))).filter(t=>t.date===date),done=tasks.filter(t=>t.done).length,releases=videos.filter(v=>v.publishDate===date);return `<button class="weekDay ${date===today?'weekToday':''}" data-week-day="${date}"><span>${new Date(date+'T12:00:00').toLocaleDateString('da-DK',{weekday:'short'})}</span><strong>${new Date(date+'T12:00:00').getDate()}</strong><small>${done}/${tasks.length} opgaver</small><i style="--day-progress:${tasks.length?done/tasks.length*100:0}%"></i><small class="weekRelease">${releases.length?releases.length+' '+(releases.length===1?'udgivelse':'udgivelser'):'—'}</small></button>`}).join('');};
$('#weekOverview').onclick=e=>{const b=e.target.closest('[data-week-day]');if(!b)return;day=b.dataset.weekDay;view='today';filter='open';render()};render();
let bankExpanded=false;try{bankExpanded=localStorage.getItem('creator-bank-expanded')==='true'}catch{}
let briefRichText=null;
let briefBank=false,briefEditing=null,detailVideoId=null,detailTab='title',boardDragging=false,lastBoardDrag=0,touchCardDrag=null;
function openBrief(v=null,bank=false){briefRichText=v?.richText?structuredClone(v.richText):null;briefBank=bank;briefEditing=v?.id||null;$('#briefChannel').value=channels.includes(v?.channel)?v.channel:'';$('#saveBrief').disabled=!channels.includes($('#briefChannel').value);$('#briefTitle').textContent=v?'Rediger videoens tekst':'Ny video';$('#saveBrief').textContent=v?'Gem tekst →':'Opret videokort →';$('#briefVideoTitle').value=v?.title||'';$('#briefIntro').value=v?.intro||'';$('#briefConcept').value=v?.concept||'';configureReleaseDate(v?.publishDate,$('#briefDate'),briefReleaseWindow());$('#briefError').textContent='';$('#briefPreview').hidden=true;$('#briefModal').showModal();$('#briefVideoTitle').focus()}
function previewBrief(){}
$('#briefChannel').onchange=()=>{$('#saveBrief').disabled=!channels.includes($('#briefChannel').value)};$('#closeBrief').onclick=()=>$('#briefModal').close();$('#briefForm').onsubmit=e=>{e.preventDefault();const channel=$('#briefChannel').value;if(!channels.includes(channel)){$('#briefError').textContent='Vælg en kanal, før du opretter videoen.';$('#briefChannel').focus();return}const brief=VideoBrief.fields($('#briefVideoTitle').value,$('#briefIntro').value,$('#briefConcept').value);if(brief.error){$('#briefError').textContent=brief.error;return}const publishDate=$('#briefDate').value,existing=videos.find(v=>v.id===briefEditing);if(publishDate&&publishDate!==existing?.publishDate&&!briefReleaseWindow().dates.includes(publishDate)){$('#briefError').textContent='Vælg en udgivelsesdato fra i dag og 14 dage frem.';return}let v;if(briefEditing){v=videos.find(v=>v.id===briefEditing);if(!v){$('#briefError').textContent='Videoen findes ikke længere.';return}Object.assign(v,brief,{channel,publishDate,...(briefRichText?{richText:structuredClone(briefRichText)}:{})});if(publishDate){v.inVideoBank=false;delete v.inShorts}}else{v={id:crypto.randomUUID(),...brief,...(briefRichText?{richText:structuredClone(briefRichText)}:{}),channel,inVideoBank:publishDate?false:briefBank,publishDate,dates:[day,day,day],plannedDates:[null,null,null],done:[false,false,false]};videos.unshift(v)}save();$('#briefModal').close();filter='all';render();toast(briefEditing?'Videoens tekst er gemt ✓':publishDate?'Videokort planlagt til '+shortDate(publishDate):briefBank?'Videokort gemt i Videobanken.':'Videokort oprettet i Ikke placeret.');};
function openVideoDetail(id){const v=videos.find(v=>v.id===id);if(!v)return;detailVideoId=id;detailTab='title';$('#detailTitle').textContent=v.title||'Video uden titel';$('#detailChannel').value=v.channel||'';configureReleaseDate(v.publishDate);$('#detailNotice').textContent='';$('#detailNotice').dataset.statusSave='false';renderDetailStatus(v);renderDetailTab();$('#videoDetail').showModal()}
function setTaskPlan(video,index,date){
  video.plannedDates ||= [null,null,null];
  video.plannedDates[index]=date;
  save();
  render();
  toast(date?'Opgaven er tilføjet til dagsplanen ✓':'Opgaven er fjernet fra dagsplanen');
}
function renderDetailDayAction(video,name,index){
  if(view!=='week')return '';
  const plannedToday=plannedDate(video,index)===today;
  if(video.done[index]&&!plannedToday)return '';
  const label=plannedToday?'Fjern fra Min dag':'Tilføj til Min dag';
  return `<button type="button" class="planTask detailDayAction ${plannedToday?'removeTask':''}" data-detail-day="${index}" aria-label="${label}: ${name}">${plannedToday?'−':'＋'} ${label}</button>`;
}
function renderDetailStatus(v){$('#detailStatus').innerHTML=names.map((name,i)=>`<div class="detailTask"><button type="button" data-detail-step="${i}" ${isManager()?'disabled':''} aria-pressed="${v.done[i]}" class="detailStep ${v.done[i]?'isDone':''}">${v.done[i]?'✓':'○'} ${name}</button>${renderDetailDayAction(v,name,i)}</div>`).join('')}
let inlineTextTimer=null,inlineTextDirty=false;
function saveInlineText(){clearTimeout(inlineTextTimer);if(!inlineTextDirty)return;inlineTextDirty=false;save()}
function renderDetailTab(){saveInlineText();const v=videos.find(v=>v.id===detailVideoId);if(!v)return;document.querySelectorAll('[data-detail-tab]').forEach(b=>{const selected=b.dataset.detailTab===detailTab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1});const panel=$('#detailPanel');panel.setAttribute('aria-labelledby','tab-'+detailTab);panel.setAttribute('contenteditable','plaintext-only');panel.setAttribute('aria-multiline',detailTab==='title'?'false':'true');panel.dataset.placeholder={title:'Skriv titel her…',intro:'Skriv intro her…',concept:'Skriv koncept her…'}[detailTab];if(detailTab==='title')panel.textContent=v.title||'';else StudioRichText.show(panel,v,detailTab)}
$('#detailPanel').addEventListener('input',e=>{const v=videos.find(v=>v.id===detailVideoId);if(!v)return;const limit=detailTab==='title'?100:20000;let text=e.currentTarget.innerText.replace(/\r\n/g,'\n');if(text.length>limit){text=text.slice(0,limit);e.currentTarget.textContent=text}v[detailTab]=text;if(detailTab!=='title')StudioRichText.store(e.currentTarget,v,detailTab);$('#detailTitle').textContent=v.title||'Video uden titel';inlineTextDirty=true;clearTimeout(inlineTextTimer);inlineTextTimer=setTimeout(saveInlineText,500)});
$('#detailPanel').addEventListener('blur',saveInlineText);
$('#detailPanel').addEventListener('keydown',e=>{if(detailTab==='title'&&e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}});
$('#videoDetail').addEventListener('close',()=>{saveInlineText();render()});
$('#videoDetail').onclick=e=>{
  const action=e.target.closest('[data-detail-day]');
  if(action){
    const video=videos.find(item=>item.id===detailVideoId);
    const index=Number(action.dataset.detailDay);
    if(view!=='week'||!video||!names[index])return;
    const plannedToday=plannedDate(video,index)===today;
    if(video.done[index]&&!plannedToday)return;
    setTaskPlan(video,index,plannedToday?null:today);
    renderDetailStatus(video);
    ($('#detailStatus').querySelector(`[data-detail-day="${index}"]`)||$('#detailTitle')).focus();
    return;
  }
  const step=e.target.closest('[data-detail-step]');if(step){if(isManager())return;const v=videos.find(v=>v.id===detailVideoId);if(!v)return;const i=Number(step.dataset.detailStep);toggleVideoStep(v,i);followCapyMood(v.done[i]?(v.done.every(Boolean)?0.69:0.28):0);if(v.done[i])celebrate(step,v.done.every(Boolean));$('#detailNotice').dataset.statusSave='true';$('#detailNotice').textContent='Gemmer status…';save();renderDetailStatus(v);render();return}const tab=e.target.closest('[data-detail-tab]');if(tab){detailTab=tab.dataset.detailTab;renderDetailTab()}};$('#videoDetail').addEventListener('keydown',e=>{if(!e.target.matches('[data-detail-tab]')||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const tabs=['title','intro','concept'],index=tabs.indexOf(detailTab);detailTab=e.key==='Home'?tabs[0]:e.key==='End'?tabs[2]:tabs[(index+(e.key==='ArrowRight'?1:2))%3];renderDetailTab();$('#tab-'+detailTab).focus()});$('#closeDetail').onclick=()=>{$('#videoDetail').close();render()};$('#editBrief').onclick=()=>{const v=videos.find(v=>v.id===detailVideoId);$('#videoDetail').close();if(v)openBrief(v)};$('#detailSettings').onclick=()=>{const v=videos.find(v=>v.id===detailVideoId);$('#videoDetail').close();if(v)openModal(v)};$('#detailPlan').onsubmit=e=>{e.preventDefault();const v=videos.find(v=>v.id===detailVideoId);if(!v)return;const channel=$('#detailChannel').value,publishDate=$('#detailDate').value;if(channel&&!channels.includes(channel))return;if(publishDate&&publishDate!==v.publishDate&&!releaseDateWindow().dates.includes(publishDate)){$('#detailNotice').textContent='Vælg en dato fra i dag til søndag i næste uge.';return}v.channel=channel||null;v.publishDate=publishDate;if(publishDate){v.inVideoBank=false;delete v.inShorts;delete v.archived}save();$('#videoDetail').close();render();toast('Videoens plan er gemt ✓')};
function briefCard(v,inlineSteps=false){return `<article data-channel="${escape(v.channel||'')}" class="briefCard ${v.done.every(Boolean)?'briefComplete':''}" draggable="true" data-card-id="${v.id}"><div class="briefCardTop"><span>${channelMark(channelLabel(v))}</span><button class="cardHandle" type="button" aria-label="Træk ${escape(v.title||'Video uden titel')} til en anden dag" tabindex="-1">⠿</button></div><button type="button" class="openBriefCard" data-open-video="${v.id}" aria-label="Åbn video: ${escape(v.title||'Video uden titel')}"><strong>${escape(v.title||'Video uden titel')}</strong><span class="briefCardSummary">${v.intro?'Intro og koncept':'Tilføj intro og koncept'} ↗</span></button>${v.done.every(Boolean)?`<button type="button" class="cardCompleteLabel" data-reopen-video="${v.id}" aria-label="Fortryd færdig: ${escape(v.title||'Video uden titel')}" title="Fortryd den sidste afkrydsning" ${isManager()?'disabled':''}>✓ Færdig</button>`:''}<div class="briefCardSteps" aria-label="${v.done.filter(Boolean).length} af 3 trin klaret">${names.map((n,i)=>inlineSteps?`<button type="button" role="checkbox" aria-checked="${v.done[i]}" aria-label="${n}: ${escape(v.title||'Video uden titel')}" title="${n}: ${v.done[i]?'klaret':'mangler'}" data-board-step="${i}" data-video-id="${v.id}" class="${v.done[i]?'isDone':''}" ${isManager()?'disabled':''}></button>`:`<span class="${v.done[i]?'isDone':''}" title="${n}${v.done[i]?' klaret':' mangler'}"></span>`).join('')}</div><button type="button" class="bankTransfer quiet" data-bank-transfer="${v.id}" data-destination="${v.inVideoBank||v.inShorts?'unplaced':'bank'}">${v.inVideoBank||v.inShorts?'↑ Flyt til Ikke placeret':'↓ Gem i Videobanken'}</button></article>`}
const channelColors={'MadsTwiiz':'#d90101','Mads Gaming':'#010000','Bare Mads':'#00d1ed','MadsTwiiz2nd':'#d2d8dd'};
function renderBankChannels(bank){const groups=[...channels,...(bank.some(v=>!channels.includes(v.channel))?['Kanal ikke valgt']:[])];return groups.map(channel=>{const cards=bank.filter(v=>channelLabel(v)===channel);return `<section class="bankChannelRow" aria-label="${escape(channel)}"><div class="bankChannelHeader"><h3>${channelMark(channel)}</h3><span class="bankChannelCount">${cards.length}</span></div><div class="bankChannelCards">${cards.map(v=>briefCard(v,true)).join('')||'<p class="bankChannelEmpty">Ingen videoer i banken endnu.</p>'}</div></section>`}).join('')}
function renderWeekBoard(){const dates=weekDates(day),matches=v=>!v.inIdeas&&!v.archived,unplaced=videos.filter(v=>!v.inShorts&&!v.publishDate&&!v.inVideoBank&&matches(v)),shorts=videos.filter(v=>v.inShorts&&matches(v)),bank=videos.filter(v=>v.inVideoBank&&matches(v));$('#weekOverview').innerHTML=`<div class="boardIntro"><span class="eyebrow">UGENS UDGIVELSER</span></div><div class="weekBoardScroll"><div class="weekBoardColumns">${dates.map(date=>{const cards=videos.filter(v=>!v.inVideoBank&&v.publishDate===date&&matches(v));return `<section class="boardDay ${date===today?'boardToday':''}" data-drop-day="${date}" aria-label="${new Date(date+'T12:00:00').toLocaleDateString('da-DK',{weekday:'long',day:'numeric',month:'long'})}"><div class="boardDayHeader"><div><span>${new Date(date+'T12:00:00').toLocaleDateString('da-DK',{weekday:'short'})}</span><strong>${new Date(date+'T12:00:00').getDate()}</strong></div><span class="boardCount">${cards.length}</span></div><div class="boardCardStack">${cards.map(v=>briefCard(v,true)).join('')||'<div class="boardDropHint">Slip et videokort her</div>'}</div></section>`}).join('')}</div></div><section class="boardUnplaced" data-drop-day="unplaced"><div class="boardIntro"><span class="eyebrow">IKKE PLACERET <b>${unplaced.length}</b></span><button type="button" class="quiet" id="newBoardVideo">＋ Ny video</button></div><div class="unplacedCards">${unplaced.map(v=>briefCard(v,true)).join('')||'<p class="muted">Nye videokort lander her, indtil du giver dem en udgivelsesdag.</p>'}</div></section><section class="boardUnplaced shortsCategory" data-drop-day="shorts" aria-label="YT Shorts/Tiktoks"><div class="boardIntro"><span class="eyebrow">YT Shorts/Tiktoks <b>${shorts.length}</b></span></div><div class="unplacedCards">${shorts.map(v=>briefCard(v,true)).join('')||'<p class="muted">Træk videokort herhen.</p>'}</div></section><section class="boardUnplaced videoBank ${bankExpanded?'bankExpanded':''}" data-drop-day="bank" aria-label="Videobanken"><button type="button" class="bankToggle" id="toggleVideoBank" aria-expanded="${bankExpanded}" aria-controls="bankContents"><div class="bankVault" aria-hidden="true"><div class="vaultDoor"><i class="vaultHinge vaultHingeTop"></i><i class="vaultHinge vaultHingeBottom"></i><div class="vaultWheel"><i></i><i></i><i></i><b></b></div><span class="vaultPlate">VIDEO BANK</span></div></div><span class="bankFrontText"><span class="eyebrow">VIDEOBANKEN <b>${bank.length}</b></span><span class="bankToggleHint">${bankExpanded?'Klik på banken for at lukke':'Klik på banken for at åbne'}</span></span></button><div class="bankFold" id="bankContents" ${bankExpanded?'':'inert'}><div class="bankFoldClip"><div class="bankInterior"><div class="boardIntro"><span class="eyebrow">VIDEOER TIL FREMTIDEN</span><button type="button" class="quiet" id="newBankVideo">＋ Ny video i banken</button></div><div class="bankChannelRows">${renderBankChannels(bank)}</div></div></div></div></section>`}
function moveBoardVideo(id,date){
 const v=videos.find(v=>v.id===id);
 if(!v||!['unplaced','bank','shorts',...weekDates(day)].includes(date))return;
 const bank=date==='bank',shorts=date==='shorts',target=['unplaced','bank','shorts'].includes(date)?'':date;
 if(v.publishDate===target&&Boolean(v.inVideoBank)===bank&&Boolean(v.inShorts)===shorts)return;
 v.publishDate=target;
 v.inVideoBank=bank;
 if(shorts)v.inShorts=true;else delete v.inShorts;
 save();render();
 toast(shorts?'Videoen er flyttet til YT Shorts/Tiktoks ✓':bank?'Videoen er gemt i Videobanken ✓':target?'Udgivelsen er flyttet til '+shortDate(target)+' ✓':'Videoen er flyttet til Ikke placeret');
}
let nativeCardId=null;
$('#weekOverview').ondragstart=e=>{if(e.target.closest('[data-board-step],[data-reopen-video]')){e.preventDefault();return}const card=e.target.closest('[data-card-id]');if(!card)return;nativeCardId=card.dataset.cardId;boardDragging=true;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',nativeCardId);card.classList.add('cardDragging');startDragScroll(e)};
$('#weekOverview').ondragover=e=>{const target=e.target.closest('[data-drop-day]');if(!target)return;e.preventDefault();e.dataTransfer.dropEffect='move';document.querySelectorAll('.boardDropActive').forEach(n=>n.classList.remove('boardDropActive'));target.classList.add('boardDropActive')};
function clearBoardDrag(){stopDragScroll();boardDragging=false;nativeCardId=null;document.querySelectorAll('.boardDropActive,.cardDragging').forEach(n=>{n.classList.remove('boardDropActive');n.classList.remove('cardDragging')})}
$('#weekOverview').ondrop=e=>{const target=e.target.closest('[data-drop-day]');e.preventDefault();const id=nativeCardId;clearBoardDrag();if(target&&id){lastBoardDrag=Date.now();moveBoardVideo(id,target.dataset.dropDay)}};$('#weekOverview').ondragend=clearBoardDrag;
$('#weekOverview').onclick=e=>{if(Date.now()-lastBoardDrag<350)return;if(e.target.closest('#toggleVideoBank')){bankExpanded=!bankExpanded;StudioAudio.bank(bankExpanded);try{localStorage.setItem('creator-bank-expanded',String(bankExpanded))}catch{}const bank=$('.videoBank'),button=$('#toggleVideoBank'),contents=$('#bankContents');bank.classList.toggle('bankExpanded',bankExpanded);button.setAttribute('aria-expanded',String(bankExpanded));contents.inert=!bankExpanded;$('.bankToggleHint').textContent=bankExpanded?'Klik på banken for at lukke':'Klik på banken for at åbne';return}const reopen=e.target.closest('[data-reopen-video]');if(reopen){if(isManager())return;const v=videos.find(v=>v.id===reopen.dataset.reopenVideo);if(!v)return;const i=reopenVideo(v);if(i===null)return;followCapyMood();save();render();const card=[...document.querySelectorAll('#weekOverview [data-card-id]')].find(c=>c.dataset.cardId===v.id);card?.querySelector('[data-board-step="'+i+'"]')?.focus();toast(names[i]+' er markeret som mangler igen.');return}const step=e.target.closest('[data-board-step]');if(step){if(isManager())return;const v=videos.find(v=>v.id===step.dataset.videoId),i=Number(step.dataset.boardStep);if(!v||![0,1,2].includes(i))return;toggleVideoStep(v,i);followCapyMood(v.done[i]?(v.done.every(Boolean)?0.69:0.28):0);if(v.done[i])celebrate(step,v.done.every(Boolean));save();render();const card=[...document.querySelectorAll('#weekOverview [data-card-id]')].find(c=>c.dataset.cardId===v.id);const next=card?.querySelector('[data-board-step="'+i+'"]');(next?.offsetParent?next:card?.querySelector('[data-open-video]'))?.focus();return}const transfer=e.target.closest('[data-bank-transfer]');if(transfer){moveBoardVideo(transfer.dataset.bankTransfer,transfer.dataset.destination);return}if(e.target.closest('#newBankVideo')){openBrief(null,true);return}if(e.target.closest('#newBoardVideo')){openBrief();return}const b=e.target.closest('[data-open-video]');if(b)openVideoDetail(b.dataset.openVideo)};
$('#weekOverview').addEventListener('pointerdown',e=>{const handle=e.target.closest('.cardHandle');if(!handle||e.pointerType==='mouse')return;e.preventDefault();const card=handle.closest('[data-card-id]');touchCardDrag={id:card.dataset.cardId,handle,startX:e.clientX,startY:e.clientY,ghost:null};handle.setPointerCapture(e.pointerId);boardDragging=true});
$('#weekOverview').addEventListener('pointermove',e=>{if(!touchCardDrag)return;e.preventDefault();if(!touchCardDrag.ghost&&Math.hypot(e.clientX-touchCardDrag.startX,e.clientY-touchCardDrag.startY)<8)return;if(!touchCardDrag.ghost){const ghost=document.createElement('div');ghost.className='touchCardGhost';ghost.textContent=videos.find(v=>v.id===touchCardDrag.id)?.title||'';document.body.append(ghost);touchCardDrag.ghost=ghost}startDragScroll(e);touchCardDrag.ghost.style.left=e.clientX+'px';touchCardDrag.ghost.style.top=e.clientY+'px';document.querySelectorAll('.boardDropActive').forEach(n=>n.classList.remove('boardDropActive'));document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop-day]')?.classList.add('boardDropActive')});
function endTouchCard(e,cancel=false){if(!touchCardDrag)return;const drag=touchCardDrag,target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop-day]');drag.ghost?.remove();touchCardDrag=null;clearBoardDrag();if(!cancel&&drag.ghost&&target){lastBoardDrag=Date.now();moveBoardVideo(drag.id,target.dataset.dropDay)}}
$('#weekOverview').addEventListener('pointerup',e=>endTouchCard(e));$('#weekOverview').addEventListener('pointercancel',e=>endTouchCard(e,true));
const beforeBoardRender=render;render=function(){beforeBoardRender();$('#newVideo').hidden=view!=='week';$('#weekOverview').classList.toggle('weekBoard',view==='week');if(view!=='week')return;$('#list').hidden=true;document.querySelectorAll('main>.sectionline').forEach(n=>n.hidden=true);renderWeekBoard()};$('#newVideo').onclick=()=>{if(view==='week')openBrief()};
const beforeBoardListClick=$('#list').onclick;$('#list').onclick=e=>{const title=e.target.closest('.videoName h3');if(title){const edit=title.closest('.video').querySelector('[data-edit]');if(edit){openVideoDetail(edit.dataset.edit);return}}beforeBoardListClick(e)};
render();

let dragScrollFrame=0,dragScrollPoint=null,dragScrollTime=0;
function stopDragScroll(){if(dragScrollFrame)cancelAnimationFrame(dragScrollFrame);dragScrollFrame=0;dragScrollPoint=null;dragScrollTime=0}
function startDragScroll(e){dragScrollPoint={x:e.clientX,y:e.clientY};if(!dragScrollFrame)dragScrollFrame=requestAnimationFrame(scrollDraggingCard)}
function markDragDestination(){if(!dragScrollPoint)return;const target=document.elementFromPoint(dragScrollPoint.x,dragScrollPoint.y)?.closest('[data-drop-day]');document.querySelectorAll('.boardDropActive').forEach(n=>n.classList.remove('boardDropActive'));target?.classList.add('boardDropActive')}
function scrollDraggingCard(time){dragScrollFrame=0;if(!boardDragging||!dragScrollPoint){stopDragScroll();return}const dt=dragScrollTime?Math.min(40,time-dragScrollTime)/1000:1/60;dragScrollTime=time;const y=dragEdgeSpeed(dragScrollPoint.y,window.innerHeight);if(y)window.scrollBy({top:y*dt,behavior:'instant'});const scroller=document.elementFromPoint(dragScrollPoint.x,dragScrollPoint.y)?.closest('.weekBoardScroll,.bankChannelCards');if(scroller){const rect=scroller.getBoundingClientRect(),x=dragEdgeSpeed(dragScrollPoint.x-rect.left,rect.width);if(x)scroller.scrollLeft+=x*dt}markDragDestination();dragScrollFrame=requestAnimationFrame(scrollDraggingCard)}
document.addEventListener('dragover',e=>{if(boardDragging){startDragScroll(e);e.preventDefault()}},true);
document.addEventListener('wheel',e=>{if(!boardDragging)return;e.preventDefault();const scale=e.deltaMode===1?20:e.deltaMode===2?window.innerHeight:1;window.scrollBy({top:e.deltaY*scale,left:e.deltaX*scale,behavior:'instant'});markDragDestination()},{passive:false,capture:true});
document.addEventListener('dragend',clearBoardDrag);document.addEventListener('drop',()=>{if(boardDragging)clearBoardDrag()});window.addEventListener('blur',()=>{if(touchCardDrag){touchCardDrag.ghost?.remove();touchCardDrag=null}clearBoardDrag()});

const beforeChannelBrandRender=render;render=function(){beforeChannelBrandRender();updateChannelLogos()};
const beforeChannelBrief=openBrief;openBrief=function(...args){beforeChannelBrief(...args);updateChannelLogos()};const beforeChannelDetail=openVideoDetail;openVideoDetail=function(...args){beforeChannelDetail(...args);updateChannelLogos()};const beforeChannelModal=openModal;openModal=function(...args){beforeChannelModal(...args);updateChannelLogos()};document.addEventListener('change',updateChannelLogos);render();
