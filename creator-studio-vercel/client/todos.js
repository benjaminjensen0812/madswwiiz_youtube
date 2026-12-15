export function parseTodoLines(text){
  return text.split(/\r?\n/).map(line=>line.trim().replace(/^\\?(?:[-*•]\s+|\d+[.)]\s+)/,'').replace(/\s*\\$/,'').trim()).filter(Boolean);
}

export function mountTodos(){
  const nav=document.createElement('button');
  nav.type='button';nav.dataset.view='todos';nav.innerHTML='☑ <span>To-do</span>';
  document.querySelector('nav').append(nav);
  const css=document.createElement('link');css.rel='stylesheet';css.href='/todos.css';document.head.append(css);
  const page=document.createElement('section');page.id='todosPage';page.hidden=true;
  page.innerHTML='<section class="hero todoHero"><div><span class="eyebrow">TO-DO FREMSKRIDT</span><h2 id="todoHeroTitle"></h2><p id="todoHeroSub"></p><div class="progress"><i id="todoHeroProgress" role="progressbar" aria-label="Opgaver klaret" aria-valuemin="0" aria-valuemax="100"></i></div><small id="todoHeroSummary"></small></div><div class="capyCompanion"><div id="todoCapyMood" role="img"></div><small id="todoCapyCaption"></small></div><div class="ring" id="todoHeroRing"><div><strong id="todoHeroPercent"></strong><small>GODT PÅ VEJ</small></div></div></section>'
    +'<form id="todoQuickAdd"><label class="srOnly" for="todoNewTitle">Ny opgave</label><input id="todoNewTitle" placeholder="Hvad skal du have gjort?" maxlength="300" required autocomplete="off"><button type="submit" class="primary">＋ Tilføj</button></form>'
    +'<div class="todoListBar"><div class="todoFilters" role="group" aria-label="Vis opgaver"><button type="button" data-todo-filter="open" aria-pressed="true">Mangler</button><button type="button" data-todo-filter="done" aria-pressed="false">Klaret</button><button type="button" data-todo-filter="all" aria-pressed="false">Alle</button></div><button type="button" class="quiet" id="todoRefresh">Opdatér</button></div>'
    +'<p id="todoMessage" role="status"></p><div id="todoList"></div><div id="todoUndo" hidden>Opgaven er slettet. <button type="button">Fortryd</button></div>';
  page.querySelector('#todoQuickAdd').insertAdjacentHTML('afterend','<details class="todoBulk"><summary>Tilføj flere opgaver</summary><form id="todoBulkForm"><label for="todoBulkText">Indsæt din liste · én opgave pr. linje</label><textarea id="todoBulkText" rows="5" placeholder="- Se stream igennem&#10;- Redigere shorts&#10;- Optage fodboldkortvideo"></textarea><div class="todoBulkFooter"><span id="todoBulkCount">0 opgaver</span><button type="submit" class="primary" id="todoBulkAdd">Tilføj opgaver</button></div><p id="todoBulkMessage" role="status"></p></form></details>');
  document.querySelector('main').append(page);
  const editor=document.createElement('dialog');editor.id='todoEditor';editor.setAttribute('aria-labelledby','todoEditorTitle');
  editor.innerHTML='<form id="todoEditForm"><div class="modalTop"><h2 id="todoEditorTitle">Rediger opgave</h2><button type="button" class="quiet" id="todoClose" aria-label="Luk opgave">✕</button></div><label for="todoEditTitle">Opgave</label><textarea id="todoEditTitle" maxlength="300" rows="3" required></textarea><div class="todoEditMeta"><label>Deadline <input type="date" id="todoDueDate"></label><label class="todoImportant"><input type="checkbox" id="todoPriority"> Vigtig opgave</label></div><p id="todoEditError" role="alert"></p><button type="submit" class="primary">Gem opgave</button></form>';
  document.body.append(editor);
  let tasks=[],selected='open',loaded=false,loading=false,busy=false,editingTask=null,lastDeleted=null,pendingNew=null;
  let bulkSaving=false,bulkDraft='',bulkPending=[];
  const find=id=>document.getElementById(id);
  const dateLabel=date=>new Date(date+'T12:00:00').toLocaleDateString('da-DK',{day:'numeric',month:'short'});
  function taskRow(task){
    const now=localDay();
    const metadata=(task.priority==='high'?'<span class="todoPriorityTag">Vigtig</span>':'')
      +(task.dueDate?'<span class="'+(!task.done&&task.dueDate<now?'todoOverdue':'')+'">'+(task.dueDate===now?'I dag':dateLabel(task.dueDate))+(!task.done&&task.dueDate<now?' · Overskredet':'')+'</span>':'')
      +(task.done?'<span>Klaret</span>':'');
    return '<article class="todoRow '+(task.done?'todoCompleted':'')+'">'
      +'<button type="button" class="todoCheck" data-todo-toggle="'+task.id+'" aria-pressed="'+task.done+'" aria-label="'+(task.done?'Markér som mangler':'Markér som klaret')+': '+escape(task.title)+'">'+(task.done?'✓':'')+'</button>'
      +'<button type="button" class="todoText" data-todo-edit="'+task.id+'"><strong>'+escape(task.title)+'</strong><span>'+metadata+'</span></button>'
      +'<button type="button" class="quiet todoDelete" data-todo-delete="'+task.id+'" aria-label="Slet opgave: '+escape(task.title)+'">Slet</button></article>';
  }
  function draw(){
    const done=tasks.filter(task=>task.done).length;
    const remaining=tasks.length-done;
    const percent=tasks.length?(remaining===0?100:Math.min(99,Math.round(done/tasks.length*100))):0;
    const mood=progressMood(percent);
    page.querySelector('.todoHero').style.setProperty('--progress-color',mood.color);
    find('todoHeroTitle').textContent=tasks.length&&remaining===0?'Alt i kassen. Godt arbejde!':done?'Du er godt i gang.':'Hvad vil du have klaret?';
    find('todoHeroSub').textContent=remaining+' '+(remaining===1?'opgave':'opgaver')+' tilbage på din liste.';
    find('todoHeroProgress').style.width=percent+'%';
    find('todoHeroProgress').setAttribute('aria-valuenow',String(percent));
    find('todoHeroRing').style.setProperty('--pct',percent+'%');
    find('todoHeroPercent').innerHTML=percent+'<span>%</span>';
    find('todoHeroSummary').textContent=done+' af '+tasks.length+' opgaver klaret';
    find('todoCapyMood').style.backgroundPosition=((mood.stage%3)*50)+'% '+(Math.floor(mood.stage/3)*100)+'%';
    find('todoCapyMood').setAttribute('aria-label',['Rasende capybara','Sur capybara','Fokuseret capybara','Optimistisk capybara','Glad capybara','Jublende capybara'][mood.stage]);
    find('todoCapyCaption').textContent=['Kom så!','Vi er i gang','Godt på vej','Det lysner!','Næsten i mål!','Alt er klaret!'][mood.stage];
    page.querySelectorAll('[data-todo-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.todoFilter===selected)));
    const shown=tasks.filter(task=>selected==='all'||task.done===(selected==='done')).sort((a,b)=>Number(a.done)-Number(b.done)||Number(b.priority==='high')-Number(a.priority==='high')||(a.dueDate||'9999').localeCompare(b.dueDate||'9999')||b.createdAt.localeCompare(a.createdAt));
    find('todoList').innerHTML=shown.map(taskRow).join('')||'<div class="todoEmpty"><span aria-hidden="true">☑</span><h3>'+(loading?'Henter dine opgaver…':selected==='done'?'Her lander dine klarede opgaver':tasks.length?'Alt på denne liste er klaret!':'Hvad vil du have styr på?')+'</h3><p>'+(selected==='done'?'Kryds en opgave af, så vises den her.':'Skriv en opgave i feltet ovenfor.')+'</p></div>';
    page.querySelectorAll('button,input,textarea').forEach(control=>{control.disabled=busy||loading||bulkSaving});
  }
  async function load(){
    if(loading||busy||bulkSaving)return;
    loading=true;find('todoMessage').textContent='';draw();
    try{
      const response=await fetch('/api/todos',{cache:'no-store'}),data=await response.json();
      if(!response.ok||!Array.isArray(data.tasks))throw new Error(data.error||'Kunne ikke hente dine opgaver. Prøv Opdatér.');
      tasks=data.tasks;loaded=true;
    }catch(error){find('todoMessage').textContent=error.message}
    finally{loading=false;draw()}
  }
  async function persist(task,action='save'){
    if(busy)return false;
    busy=true;find('todoMessage').textContent='';find('todoEditError').textContent='';draw();
    editor.querySelectorAll('button,input,textarea').forEach(control=>{control.disabled=true});
    try{
      const response=await fetch('/api/todos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({task,action,baseVersion:task.version||0})}),data=await response.json();
      if(!response.ok||!data.task)throw new Error(data.error||'Kunne ikke gemme. Prøv igen.');
      tasks=tasks.filter(item=>item.id!==task.id);
      if(!data.task.deleted)tasks.unshift(data.task);
      if(action==='delete'){lastDeleted=data.task;find('todoUndo').hidden=false}
      return true;
    }catch(error){find('todoMessage').textContent=error.message;find('todoEditError').textContent=error.message;return false}
    finally{busy=false;draw();editor.querySelectorAll('button,input,textarea').forEach(control=>{control.disabled=false})}
  }
  find('todoQuickAdd').onsubmit=async event=>{
    event.preventDefault();const title=find('todoNewTitle').value.trim();
    if(!title||busy||loading)return;
    if(!pendingNew||pendingNew.title!==title)pendingNew={id:crypto.randomUUID(),title,done:false,priority:'normal',dueDate:'',version:0};
    if(await persist(pendingNew)){pendingNew=null;find('todoNewTitle').value='';selected='open';draw();find('todoNewTitle').focus()}
  };
  find('todoBulkText').oninput=()=>{
    const count=parseTodoLines(find('todoBulkText').value).length;
    find('todoBulkCount').textContent=count+' '+(count===1?'opgave':'opgaver');
    find('todoBulkMessage').textContent='';
  };
  find('todoBulkForm').onsubmit=async event=>{
    event.preventDefault();
    if(busy||loading||bulkSaving)return;
    const field=find('todoBulkText'),lines=parseTodoLines(field.value);
    if(!lines.length){field.focus();return}
    if(lines.some(title=>title.length>300)){find('todoBulkMessage').textContent='Hver opgave må højst være 300 tegn. Ret de lange linjer og prøv igen.';return}
    if(bulkDraft!==field.value||!bulkPending.length){
      bulkDraft=field.value;
      bulkPending=lines.map(title=>({id:crypto.randomUUID(),title,done:false,priority:'normal',dueDate:'',version:0}));
    }
    bulkSaving=true;
    selected='open';
    let added=0;
    while(bulkPending.length){
      if(!await persist(bulkPending[0]))break;
      bulkPending.shift();
      added++;
      field.value=bulkPending.map(task=>task.title).join('\n');
      bulkDraft=field.value;
      find('todoBulkCount').textContent=bulkPending.length+' opgaver';
      find('todoBulkMessage').textContent=added+' opgaver tilføjet…';
    }
    bulkSaving=false;
    draw();
    find('todoBulkMessage').textContent=bulkPending.length?added+' opgaver tilføjet. Resten står stadig i feltet. Prøv igen.':added+' '+(added===1?'opgave tilføjet.':'opgaver tilføjet.');
    field.focus();
  };
  page.onclick=async event=>{
    const button=event.target.closest('button');if(!button||busy||loading)return;
    if(button.dataset.todoFilter){selected=button.dataset.todoFilter;draw();return}
    const toggle=button.dataset.todoToggle,edit=button.dataset.todoEdit,remove=button.dataset.todoDelete;
    const task=tasks.find(item=>item.id===(toggle||edit||remove));if(!task)return;
    if(toggle){await persist({...task,done:!task.done});return}
    if(remove){await persist(task,'delete');return}
    editingTask=task;find('todoEditTitle').value=task.title;find('todoDueDate').value=task.dueDate;find('todoPriority').checked=task.priority==='high';find('todoEditError').textContent='';editor.showModal();
  };
  find('todoEditForm').onsubmit=async event=>{
    event.preventDefault();const title=find('todoEditTitle').value.trim();if(!title||busy)return;
    if(await persist({...editingTask,title,dueDate:find('todoDueDate').value,priority:find('todoPriority').checked?'high':'normal'}))editor.close();
  };
  find('todoClose').onclick=()=>editor.close();
  editor.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
  find('todoRefresh').onclick=load;
  find('todoUndo').querySelector('button').onclick=async()=>{if(lastDeleted&&!busy&&await persist(lastDeleted,'restore')){lastDeleted=null;find('todoUndo').hidden=true}};
  nav.onclick=()=>{if(isManager())return;view='todos';render()};
  const previousRender=render;
  render=function(){
    previousRender();nav.hidden=isManager();const active=view==='todos'&&!isManager();nav.classList.toggle('active',active);page.hidden=!active;if(!active)return;
    find('title').textContent='To-do';find('subtitle').textContent='';document.querySelector('.toolbar').style.display='none';
    for(const selector of ['.hero','#list','#weekOverview','#calendar','#focusTimer','#newVideo']){const element=document.querySelector(selector);if(element)element.hidden=true}
    document.querySelectorAll('main>.sectionline').forEach(element=>{element.hidden=true});
    if(!loaded&&!loading)load();
  };
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&view==='todos'&&!editor.open)load()});
  render();
}
