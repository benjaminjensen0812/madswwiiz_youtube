(() => {
  const page = document.createElement('section');
  page.id = 'randomArrowPage';
  page.hidden = true;
  page.innerHTML = `
    <div class="ra-controls">
      <label>Pilens design<select id="ra-design"><option value="feather">Lang pil</option><option value="classic">Klassisk</option><option value="chevron">Chevron</option><option value="compass">Kompas</option></select></label>
      <label>Pilens farve<input id="ra-color" type="color" value="#111111"></label>
      <label>Pilens størrelse <output id="ra-size-value"></output><input id="ra-size" type="range" min="25" max="150" value="100"></label>
      <label>Kanttykkelse <output id="ra-stroke-value"></output><input id="ra-stroke" type="range" min="0" max="12" value="0" step="0.5"></label>
      <label>Kantfarve<input id="ra-stroke-color" type="color" value="#ffffff"></label>
      <label>Baggrund<select id="ra-background"><option value="light">Lys</option><option value="dark">Mørk</option><option value="solid">Ensfarvet</option><option value="image">Billede</option></select></label>
      <label>Baggrundsfarve<input id="ra-bg-color" type="color" value="#172337"></label>
      <label>Sløring <output id="ra-blur-value"></output><input id="ra-blur" type="range" min="0" max="100" value="0"></label>
      <label>Baggrundsbillede<input id="ra-image" type="file" accept="image/png,image/jpeg,image/webp"></label>
      <button type="button" id="ra-remove-image">Fjern billede</button>
      <button type="button" id="ra-fullscreen">Fuldskærm</button>
      <p class="ra-upload-status" role="status"></p>
    </div>
    <div class="ra-stage" data-background="light">
      <div class="ra-image-layer" aria-hidden="true"></div>
      <button type="button" class="ra-close" aria-label="Luk fuldskærm">×</button>
      <div class="ra-dial">

        <svg class="ra-arrow" viewBox="0 0 200 200" aria-hidden="true"><path></path></svg>

      </div>
      <div class="ra-bottom">
        <p class="ra-result" role="status">Klar til at dreje</p>

      </div>
    </div>`;
  document.querySelector('main').append(page);
  const find = selector => page.querySelector(selector);
  const stage = find('.ra-stage');
  const arrow = find('.ra-arrow');
  const result = find('.ra-result');
  const fullscreen = find('#ra-fullscreen');
  const paths = {
    feather:'M100 7 L130 47 L105 47 L105 117 L120 132 L120 147 L100 127 L80 147 L80 132 L95 117 L95 47 L70 47 Z M100 132 L120 152 L120 167 L100 147 L80 167 L80 152 Z',
    classic:'M100 12 L145 73 L116 73 L116 183 L84 183 L84 73 L55 73 Z',
    chevron:'M100 15 L156 91 L128 110 L111 85 L111 183 L89 183 L89 85 L72 110 L44 91 Z',
    compass:'M100 10 L130 158 L100 135 L70 158 Z',
  };
  let angle = 0;
  let spinning = false;
  let animation = null;
  const controls = [...page.querySelectorAll('.ra-controls input:not([type=file]),.ra-controls select')];
  let backgroundImage = '';
  try {
    const saved = JSON.parse(localStorage.getItem('creator-random-arrow-v2'));
    for (const control of controls) {
      const value = saved?.[control.id];
      if (typeof value !== 'string') continue;
      if (control.type === 'range' && Number.isFinite(Number(value))) {
        control.value = String(Math.max(Number(control.min), Math.min(Number(control.max), Number(value))));
      }
      if (control.type === 'color' && /^#[0-9a-f]{6}$/i.test(value)) control.value = value;
      if (control.tagName === 'SELECT' && [...control.options].some(option => option.value === value)) control.value = value;
    }
  } catch {}
  try {
    const savedImage = localStorage.getItem('creator-arrow-background');
    if (savedImage?.startsWith('data:image/')) backgroundImage = savedImage;
  } catch {}
  function updateDesign() {
    arrow.querySelector('path').setAttribute('d', paths[find('#ra-design').value]);
    stage.style.setProperty('--ra-arrow', find('#ra-color').value);
    stage.style.setProperty('--ra-background', find('#ra-bg-color').value);
    stage.dataset.background = find('#ra-background').value;
    const blur = Number(find('#ra-blur').value);
    stage.style.setProperty('--ra-blur', (blur * 0.4) + 'px');
    find('.ra-dial').style.transform = 'scale(' + Number(find('#ra-size').value)/100 + ')';
    const path = arrow.querySelector('path');
    path.setAttribute('stroke', find('#ra-stroke-color').value);
    path.setAttribute('stroke-width', find('#ra-stroke').value);
    path.setAttribute('stroke-linejoin', 'round');
    find('#ra-size-value').textContent = find('#ra-size').value + ' %';
    find('#ra-stroke-value').textContent = find('#ra-stroke').value;
    find('#ra-blur-value').textContent = blur + ' %';
    find('.ra-image-layer').style.backgroundImage = stage.dataset.background === 'image' && backgroundImage ? 'url("'+backgroundImage+'")' : '';
    find('#ra-remove-image').disabled = !backgroundImage;
    try { localStorage.setItem('creator-random-arrow-v2', JSON.stringify(Object.fromEntries(controls.map(input => [input.id,input.value])))); }
    catch {}
  }
  controls.forEach(control => control.addEventListener('input',updateDesign));
  updateDesign();

  find('#ra-image').addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const status = find('.ra-upload-status');
    if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 12*1024*1024) {
      status.textContent = 'Vælg PNG, JPG eller WebP på højst 12 MB.';
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height = Math.max(1,Math.round(image.naturalHeight*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      backgroundImage = canvas.toDataURL('image/webp',.85);
      find('#ra-background').value = 'image';
      status.textContent = '';
      try { localStorage.setItem('creator-arrow-background',backgroundImage); }
      catch { status.textContent = 'Billedet vises nu, men browseren kunne ikke gemme det til næste gang.'; }
      updateDesign();
    } catch { status.textContent = 'Billedet kunne ikke åbnes.'; }
    finally { URL.revokeObjectURL(url); }
  });
  find('#ra-remove-image').onclick = () => {
    backgroundImage = '';
    try { localStorage.removeItem('creator-arrow-background'); } catch {}
    find('#ra-background').value = 'light';
    updateDesign();
  };

  async function spinArrow() {
    if (spinning) return;
    spinning = true;
    result.textContent = 'Pilen drejer…';
    const random = crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
    const target = random * 360;
    const next = angle + 360 * 6 + ((target - angle % 360 + 360) % 360);
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 3800;
    animation = arrow.animate([{transform:'rotate('+angle+'deg)'},{transform:'rotate('+next+'deg)'}], {
      duration, easing:'cubic-bezier(.12,.65,.14,1)', fill:'forwards',
    });
    try {
      await animation.finished;
      angle = target;
      arrow.style.transform = 'rotate('+angle+'deg)';
      animation.cancel();
      const direction = ['op','op til højre','til højre','ned til højre','ned','ned til venstre','til venstre','op til venstre'][Math.round(angle/45)%8];
      result.textContent = 'Pilen peger '+direction+' · '+Math.floor(angle)+'°';
    } catch { result.textContent = 'Klar til at dreje'; }
    finally {
      animation = null;
      spinning = false;
    }
  };
  stage.addEventListener('click',event => {
    if (event.target.closest('button')) return;
    spinArrow();
  });
  stage.tabIndex = 0;
  stage.setAttribute('aria-label','Klik eller tryk mellemrum for at dreje pilen');
  stage.addEventListener('keydown',event => {
    if (event.target !== stage || ![' ','Enter'].includes(event.key)) return;
    event.preventDefault();
    spinArrow();
  });
  let expanded = false;
  function setExpanded(value) {
    expanded = value;
    stage.classList.toggle('ra-expanded',value);
    document.body.classList.toggle('randomArrowFullscreen',value);
    fullscreen.textContent = value ? 'Luk fuldskærm' : 'Fuldskærm';
  }
  fullscreen.onclick = async () => {
    if (document.fullscreenElement === stage) {
      await document.exitFullscreen().catch(() => {});
    } else if (expanded) setExpanded(false);
    else {
      try {
        if (!stage.requestFullscreen) throw new Error('Fullscreen unavailable');
        await stage.requestFullscreen();
      } catch { setExpanded(true); }
    }
  };
  find('.ra-close').onclick = () => fullscreen.click();
  document.addEventListener('fullscreenchange',() => {
    fullscreen.textContent = document.fullscreenElement === stage || expanded ? 'Luk fuldskærm' : 'Fuldskærm';
  });
  document.addEventListener('keydown',event => {
    if (event.key==='Escape' && expanded) setExpanded(false);
  });

  const before = render;
  render = function () {
    before();
    const active = view==='random-arrow' && !isManager();
    page.hidden = !active;
    if (!active) {
      if (expanded) setExpanded(false);
      return;
    }
    $('#title').textContent = 'Tilfældig pil';
    $('#subtitle').textContent = '';
    $('.toolbar').style.display = 'none';
    for (const selector of ['.hero','#list','#weekOverview','#calendar','#aiPlanner','#focusTimer','#newVideo']) {
      const element = $(selector);
      if (element) element.hidden = true;
    }
    document.querySelectorAll('main > .sectionline').forEach(element => { element.hidden = true; });
  };
  render();
})();
