import {categories, trophies, themes, illustrated} from './trophy-data.js';
import {WIDTH, HEIGHT, layout, drawCabinet} from './trophy-render.js';

const catalog = new Map(trophies.map(trophy => [trophy.id,trophy]));
const makeShelf = (y, count = 7) => ({y, slots:Array(count).fill(null)});
const newCabinet = () => ({
  id:crypto.randomUUID(), name:'Nyt trofæskab', title:'TROFÆSKAB', theme:'classic',
  font:'sport', titleSize:94, titleColor:themes.classic[4], titleY:9, align:'center', titleVisible:true,
  titleShadow:true, skin:null, colors:null, shelves:[makeShelf(34),makeShelf(63),makeShelf(93)],
});
const normalized = text => text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const percent = n => n + '%';

export function createTrophyImageLoader(makeImage = () => new Image()) {
  const cache = new Map();
  return function imageFor(source) {
    if (cache.has(source)) return cache.get(source);
    const pending = (async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const image = makeImage();
        image.src = attempt && source.startsWith('/trophy-assets/')
          ? source + '?retry=' + Date.now() : source;
        try {
          await image.decode();
          return image;
        } catch {
          // Retry once, then allow the next click to try loading again.
        }
      }
      cache.delete(source);
      return null;
    })();
    cache.set(source,pending);
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    return pending;
  };
}

function openStorage() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('creator-studio-trophy-cabinets',1);
    request.onupgradeneeded = () => request.result.createObjectStore('cabinets',{keyPath:'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transact(db, mode, operation) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction('cabinets',mode);
    const request = operation(tx.objectStore('cabinets'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}

async function readUpload(file, maxSide) {
  if (!file || !['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 12*1024*1024) {
    throw new Error('Vælg en PNG-, JPG- eller WebP-fil på højst 12 MB.');
  }
  const objectURL = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectURL;
    await image.decode();
    const scale = Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height = Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    if (maxSide < WIDTH) {
      const {width,height} = canvas;
      const {data} = ctx.getImageData(0,0,width,height);
      let left=width, right=0, top=height, bottom=0;
      for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
        if (data[(y*width+x)*4+3] < 16) continue;
        left=Math.min(left,x); right=Math.max(right,x);
        top=Math.min(top,y); bottom=Math.max(bottom,y);
      }
      if (top>bottom) throw new Error('Billedet er helt gennemsigtigt.');
      const cutout = document.createElement('canvas');
      cutout.width=right-left+1;
      cutout.height=bottom-top+1;
      cutout.getContext('2d').drawImage(canvas,left,top,cutout.width,cutout.height,0,0,cutout.width,cutout.height);
      return cutout.toDataURL('image/webp',.94);
    }
    return canvas.toDataURL('image/webp',.94);
  } finally { URL.revokeObjectURL(objectURL); }
}

export function mountTrophyEditor(root) {
  root.innerHTML = `
    <div class="tc-header">
      <div><span class="tc-kicker">CREATOR STUDIO / DESIGNVÆRKTØJ</span><h2>Trophy Cabinet</h2><p>Byg et trofæskab og eksportér det som grafik til din video.</p></div>
      <div class="tc-actions"><button type="button" data-action="new">＋ Nyt skab</button><button type="button" data-action="save">Gem</button><button type="button" class="tc-primary" data-action="download">↓ Download Cabinet</button></div>
    </div>
    <div class="tc-project">
      <label>Gemte skabe<select id="tc-saved"><option value="">Vælg et skab…</option></select></label>
      <label>Projektnavn<input id="tc-name" maxlength="80"></label>
      <div class="tc-actions"><button type="button" data-action="duplicate">Duplikér</button><button type="button" data-action="delete">Slet</button></div>
    </div>
    <div class="tc-work">
      <section class="tc-preview" aria-labelledby="tc-preview-title">
        <div class="tc-preview-bar"><h3 id="tc-preview-title">Forhåndsvisning</h3><span>1920 × 1080 · 16:9</span></div>
        <div class="tc-stage"><canvas width="${WIDTH}" height="${HEIGHT}" aria-label="Trofæskab"></canvas><div class="tc-slots"></div></div>
        <div class="tc-preview-bar tc-preview-footer"><span id="tc-selection"></span><div class="tc-actions">
          <button type="button" data-action="undo">Fortryd</button><button type="button" data-action="redo">Gendan</button>
          <button type="button" data-action="preview" aria-pressed="false">Skjul pladser</button>
        </div></div>
        <p class="tc-status" role="status"></p>
      </section>
      <section class="tc-library">
        <h3>Trofæbibliotek <span>${trophies.length}</span></h3>
        <label>Søg<input id="tc-query" type="search" placeholder="Trofæ, turnering eller land…"></label>
        <label>Kategori<select id="tc-category"><option value="">Alle kategorier</option>${Object.entries(categories).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')}</select></label>
        <div class="tc-trophies"></div>
        <p class="tc-note">Billeder fra Wikimedia Commons og AI-illustrationer. <a href="/trophy-assets/kilder.html" target="_blank" rel="noopener" style="color:inherit">Kilder og licenser</a></p>
        <label>Eget trofæbillede<input id="tc-trophy-upload" type="file" accept="image/png,image/jpeg,image/webp"></label>
      </section>
      <section class="tc-controls">
        <h3>Tilpas skabet</h3>
        <details open><summary>Tema og skin</summary>
          <label>Tema<select data-setting="theme">${Object.entries(themes).map(([id,[name]])=>'<option value="'+id+'">'+name+'</option>').join('')}</select></label>
          <div class="tc-colors"><label>Ramme<input type="color" data-color="frame"></label><label>Bagvæg<input type="color" data-color="back"></label><label>Hylde<input type="color" data-color="shelf"></label></div>
          <label>Upload skin<input id="tc-skin" type="file" accept="image/png,image/jpeg,image/webp"></label>
          <p id="tc-skin-note" class="tc-note">PNG, JPG eller WebP · maks. 12 MB · 16:9 anbefales</p>
          <button type="button" data-action="remove-skin">Fjern skin</button>
        </details>
        <details><summary>Titel og typografi</summary>
          <label>Titel<input data-setting="title" maxlength="90"></label>
          <div class="tc-two"><label>Skrifttype<select data-setting="font"><option value="sport">Sport</option><option value="classic">Klassisk</option><option value="modern">Moderne</option></select></label>
          <label>Justering<select data-setting="align"><option value="left">Venstre</option><option value="center">Centreret</option><option value="right">Højre</option></select></label></div>
          <label>Størrelse<input type="range" min="36" max="156" data-setting="titleSize"></label>
          <label>Højde<input type="range" min="4" max="95" data-setting="titleY"></label>
          <div class="tc-colors"><label>Tekstfarve<input type="color" data-setting="titleColor"></label><label><input type="checkbox" data-setting="titleVisible"> Vis titel</label><label><input type="checkbox" data-setting="titleShadow"> Skygge</label></div>
        </details>
        <details open><summary>Hylder og pladser</summary>
          <label>Antal hylder<select id="tc-rows">${[1,2,3,4,5].map(n=>'<option>'+n+'</option>').join('')}</select></label>
          <label>Valgt hylde<select id="tc-row"></select></label>
          <label>Pladser på hylden<select id="tc-columns">${Array.from({length:12},(_,i)=>'<option>'+(i+1)+'</option>').join('')}</select></label>
          <label id="tc-shelf-height-label">Hyldens højde i skin<input type="range" id="tc-shelf-height" min="5" max="98"></label>
        </details>
        <details open><summary>Valgt trofæ</summary>
          <label>Størrelse<input id="tc-size" type="range" min="30" max="100"></label>
          <label>Placering til siden<input id="tc-offset" type="range" min="-5" max="5"></label>
          <div class="tc-actions"><button type="button" data-action="move" aria-pressed="false">Flyt</button><button type="button" data-action="remove">Fjern</button><button type="button" data-action="clear">Tøm skab</button></div>
        </details>
      </section>
    </div>`;
  const find = selector => root.querySelector(selector);
  const canvas = find('canvas');
  const slotLayer = find('.tc-slots');
  const status = find('.tc-status');
  const saved = find('#tc-saved');
  const action = key => find('[data-action="'+key+'"]');
  let design = newCabinet(), skin, selected = [0,0], moving = false, cleanPreview = false, busy = false;
  let uploadTarget = null;
  let epoch = 0;
  let savedStamp = JSON.stringify(design);
  const undo = [], redo = [];
  const imageFor = createTrophyImageLoader();
  const db = openStorage().catch(() => null);
  const message = text => { status.textContent = text; };
  const currentSlot = () => design.shelves[selected[0]].slots[selected[1]];

  async function render() {
    const version = ++epoch;
    const images = new Map();
    const items = design.shelves.flatMap(shelf => shelf.slots.filter(Boolean));
    const [loadedSkin, texture] = await Promise.all([
      design.skin ? imageFor(design.skin) : null,
      design.skin ? null : imageFor('/trophy-assets/walnut.webp'),
      ...items.map(async slot => {
        const url = slot.asset || '/trophy-assets/'+slot.id+'.webp';
        images.set(slot.asset || slot.id,await imageFor(url));
      }),
    ]);
    if (version!==epoch) return false;
    skin = loadedSkin;
    drawCabinet(canvas,design,skin,images,texture);
    renderSlots();
    const missing = items.filter(slot => !images.get(slot.asset || slot.id));
    if (missing.length) message('Kunne ikke hente billedet til '+missing.map(slot=>slot.name).join(', ')+'. Klik på trofæet i biblioteket for at prøve igen.');
    return (!design.skin || Boolean(skin)) && !missing.length;
  }

  function renderSlots() {
    const active = document.activeElement?.dataset.tcSlot;
    const {shelves} = layout(design,skin);
    slotLayer.hidden = cleanPreview;
    slotLayer.replaceChildren(...shelves.flatMap((shelf,row) => shelf.slots.map((point,col) => {
      const slot = design.shelves[row].slots[col];
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.tcSlot = row+':'+col;
      button.className = 'tc-slot';
      button.style.left = percent(point.x/WIDTH*100);
      button.style.top = percent((point.y-point.h)/HEIGHT*100);
      button.style.width = percent(point.w/WIDTH*100);
      button.style.height = percent(point.h/HEIGHT*100);
      button.setAttribute('aria-label', 'Hylde '+(row+1)+', plads '+(col+1)+' · '+(slot?.name || 'Tom'));
      button.setAttribute('aria-pressed',String(row===selected[0]&&col===selected[1]));
      button.dataset.filled = String(Boolean(slot));
      if (!slot) button.textContent = '+';
      return button;
    })));
    if (active) slotLayer.querySelector('[data-tc-slot="'+active+'"]')?.focus({preventScroll:true});
  }

  function syncControls() {
    const row = selected[0];
    const slot = currentSlot();
    find('#tc-name').value = design.name;
    for (const input of root.querySelectorAll('[data-setting]')) {
      if (input.type==='checkbox') input.checked = design[input.dataset.setting];
      else input.value = design[input.dataset.setting];
    }
    const [,frame,back,shelf] = themes[design.theme];
    for (const input of root.querySelectorAll('[data-color]')) {
      input.value = (design.colors || {frame,back,shelf})[input.dataset.color];
      input.disabled = Boolean(design.skin);
    }
    find('#tc-rows').value = design.shelves.length;
    find('#tc-row').replaceChildren(...design.shelves.map((_,i) => new Option('Hylde '+(i+1),i)));
    find('#tc-row').value = row;
    find('#tc-columns').value = design.shelves[row].slots.length;
    const height = find('#tc-shelf-height');
    height.min = row ? design.shelves[row-1].y+5 : 5;
    height.max = row<design.shelves.length-1 ? design.shelves[row+1].y-5 : 98;
    height.value = design.shelves[row].y;
    find('#tc-shelf-height-label').hidden = !design.skin;
    action('delete').disabled = saved.value!==design.id;
    action('remove-skin').hidden = !design.skin;
    find('#tc-size').value = slot?.scale || 100;
    find('#tc-offset').value = slot?.offset || 0;
    find('#tc-size').disabled = find('#tc-offset').disabled = !slot;
    action('move').disabled = action('remove').disabled = !slot;
    action('move').setAttribute('aria-pressed',String(moving));
    action('undo').disabled = !undo.length;
    action('redo').disabled = !redo.length;
    find('#tc-selection').textContent = moving ? 'Klik på den nye plads' : 'Hylde '+(row+1)+' · plads '+(selected[1]+1)+(slot ? ' · '+slot.name : ' · vælg et trofæ');
  }

  function normalizeSelection() {
    selected[0] = Math.min(selected[0],design.shelves.length-1);
    selected[1] = Math.min(selected[1],design.shelves[selected[0]].slots.length-1);
  }

  function rememberEdit() {
    undo.push(structuredClone(design));
    if (undo.length>20) undo.shift();
    redo.length = 0;
  }

  function commit(change) {
    rememberEdit();
    change();
    normalizeSelection();
    moving = false;
    syncControls();
    return render();
  }

  async function place(trophy, asset, target = selected) {
    message('Henter '+trophy.name+'…');
    const image = await imageFor(asset || '/trophy-assets/'+trophy.id+'.webp');
    renderLibrary();
    if (!image) throw new Error('Billedet til '+trophy.name+' kunne ikke hentes. Klik på trofæet igen for at prøve på ny.');
    const [row,col] = target;
    const rendered = await commit(() => { design.shelves[row].slots[col] = {id:trophy.id,name:trophy.name,scale:100,offset:0,asset}; });
    if (rendered) message(trophy.name+' er placeret.');
  }

  function renderLibrary() {
    const query = normalized(find('#tc-query').value.trim());
    const category = find('#tc-category').value;
    const results = trophies.filter(trophy =>
      (!category || category===trophy.category) &&
      normalized([trophy.name,trophy.region,categories[trophy.category],trophy.keywords].join(' ')).includes(query));
    const items = results.map(trophy => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.trophy = trophy.id;
      const description = document.createElement('span');
      description.innerHTML = '<strong></strong><small></small>';
      description.firstElementChild.textContent = trophy.name;
      const ready = illustrated.has(trophy.id);
      description.lastElementChild.textContent = trophy.region+' · '+categories[trophy.category]+(ready?'':' · Upload billede');
      if (ready) {
        const preview = document.createElement('span');
        preview.className = 'tc-missing';
        preview.textContent = '…';
        preview.setAttribute('aria-hidden','true');
        button.append(preview);
        imageFor('/trophy-assets/'+trophy.id+'.webp').then(image => {
          if (!preview.isConnected) return;
          if (!image) {
            preview.textContent = '↻';
            description.lastElementChild.textContent = trophy.region+' · Billede utilgængeligt · Klik for at prøve igen';
            return;
          }
          const thumbnail = image.cloneNode();
          thumbnail.alt = '';
          preview.replaceWith(thumbnail);
        });
      } else {
        const missing = document.createElement('span');
        missing.className = 'tc-missing';
        missing.textContent = '+';
        missing.setAttribute('aria-hidden','true');
        button.append(missing);
      }
      button.append(description);
      return button;
    });
    if (!items.length) {
      const empty = document.createElement('p');
      empty.textContent = 'Ingen trofæer passer til søgningen.';
      items.push(empty);
    }
    find('.tc-trophies').replaceChildren(...items);
  }

  async function reloadList() {
    const connection = await db;
    if (!connection) throw new Error('Browseren kunne ikke åbne lokal lagring.');
    const items = await transact(connection,'readonly',store => store.getAll());
    items.sort((a,b)=>a.name.localeCompare(b.name,'da'));
    saved.replaceChildren(new Option('Vælg et skab…',''),...items.map(item=>new Option(item.name,item.id)));
    saved.value = items.some(item=>item.id===design.id) ? design.id : '';
  }

  async function storeDesign() {
    const connection = await db;
    if (!connection) throw new Error('Lokal lagring er utilgængelig.');
    const snapshot = structuredClone(design);
    snapshot.name = snapshot.name.trim() || 'Nyt trofæskab';
    await transact(connection,'readwrite',store=>store.put(snapshot));
    savedStamp = JSON.stringify(snapshot);
    design.name = snapshot.name;
    try { localStorage.setItem('creator-last-trophy-cabinet',snapshot.id); } catch {}
    await reloadList();
    syncControls();
    message('Trofæskabet er gemt i denne browser.');
  }

  function selectDesign(next) {
    design = next;
    savedStamp = JSON.stringify(next);
    selected = [0,0];
    undo.length = redo.length = 0;
    moving = false;
    syncControls();
    render();
  }

  function allowDiscard() {
    const dirty = savedStamp!==JSON.stringify(design);
    return !dirty || confirm('Du har ændringer, der ikke er gemt. Vil du fortsætte?');
  }

  async function loadDesign(id) {
    const connection = await db;
    if (!connection) return;
    const next = await transact(connection,'readonly',store=>store.get(id));
    if (next) {
      saved.value = id;
      selectDesign(next);
      try { localStorage.setItem('creator-last-trophy-cabinet',id); } catch {}
    }
  }

  async function exclusive(work) {
    if (busy) return;
    busy = true;
    root.inert = true;
    try { await work(); }
    catch (error) { message(error.message || 'Handlingen kunne ikke gennemføres.'); }
    finally { root.inert = false; busy = false; }
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || busy) return;
    if (button.dataset.tcSlot) {
      const target = button.dataset.tcSlot.split(':').map(Number);
      if (moving) {
        const [row,col] = selected;
        commit(() => {
          const targetShelf = design.shelves[target[0]];
          [targetShelf.slots[target[1]],design.shelves[row].slots[col]] = [currentSlot(),targetShelf.slots[target[1]]];
          selected = target;
        });
        message('Trofæet er flyttet.');
      } else {
        selected = target;
        syncControls();
        renderSlots();
      }
      return;
    }
    if (button.dataset.trophy) {
      const trophy = catalog.get(button.dataset.trophy);
      if (illustrated.has(trophy.id)) exclusive(() => place(trophy));
      else {
        uploadTarget = trophy;
        find('#tc-trophy-upload').click();
      }
      return;
    }
    const key = button.dataset.action;
    if (key==='move') {
      moving = !moving;
      syncControls();
    } else if (key==='remove') {
      commit(() => { design.shelves[selected[0]].slots[selected[1]] = null; });
    } else if (key==='clear' && confirm('Fjern alle trofæer fra skabet?')) {
      commit(() => design.shelves.forEach(shelf => shelf.slots.fill(null)));
    } else if (key==='remove-skin') {
      commit(() => { design.skin = null; design.titleVisible = true; });
    } else if (key==='preview') {
      cleanPreview = !cleanPreview;
      button.setAttribute('aria-pressed',String(cleanPreview));
      button.textContent = cleanPreview ? 'Vis pladser' : 'Skjul pladser';
      renderSlots();
    } else if (key==='undo' || key==='redo') {
      const from = key==='undo'?undo:redo, to = key==='undo'?redo:undo;
      if (!from.length) return;
      to.push(design);
      design = {...from.pop(),name:design.name};
      normalizeSelection();
      moving = false;
      syncControls();
      render();
    } else if (key==='new' && allowDiscard()) {
      selectDesign(newCabinet());
      saved.value = '';
      syncControls();
    } else if (key==='save') exclusive(storeDesign);
    else if (key==='duplicate') exclusive(async () => {
      selectDesign({...structuredClone(design),id:crypto.randomUUID(),name:design.name.slice(0,72)+' (kopi)'});
      await storeDesign();
    });
    else if (key==='delete' && saved.value===design.id && confirm('Slet dette gemte trofæskab?')) exclusive(async () => {
      const connection = await db;
      await transact(connection,'readwrite',store=>store.delete(design.id));
      selectDesign(newCabinet());
      await reloadList();
      message('Trofæskabet er slettet.');
    });
    else if (key==='download') exclusive(async () => {
      if (!await render()) throw new Error('Et eller flere billeder kunne ikke indlæses. Prøv igen, før du downloader skabet.');
      const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if (!blob) throw new Error('PNG-filen kunne ikke dannes.');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = (design.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim() || 'Trofaeskab')+'.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      message('PNG eksporteret · 1920 × 1080.');
    });
  });

  root.addEventListener('change', event => {
    const input = event.target;
    const setting = input.dataset.setting;
    if (setting==='title') return;
    if (setting) {
      commit(() => {
        design[setting] = input.type==='checkbox' ? input.checked : input.type==='range' ? Number(input.value) : input.value;
        if (setting==='theme') {
          design.colors = null;
          design.titleColor = themes[design.theme][4];
        }
      });
      return;
    }
    if (input.dataset.color) {
      commit(() => {
        const [,frame,back,shelf] = themes[design.theme];
        design.colors ||= {frame,back,shelf};
        design.colors[input.dataset.color] = input.value;
      });
      return;
    }
    if (input===saved) {
      const id = saved.value;
      if (id && allowDiscard()) exclusive(()=>loadDesign(id));
      else reloadList().catch(error=>message(error.message));
    } else if (input.id==='tc-category') renderLibrary();
    else if (input.id==='tc-row') {
      selected = [Number(input.value),0];
      moving = false;
      syncControls();
      renderSlots();
    } else if (input.id==='tc-rows') {
      const count = Number(input.value);
      if (design.shelves.slice(count).some(row=>row.slots.some(Boolean)) && !confirm('Fjern hylderne og deres trofæer?')) return syncControls();
      commit(() => {
        design.shelves = Array.from({length:count},(_,i)=>{
          const y = 12+Math.round(81*(i+1)/count);
          return {...(design.shelves[i] || makeShelf(y)),y};
        });
      });
    } else if (input.id==='tc-columns') {
      const slots = design.shelves[selected[0]].slots;
      const count = Number(input.value);
      if (slots.slice(count).some(Boolean) && !confirm('Fjern pladserne og deres trofæer?')) return syncControls();
      commit(()=>{design.shelves[selected[0]].slots=Array.from({length:count},(_,i)=>slots[i]||null);});
    } else if (input.id==='tc-shelf-height') {
      commit(()=>{design.shelves[selected[0]].y=Number(input.value);});
    } else if (input.id==='tc-size' || input.id==='tc-offset') {
      if (currentSlot()) commit(()=>{currentSlot()[input.id==='tc-size'?'scale':'offset']=Number(input.value);});
    } else if (input.id==='tc-skin' || input.id==='tc-trophy-upload') {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      const isSkin = input.id==='tc-skin';
      const trophy = uploadTarget || {id:'custom',name:'Eget trofæ'};
      const target = [...selected];
      uploadTarget = null;
      exclusive(async () => {
        const asset = await readUpload(file,isSkin?WIDTH:700);
        if (isSkin) {
          commit(()=>{design.skin=asset;design.titleVisible=false;});
          message('Skin tilføjet. Justér hyldernes højde, så trofæerne står rigtigt.');
        } else await place(trophy,asset,target);
      });
    }
  });

  find('#tc-trophy-upload').addEventListener('click', event => { if (event.isTrusted) uploadTarget=null; });
  find('#tc-name').addEventListener('input',event=>{design.name=event.target.value;});
  const titleInput = find('[data-setting="title"]');
  let editingTitle = false;
  titleInput.addEventListener('blur',()=>{editingTitle=false;});
  titleInput.addEventListener('input',()=>{
    if (!editingTitle) rememberEdit();
    editingTitle = true;
    design.title = titleInput.value;
    action('undo').disabled = false;
    action('redo').disabled = true;
    render();
  });
  find('#tc-query').addEventListener('input',renderLibrary);
  syncControls();
  renderLibrary();
  render();
  exclusive(async () => {
    await reloadList();
    const last = localStorage.getItem('creator-last-trophy-cabinet');
    if (last) await loadDesign(last);
    if (saved.value) message('Dit senest gemte skab er åbnet.');
  });
}
