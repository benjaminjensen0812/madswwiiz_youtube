import {mountTrophyEditor} from './trophy-editor.js';
import {mountTodos} from './todos.js';

const page = document.createElement('section');
page.id = 'trophyCabinet';
page.hidden = true;
document.querySelector('main').append(page);
let mounted = false;
const previousRender = render;
render = function () {
  previousRender();
  const active = view === 'trophy' && !isManager();
  page.hidden = !active;
  if (!active) return;
  $('#title').textContent = 'Trophy Cabinet';
  $('#subtitle').textContent = '';
  $('.toolbar').style.display = 'none';
  for (const selector of ['.hero','#list','#weekOverview','#calendar','#aiPlanner','#focusTimer','#newVideo']) {
    const element = $(selector);
    if (element) element.hidden = true;
  }
  document.querySelectorAll('main > .sectionline').forEach(element => { element.hidden = true; });
  if (!mounted) {
    mountTrophyEditor(page);
    mounted = true;
  }
};
render();
mountTodos();
