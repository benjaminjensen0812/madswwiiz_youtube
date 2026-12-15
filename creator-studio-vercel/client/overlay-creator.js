(() => {
  const clubs = [
    ['Chelsea', 363], ['Arsenal', 359], ['Real Madrid', 86], ['FC Barcelona', 83],
    ['Bayern München', 132], ['Juventus', 111], ['Paris Saint-Germain', 160],
    ['FC København', 909], ['Brøndby IF', 575], ['FC Midtjylland', 572], ['AGF', 7853], ['Bodø/Glimt', 2980],
  ].map(([name, id]) => ({name, badge: 'https://a.espncdn.com/i/teamlogos/soccer/500/' + id + '.png'}));

  async function searchClubs(query, signal) {
    const key = encodeURIComponent(query);
    const get = async url => {
      const response = await fetch(url, {signal});
      if (!response.ok) throw new Error('Klubsøgningen er utilgængelig.');
      return response.json();
    };
    try {
      const data = await get('https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=' + key);
      const teams = (data.teams || []).filter(team => team.strSport === 'Soccer' && team.strTeam);
      if (teams.length) return teams.map(team => ({name: team.strTeam, badge: team.strBadge, league: team.strLeague}));
    } catch (error) {
      if (signal.aborted) throw error;
    }
    return searchEspn(query, signal);
  }

  async function searchEspn(query, signal) {
    const response = await fetch('https://site.api.espn.com/apis/search/v2?limit=12&type=team&query=' + encodeURIComponent(query), {signal});
    if (!response.ok) throw new Error('Klubsøgningen er utilgængelig.');
    const data = await response.json();
    const teams = data.results?.find(group => group.type === 'team')?.contents || [];
    return teams.filter(team => team.sport === 'soccer' && team.displayName).map(team => ({
      name: team.displayName, badge: team.image?.default, league: team.subtitle,
    }));
  }

  const normalize = value => value.toLocaleLowerCase('da').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/ø/g, 'o');

  const isCopenhagen = club => /^(fc|football club) *(københavn|copenhagen)$/i.test(club.name.replace(/\./g, ''));

  function mount(widget) {
    const badgeSource = source => {
      const badge = /^https:\/\/r2\.thesportsdb\.com\/images\/media\/team\/badge\/([a-z0-9_-]+\.(?:png|webp|jpe?g))$/i.exec(source);
      return badge && widget.dataset.badgeProxy ? widget.dataset.badgeProxy + badge[1] : source;
    };
    const find = selector => widget.querySelector(selector);
    const canvas = find('.oc-canvas');
    const ctx = canvas.getContext('2d');
    const heading = find('#oc-heading');
    const subtitle = find('#oc-subtitle');
    const search = find('#oc-search');
    const results = find('.oc-results');
    const upload = find('#oc-upload');
    const logoBacking = find('#oc-logo-backing');
    const download = find('.oc-download');
    const status = find('.oc-status');
    let logo = null;
    let logoRequest = 0;
    let logoLoading = false;
    let ready = false;
    let timer, searchRequest;
    const cache = new Map();
    const updateDownload = () => { download.disabled = !ready || logoLoading; };

    function draw() {
      if (!ready) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(224, 868, 572, 180, 28);
      ctx.fill();
      if (logo) {
        const scale = 188 / Math.max(logo.naturalWidth, logo.naturalHeight);
        const w = logo.naturalWidth * scale;
        const h = logo.naturalHeight * scale;
        ctx.shadowOffsetY = 5;
        if (logoBacking.checked) {
          ctx.beginPath();
          ctx.arc(114, 955, 94, 0, 2 * Math.PI);
          ctx.fill();
          ctx.shadowColor = 'transparent';
        }
        ctx.drawImage(logo, 114 - w / 2, 955 - h / 2, w, h);
      }
      ctx.restore();
      ctx.fillStyle = '#000';
      ctx.font = '900 80px Poppins, sans-serif';
      ctx.fillText(heading.value, 263, 962, 494);
      ctx.font = '900 38px Poppins, sans-serif';
      ctx.fillText(subtitle.value, 263, 1006, 494);
    }

    const resolvedBadges = new WeakMap();
    async function decodeImage(source) {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.src = badgeSource(source);
      await image.decode();
      return image;
    }

    function clubLogo(club) {
      if (!resolvedBadges.has(club)) {
        const load = async () => {
          if (club.badge) {
            try { return await decodeImage(club.badge); }
            catch { /* Try the matching club from the alternate provider. */ }
          }
          const teams = await searchEspn(club.name, AbortSignal.timeout(6000));
          const match = teams.find(team => normalize(team.name) === normalize(club.name) && team.badge && team.badge !== club.badge);
          if (!match) throw new Error('Klublogo mangler.');
          return decodeImage(match.badge);
        };
        resolvedBadges.set(club, load().catch(error => {
          resolvedBadges.delete(club);
          throw error;
        }));
      }
      return resolvedBadges.get(club);
    }

    async function setLogo(source) {
      const request = ++logoRequest;
      logo = null;
      logoLoading = true;
      updateDownload();
      draw();
      status.textContent = 'Indlæser logo…';
      try {
        const image = await (typeof source === 'string' ? decodeImage(source) : clubLogo(source));
        if (request !== logoRequest) return;
        logo = image;
        status.textContent = '';
        draw();
      } catch {
        if (request === logoRequest) status.textContent = 'Logoet kunne ikke indlæses. Du kan uploade dit eget.';
      } finally {
        if (request === logoRequest) {
          logoLoading = false;
          updateDownload();
        }
      }
    }

    function closeResults() {
      clearTimeout(timer);
      searchRequest?.abort();
      results.hidden = true;
      results.replaceChildren();
    }

    function selectClub(club) {
      closeResults();
      search.value = '';
      upload.value = '';
      subtitle.value = club.name;
      logoBacking.checked = isCopenhagen(club);
      setLogo(club);
    }

    function clubButton(club, image) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = image ? 'oc-result' : 'oc-shortcut';
      if (image) {
        const thumbnail = image.cloneNode();
        thumbnail.alt = '';
        if (isCopenhagen(club)) thumbnail.classList.add('oc-logo-backing');
        button.append(thumbnail);
      }
      button.append(club.name);
      button.onclick = () => selectClub(club);
      return button;
    }

    function showSearchNote(message) {
      const note = document.createElement('p');
      note.className = 'oc-status';
      note.setAttribute('role', 'status');
      note.textContent = message;
      results.replaceChildren(note);
      results.hidden = false;
    }

    async function addResult(club, request) {
      try {
        const image = await clubLogo(club);
        if (request.signal.aborted) return;
        results.querySelector('.oc-status')?.remove();
        results.append(clubButton(club, image));
      } catch {
        // A result is selectable only once its logo is ready for Canvas.
      }
    }

    find('.oc-shortcuts').append(...clubs.map(club => clubButton(club)));
    search.addEventListener('input', () => {
      closeResults();
      const query = search.value.trim();
      if (query.length < 2) return;
      const request = new AbortController();
      searchRequest = request;
      const local = clubs.filter(club => normalize(club.name).includes(normalize(query)));
      showSearchNote('Søger efter klubber…');
      const localResults = Promise.all(local.map(club => addResult(club, request)));
      timer = setTimeout(async () => {
        let message = 'Ingen hold med et tilgængeligt logo fundet.';
        try {
          const cacheKey = query.toLowerCase();
          const remote = cache.get(cacheKey) || await searchClubs(query, request.signal);
          if (request.signal.aborted) return;
          if (cache.size >= 50) cache.clear();
          cache.set(cacheKey, remote);
          const additional = remote.filter(team => !local.some(club => normalize(team.name) === normalize(club.name)));
          await Promise.all(additional.map(team => addResult(team, request)));
        } catch {
          message = 'Søgningen kunne ikke gennemføres. Prøv igen.';
        }
        await localResults;
        if (!request.signal.aborted && !results.querySelector('.oc-result')) showSearchNote(message);
      }, 350);
    });
    widget.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !results.hidden) {
        closeResults();
        search.focus();
      }
    });
    widget.addEventListener('focusout', event => {
      if (!find('.oc-search').contains(event.relatedTarget) && find('.oc-search').contains(event.target)) closeResults();
    });
    heading.addEventListener('input', draw);
    subtitle.addEventListener('input', draw);
    logoBacking.addEventListener('change', draw);
    upload.addEventListener('change', async () => {
      const file = upload.files[0];
      if (!file) return;
      logoBacking.checked = false;
      const url = URL.createObjectURL(file);
      try { await setLogo(url); }
      finally { URL.revokeObjectURL(url); }
    });
    download.onclick = () => {
      const anchor = document.createElement('a');
      const name = [heading.value.trim(), subtitle.value.trim()].filter(Boolean).join(' - ');
      anchor.download = (name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').replace(/[. ]+$/g, '') || 'Stream-overlay') + '.png';
      anchor.href = canvas.toDataURL('image/png');
      anchor.click();
    };

    setLogo(clubs[0]);
    (async () => {
      if (document.fonts) {
        await document.fonts.load('900 80px Poppins').catch(() => {});
        await document.fonts.ready;
      }
      ready = true;
      draw();
      updateDownload();
    })();
  }

  const widget = document.getElementById('overlay-creator-widget');
  if (widget) mount(widget);
})();
