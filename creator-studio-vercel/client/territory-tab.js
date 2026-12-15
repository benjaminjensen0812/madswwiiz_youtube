import {mountTerritoryMap} from './territory-map.js';

const page=document.createElement('section');
page.id='territoryPage';
page.hidden=true;
document.querySelector('main').append(page);
let editor;
const before=render;
render=function() {
  before();
  const active=view==='territory' && !isManager();
  page.hidden=!active;
  if (!active) { editor?.leave(); return; }
  $('#title').textContent='Danmarkskort';
  $('#subtitle').textContent='';
  $('.toolbar').style.display='none';
  for (const selector of ['.hero','#list','#weekOverview','#calendar','#aiPlanner','#focusTimer','#newVideo']) {
    const element=$(selector);
    if (element) element.hidden=true;
  }
  document.querySelectorAll('main > .sectionline').forEach(element=>{element.hidden=true;});
  editor ||= mountTerritoryMap(page);
};
render();
