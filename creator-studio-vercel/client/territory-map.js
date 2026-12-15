import {mapData} from './territory-data.js';
import {clubs, initialOwnership, validOwnership, canConquer, conquer, neighbours, landShare} from './territory-game.js';

const STORAGE_KEY = 'creator-superliga-territory-2026-27-v1';
const NS = 'http://www.w3.org/2000/svg';

export function mountTerritoryMap(page) {
  page.innerHTML = `
    <div class="tm-surface">
      <div class="tm-top">
        <div><span class="tm-season">SUPERLIGA · 2026/27</span><h2>Danmarkskort</h2></div>
        <div class="tm-tools">
          <button type="button" data-tm-action="clear" hidden>Vælg andet hold</button>
          <button type="button" data-tm-action="fullscreen">Fuldskærm</button>
          <button type="button" data-tm-action="reset">Nulstil kort</button>
        </div>
      </div>
      <div class="tm-layout">
        <section class="tm-map" aria-label="Danmark fordelt på klubber">
          <div class="tm-map-caption"><span class="tm-survivors"></span><span class="tm-connection-key"><i></i> Bro / øforbindelse</span></div>
          <svg viewBox="0 0 900 780" class="tm-svg" role="group" aria-label="Vælg et klubområde på Danmarkskortet"></svg>
          <p class="tm-map-note">Spilområder omkring klubberne · stiplede ruter forbinder øerne</p>
        </section>
        <section class="tm-panel" aria-label="Erobring og kluboversigt">
          <div class="tm-instructions"><span class="tm-step">01</span><h3>Vælg et hold på kortet</h3><p>Vælg derefter et tilstødende område, som holdet skal overtage.</p></div>
          <div class="tm-selection"></div>
          <div class="tm-targets"></div>
          <div class="tm-confirm"></div>
          <p class="tm-message" role="status" aria-live="polite"></p>
          <h3 class="tm-roster-title">Klubbernes territorier</h3>
          <div class="tm-roster"></div>
        </section>
      </div>
      <div class="tm-footer"><span class="tm-storage">Gemmes automatisk i denne browser</span><span>Du bestemmer alle erobringer</span></div>
      <dialog class="tm-reset" aria-labelledby="tm-reset-title">
        <h3 id="tm-reset-title">Nulstil Danmarkskortet?</h3>
        <p>Alle 12 klubber får deres oprindelige områder tilbage.</p>
        <div class="tm-tools"><button type="button" data-tm-action="cancel-reset">Behold kort</button><button type="button" class="tm-danger" data-tm-action="confirm-reset">Nulstil kortet</button></div>
      </dialog>
    </div>`;
  const find = selector => page.querySelector(selector);
  const surface = find('.tm-surface');
  const svg = find('svg');
  const resetDialog = find('dialog');
  let owners = initialOwnership();
  let attacker = null;
  let target = null;
  let expanded = false;
  let persistenceAvailable = true;

  function readSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return initialOwnership();
      const saved = JSON.parse(raw);
      if (saved.version !== 1 || !validOwnership(saved.owners)) throw new Error('Invalid map');
      return saved.owners;
    } catch {
      persistenceAvailable = false;
      return null;
    }
  }
  const saved = readSaved();
  if (saved) owners = saved;
  const notify = message => { find('.tm-message').textContent = message; };

  function persist(next) {
    try {
      localStorage.setItem(STORAGE_KEY,JSON.stringify({version:1,owners:next}));
      persistenceAvailable = true;
    } catch { persistenceAvailable = false; }
    owners = next;
    find('.tm-storage').textContent = persistenceAvailable ?
      'Gemt automatisk i denne browser' : 'Kun gemt i denne visning · browserens lagring er utilgængelig';
  }

  function element(tag, attributes = {}, text) {
    const item = document.createElementNS(NS,tag);
    for (const [name,value] of Object.entries(attributes)) item.setAttribute(name,String(value));
    if (text) item.textContent = text;
    return item;
  }

  function drawMap() {
    const focus = document.activeElement?.closest('[data-tm-owner]')?.dataset.tmOwner;
    svg.replaceChildren();
    const defs = element('defs');
    const shadow = element('filter',{id:'tm-land-shadow',x:'-10%',y:'-10%',width:'120%',height:'130%'});
    shadow.append(element('feDropShadow',{dx:0,dy:7,stdDeviation:5,'flood-color':'#001a38','flood-opacity':'.4'}));
    defs.append(shadow);
    svg.append(defs);
    svg.append(element('path',{d:mapData.coast,fill:'#123c57',transform:'translate(0 7)',filter:'url(#tm-land-shadow)'}));
    clubs.forEach((region,index) => {
      const owner = owners[index];
      const allowed = attacker !== null && canConquer(owners,attacker,owner);
      const path = element('path',{
        d:region.path,fill:clubs[owner].color,'data-tm-owner':owner,
        class:'tm-region'+(attacker===owner?' tm-selected':'')+(target===owner?' tm-target':'')+(allowed?' tm-adjacent':''),
        tabindex:0,role:'button','aria-label':region.name+'s startområde · ejes af '+clubs[owner].name,
        'aria-pressed':attacker===owner || target===owner,
      });
      path.append(element('title',{},clubs[owner].name+' · '+region.name+'s startområde'));
      svg.append(path);
    });
    const outlines = element('g',{'pointer-events':'none'});
    for (const border of mapData.borders) {
      if (owners[border.a] === owners[border.b]) continue;
      outlines.append(element('path',{d:border.path,class:'tm-border'}));
    }
    outlines.append(element('path',{d:mapData.coast,class:'tm-coast'}));
    svg.append(outlines);
    for (const link of mapData.links) {
      const [start,end] = link.points;
      const route = element('g',{'pointer-events':'none'});
      const different = owners[link.a] !== owners[link.b];
      route.append(element('path',{d:'M'+start.join(',')+'L'+end.join(','),class:'tm-route'+(different?'':' tm-route-owned')}));
      for (const point of link.points) route.append(element('circle',{cx:point[0],cy:point[1],r:3.5,class:'tm-route-end'}));
      route.append(element('title',{},link.name+' · '+clubs[owners[link.a]].name+' ↔ '+clubs[owners[link.b]].name));
      svg.append(route);
    }
    const bornholm = element('path',{
      d:'M'+mapData.bornholmRoute.map(point=>point.join(',')).join('L'),class:'tm-route tm-bornholm','pointer-events':'none',
    });
    bornholm.append(element('title',{},'Øforbindelse til Bornholm · samme territorium som København'));
    svg.append(bornholm);
    const stillAlive = [...new Set(owners)];
    for (const owner of stillAlive) {
      const club = clubs[owner];
      const [x,y] = club.label;
      const marker = element('g',{'data-tm-owner':owner,class:'tm-marker',role:'button',tabindex:0,
        'aria-label':'Vælg '+club.name,'aria-pressed':owner===attacker || owner===target});
      if (Math.hypot(x-club.x,y-club.y)>15) {
        marker.append(element('path',{d:'M'+club.x+','+club.y+'L'+x+','+y,class:'tm-leader'}));
        marker.append(element('circle',{cx:club.x,cy:club.y,r:3,fill:'#fff'}));
      }
      marker.append(element('circle',{cx:x,cy:y,r:27,fill:'#fff',stroke:owner===attacker?'#ffe083':owner===target?'#ff9c8f':club.color,'stroke-width':owner===attacker||owner===target?5:3}));
      marker.append(element('text',{x,y:y+5,'text-anchor':'middle',class:'tm-short'},club.short));
      const image = element('image',{href:club.logo,x:x-20,y:y-20,width:40,height:40,preserveAspectRatio:'xMidYMid meet'});
      image.addEventListener('error',()=>image.remove(),{once:true});
      marker.append(image);
      const label = element('g',{'pointer-events':'none'});
      label.append(element('rect',{x:x-30,y:y+30,width:60,height:22,rx:6,fill:'#082c43'}));
      label.append(element('text',{x,y:y+45,'text-anchor':'middle',class:'tm-marker-name'},club.short));
      marker.append(label);
      svg.append(marker);
    }
    if (focus) svg.querySelector('.tm-marker[data-tm-owner="'+focus+'"]')?.focus({preventScroll:true});
  }

  function clubBadge(club) {
    const wrapper = document.createElement('span');
    wrapper.className = 'tm-club-badge';
    const image = new Image();
    image.src = club.logo;
    image.alt = '';
    image.addEventListener('error',()=>{image.remove();wrapper.textContent=club.short;},{once:true});
    wrapper.append(image);
    return wrapper;
  }

  function clubButton(owner, extra) {
    const club = clubs[owner];
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.tmOwner = owner;
    button.className = 'tm-club-button';
    button.style.setProperty('--tm-club-color',club.color);
    button.setAttribute('aria-pressed',String(owner===attacker || owner===target));
    button.append(clubBadge(club));
    const name = document.createElement('span');
    name.textContent = club.name;
    button.append(name);
    if (extra) {
      const small = document.createElement('small');
      small.textContent = extra;
      button.append(small);
    }
    return button;
  }

  function render() {
    if (attacker !== null && owners[attacker] !== attacker) attacker = null;
    if (target !== null && (attacker === null || !canConquer(owners,attacker,target))) target = null;
    const alive = [...new Set(owners)];
    find('.tm-survivors').textContent = alive.length===1 ? 'Ét hold ejer hele Danmark' : alive.length+' af 12 hold tilbage';
    find('[data-tm-action=clear]').hidden = attacker === null;
    const instructions = find('.tm-instructions');
    instructions.querySelector('.tm-step').textContent = alive.length===1 ? '✓' : attacker===null ? '01' : '02';
    instructions.querySelector('h3').textContent = alive.length===1 ? clubs[alive[0]].name+' ejer Danmark!' :
      attacker===null ? 'Vælg et hold på kortet' : 'Hvilket naboområde erobres?';
    instructions.querySelector('p').textContent = alive.length===1 ?
      'Kortet er samlet. Du kan nulstille det og begynde igen.' :
      attacker===null ? 'Vælg derefter et tilstødende område, som holdet skal overtage.' :
      'Vælg en nabo nedenfor eller klik på et markeret område.';
    const selection = find('.tm-selection');
    selection.replaceChildren();
    const targets = find('.tm-targets');
    targets.replaceChildren();
    const confirm = find('.tm-confirm');
    confirm.replaceChildren();
    if (attacker !== null && alive.length>1) {
      const current = document.createElement('div');
      current.className='tm-attacker';
      current.append(clubBadge(clubs[attacker]));
      const text = document.createElement('span');
      text.textContent=clubs[attacker].name+' erobrer';
      current.append(text);
      selection.append(current);
      targets.append(...neighbours(owners,attacker).map(owner=>clubButton(owner,'Nabo')));
      if (target !== null) {
        const description = document.createElement('p');
        const count = owners.filter(owner=>owner===target).length;
        description.textContent = clubs[attacker].name+' overtager '+clubs[target].name+'s '+count+' '+(count===1?'område':'områder')+'.';
        const button = document.createElement('button');
        button.type='button';
        button.dataset.tmAction='conquer';
        button.className='tm-conquer';
        button.textContent='Erobr '+clubs[target].name;
        confirm.append(description,button);
      }
    }
    const roster = find('.tm-roster');
    roster.replaceChildren(...alive.sort((a,b)=>landShare(owners,b)-landShare(owners,a)).map(owner => {
      const count=owners.filter(value=>value===owner).length;
      return clubButton(owner,count+' / 12 områder · '+landShare(owners,owner)+' %');
    }));
    drawMap();
  }

  function choose(owner) {
    if (owners[owner] !== owner) return;
    if (attacker === null) attacker=owner;
    else if (attacker===owner) { attacker=null; target=null; }
    else if (canConquer(owners,attacker,owner)) target=owner;
    else {
      notify('Områderne har ingen fælles grænse eller stiplet forbindelse. Vælg en nabo eller vælg et andet hold.');
      return;
    }
    notify('');
    render();
  }

  page.addEventListener('click', async event => {
    const owner=event.target.closest('[data-tm-owner]');
    if (owner) { choose(Number(owner.dataset.tmOwner)); return; }
    const control=event.target.closest('[data-tm-action]');
    if (!control) return;
    const action=control.dataset.tmAction;
    if (action==='clear') { attacker=null; target=null; notify(''); render(); }
    if (action==='reset') resetDialog.showModal();
    if (action==='cancel-reset') resetDialog.close();
    if (action==='confirm-reset') {
      persist(initialOwnership());
      attacker=target=null;
      resetDialog.close();
      render();
      notify('Kortet er nulstillet. Alle klubber har deres oprindelige områder.');
    }
    if (action==='conquer' && attacker!==null && target!==null) {
      const latest=readSaved();
      if (latest && latest.some((owner,index)=>owner!==owners[index])) {
        owners=latest;
        attacker=target=null;
        render();
        notify('Kortet blev ændret i en anden fane. Vælg holdene igen.');
        return;
      }
      if (!canConquer(owners,attacker,target)) { target=null;render();return; }
      const winner=clubs[attacker].name, loser=clubs[target].name;
      persist(conquer(owners,attacker,target));
      target=null;
      render();
      notify(winner+' har overtaget alle '+loser+'s områder.');
      find('.tm-message').scrollIntoView({block:'nearest',behavior:'instant'});
      find('[data-tm-action=clear]').focus({preventScroll:true});
    }
    if (action==='fullscreen') {
      if (document.fullscreenElement===surface) await document.exitFullscreen().catch(()=>{});
      else if (expanded) setExpanded(false);
      else {
        try {
          if (!surface.requestFullscreen) throw new Error('Fullscreen unavailable');
          await surface.requestFullscreen();
        } catch { setExpanded(true); }
      }
    }
  });
  svg.addEventListener('keydown',event => {
    if (!['Enter',' '].includes(event.key)) return;
    const button=event.target.closest('[data-tm-owner]');
    if (!button) return;
    event.preventDefault();
    choose(Number(button.dataset.tmOwner));
  });

  function fullscreenLabel() {
    const active=expanded || document.fullscreenElement===surface;
    find('[data-tm-action=fullscreen]').textContent=active?'Luk fuldskærm':'Fuldskærm';
  }
  function setExpanded(value) {
    expanded=value;
    surface.classList.toggle('tm-expanded',value);
    document.body.classList.toggle('territoryFullscreen',value);
    fullscreenLabel();
  }
  document.addEventListener('fullscreenchange',fullscreenLabel);
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && expanded && !resetDialog.open) setExpanded(false);
  });
  window.addEventListener('storage',event=>{
    if (event.key!==STORAGE_KEY) return;
    const latest=readSaved();
    if (!latest) return;
    owners=latest;
    attacker=target=null;
    render();
    notify('Kortet er opdateret fra en anden fane.');
  });
  render();
  if (!persistenceAvailable) {
    find('.tm-storage').textContent='Det gemte kort kunne ikke læses';
    notify('Det gemte kort kunne ikke åbnes. Nulstil kortet for at begynde igen, eller tillad lagring i browseren.');
  }
  return {leave() { if (expanded) setExpanded(false); }};
}
