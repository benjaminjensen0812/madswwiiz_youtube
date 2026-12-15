(() => {
  const nav = document.createElement('button');
  nav.type = 'button';
  nav.dataset.view = 'graphics';
  nav.innerHTML = '◩ <span>Grafik</span>';
  document.querySelector('nav').append(nav);
  const page = document.querySelector('#graphicsPage');

  nav.onclick = () => {
    if (isManager()) return;
    view = 'graphics';
    render();
  };

  const submenu = document.createElement('div');
  submenu.id = 'graphicsSubmenu';
  submenu.setAttribute('aria-label', 'Grafikværktøjer');
  submenu.hidden = true;
  submenu.innerHTML = '<button type="button" data-graphics-view="trophy">Trophy Cabinet</button><button type="button" data-graphics-view="graphics">Stream overlay</button><button type="button" data-graphics-view="random-arrow">Tilfældig pil</button><button type="button" data-graphics-view="territory">Danmarkskort</button>';
  page.before(submenu);
  submenu.onclick = event => {
    const button = event.target.closest('[data-graphics-view]');
    if (!button || isManager()) return;
    view = button.dataset.graphicsView;
    render();
  };

  const previousRender = render;
  render = function () {
    previousRender();
    const inGraphics = ['graphics', 'trophy', 'random-arrow', 'territory'].includes(view) && !isManager();
    submenu.hidden = !inGraphics;
    nav.classList.toggle('active', inGraphics);
    for (const button of submenu.querySelectorAll('button')) {
      const selected = button.dataset.graphicsView === view;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
    const active = view === 'graphics' && !isManager();
    page.hidden = !active;
    if (!active) return;
    $('#title').textContent = 'Grafik';
    $('#subtitle').textContent = 'Lav et overlay til din stream eller video.';
    $('.toolbar').style.display = 'none';
    for (const selector of ['.hero', '#list', '#weekOverview', '#calendar', '#aiPlanner', '#focusTimer', '#newVideo']) {
      const element = $(selector);
      if (element) element.hidden = true;
    }
    document.querySelectorAll('main > .sectionline').forEach(element => { element.hidden = true; });
  };
  render();
})();
