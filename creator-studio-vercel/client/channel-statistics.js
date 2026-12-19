/* Calendar dates use the browser's local timezone, matching localDay in app.js. */
(function(root){
 function summarize(videos,channels,days,now=new Date()){
  const key=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const today=key(now),first=new Date(now);first.setHours(12,0,0,0);first.setDate(first.getDate()-(days-1));
  let start=key(first),end=today;
  if(typeof days==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(days)){
   start=days+'-01';const [year,month]=days.split('-').map(Number);end=key(new Date(year,month,0,12));
  }
  const counts=new Map(channels.map(c=>[c,0])),seen=new Set();
  for(const v of videos){
   if(v.deletedAt||v.inIdeas||v.inVideoBank||v.inShorts||!/^\d{4}-\d{2}-\d{2}$/.test(v.publishDate||'')||v.publishDate<start||v.publishDate>end||v.publishDate>today||!counts.has(v.channel)||seen.has(v.id))continue;
   seen.add(v.id);counts.set(v.channel,counts.get(v.channel)+1);
  }
  return {start,end,rows:[...counts].map(([channel,count])=>({channel,count})).sort((a,b)=>b.count-a.count)};
 }
 root.ChannelStatistics={summarize};
 if(typeof document==='undefined')return;
 const nav=document.createElement('button');nav.type='button';nav.dataset.view='channel-statistics';nav.innerHTML='<span>Kanalstatistik</span>';document.querySelector('nav').append(nav);
 const page=document.createElement('section');page.id='channelStatistics';page.hidden=true;page.innerHTML='<div class="tabs" role="group" aria-label="Statistikperiode"><button type="button" data-days="7">Seneste 7 dage</button><button type="button" data-days="30">Seneste 30 dage</button><button type="button" data-days="month">Bestemt måned</button></div><div class="statisticsMonth" role="group" aria-label="Vælg måned" hidden><div class="statisticsYear"><button type="button" class="quiet" data-year-step="-1" aria-label="Forrige år"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button><strong class="statisticsYearLabel" aria-live="polite"></strong><button type="button" class="quiet" data-year-step="1" aria-label="Næste år"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button></div><div class="statisticsMonths"></div></div><p class="statisticsRange"></p><div class="statisticsResults" aria-live="polite"></div>';document.querySelector('main').append(page);
 let days=7;
 const now=new Date();
 let selectedMonth=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'),pickerYear=now.getFullYear();
 const monthNames=Array.from({length:12},(_,i)=>new Date(2024,i,1).toLocaleDateString('da-DK',{month:'long'}));
 page.querySelector('.statisticsMonths').innerHTML=monthNames.map((name,i)=>`<button type="button" data-month="${i+1}">${name[0].toUpperCase()+name.slice(1)}</button>`).join('');
 function drawMonthPicker(){
  page.querySelector('.statisticsYearLabel').textContent=pickerYear;
  page.querySelectorAll('[data-year-step]').forEach(b=>{b.disabled=pickerYear+(+b.dataset.yearStep)<100||pickerYear+(+b.dataset.yearStep)>9999});
  page.querySelectorAll('[data-month]').forEach(b=>{
   const value=pickerYear+'-'+String(b.dataset.month).padStart(2,'0'),selected=value===selectedMonth;
   b.setAttribute('aria-pressed',String(selected));
   b.setAttribute('aria-label',`${b.textContent} ${pickerYear}`);
  });
 }
 function draw(){
  const result=summarize(videos,channels,days),max=Math.max(1,...result.rows.map(r=>r.count));
  const format=s=>new Date(s+'T12:00:00').toLocaleDateString('da-DK',{day:'numeric',month:'long',year:'numeric'});
  page.querySelector('.statisticsRange').textContent=`${format(result.start)} – ${format(result.end)} · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
  page.querySelector('.statisticsMonth').hidden=typeof days!=='string';
  drawMonthPicker();
  page.querySelectorAll('[data-days]').forEach(b=>{b.classList.toggle('selected',(b.dataset.days==='month'?typeof days==='string':+b.dataset.days===days));b.setAttribute('aria-pressed',String((b.dataset.days==='month'?typeof days==='string':+b.dataset.days===days)))});
  page.querySelector('.statisticsResults').innerHTML=`<h2>Udgivelser pr. kanal</h2>${result.rows.every(r=>!r.count)?'<p>Ingen udgivelser i perioden.</p>':''}<ul class="statisticsBars">${result.rows.map(r=>`<li><div class="statisticsLabel">${channelMark(r.channel)}<strong>${r.count} ${r.count===1?'video':'videoer'}</strong></div><div class="statisticsTrack" aria-hidden="true"><div style="width:${100*r.count/max}%"></div></div></li>`).join('')}</ul><p class="statisticsNote">Baseret på videokalenderens udgivelsesdatoer til og med i dag.</p>`;
 }
 page.onclick=e=>{
  const period=e.target.closest('[data-days]');
  if(period){
   if(period.dataset.days==='month'){days=selectedMonth;pickerYear=Number(selectedMonth.slice(0,4))}
   else days=+period.dataset.days;
   draw();return;
  }
  const year=e.target.closest('[data-year-step]');
  if(year){pickerYear=Math.max(100,Math.min(9999,pickerYear+(+year.dataset.yearStep)));drawMonthPicker();return}
  const month=e.target.closest('[data-month]');
  if(month){selectedMonth=pickerYear+'-'+String(month.dataset.month).padStart(2,'0');days=selectedMonth;draw()}
 };
 nav.onclick=()=>{view='channel-statistics';render()};
 const previous=render;render=function(){previous();page.hidden=view!=='channel-statistics';nav.classList.toggle('active',!page.hidden);if(page.hidden)return;$('#title').textContent='Kanalstatistik';$('#subtitle').textContent='Udgivelser fra din videokalender';for(const s of ['.hero','#list','#weekOverview','#calendar','#focusTimer','#newVideo']){const el=$(s);if(el)el.hidden=true}document.querySelectorAll('main > .sectionline').forEach(el=>el.hidden=true);draw()};
 setInterval(()=>{if(!page.hidden)draw()},60000);
 render();
})(globalThis);
