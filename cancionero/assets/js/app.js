(() => {
  'use strict';
  const cfg = window.CANCIONERO_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const songList = $('songList');
  const horizontalSongList = matchMedia('(min-width: 721px)');
  const songsPerColumn = 6;
  const letters = ['#', ...'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'];
  const letterFilter = $('letterFilter');
  const desktopFilterUpdates = [];
  let indexScrollLeft = 0;
  let lastWheelPageAt = -Infinity;
  let songRequest = 0;
  const state = {
    songs: [],
    letter: '',
    language: '',
    docs: [],
    mediaFiles: [],
    videoVisible: false,
    sort: 'asc',
    query: ''
  };
  const views = ['loadingView', 'indexView', 'songView', 'errorView'];
  const indexTitle = document.title;
  const api = 'https://www.googleapis.com/drive/v3/files';
  const driveDownloadApi = 'https://www.googleapis.com/download/drive/v3/files';
  const wordPreview = $('wordPreview');
  const wordPages = $('wordPages');
  const printFile = $('printFile');
  const wordControls = $('wordControls') ?? wordPreview?.querySelector('.word-controls');
  const wideWordPreview = matchMedia('(min-width: 721px)');
  let documentRequest;
  let wordScale = 1;
  let wordFit = null;
  const languagesByFolder = new Map([
    ['espanol', 'es'],
    ['ingles', 'en']
  ]);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const formatSongName = (name) => name.toLocaleLowerCase('es').replace(
    /(^|[^\p{L}\p{M}\p{N}])(\p{L})/gu,
    (_, separator, letter) => separator + letter.toLocaleUpperCase('es')
  );
  function showView(name, songName) {
    views.forEach((id) => $(id).classList.toggle('hidden', id !== name));
    document.title = name === 'songView' ? `Cancionero • ${songName}` : indexTitle;
  }
  const setLoading = (text) => {
    $('loadingText').textContent = text;
    showView('loadingView');
  };
  const driveUrl = (id) => `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`;
  const driveMediaUrl = (file, endpoint = api) => {
    const url = new URL(`${endpoint}/${encodeURIComponent(file.id)}`);
    url.search = new URLSearchParams({ alt: 'media', key: cfg.driveApiKey });
    return url.href;
  };
  const previewUrl = (f) => {
    const id = encodeURIComponent(f.id);
    if (f.mimeType === 'application/vnd.google-apps.document')
      return `https://docs.google.com/document/d/${id}/preview`;
    if (f.mimeType === 'application/vnd.google-apps.spreadsheet')
      return `https://docs.google.com/spreadsheets/d/${id}/preview`;
    if (f.mimeType === 'application/vnd.google-apps.presentation')
      return `https://docs.google.com/presentation/d/${id}/embed?start=false&loop=false&delayms=3000`;
    return `https://drive.google.com/file/d/${id}/preview`;
  };
  const editUrl = (f) =>
    f.webViewLink ||
    (f.mimeType === 'application/vnd.google-apps.spreadsheet'
      ? `https://docs.google.com/spreadsheets/d/${f.id}/edit`
      : f.mimeType === 'application/vnd.google-apps.document'
        ? `https://docs.google.com/document/d/${f.id}/edit`
        : `https://drive.google.com/file/d/${f.id}/view`);
  const isVideo = (f) =>
    f.mimeType?.startsWith('video/') || /\.(mp4|mov|m4v|webm|avi|mpeg|mpg|ogv|mkv)$/i.test(f.name);
  const isAudio = (f) =>
    f.mimeType?.startsWith('audio/') ||
    (!f.mimeType?.startsWith('video/') && /\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|wma|aiff?|amr|m4b|midi?|weba)$/i.test(f.name));
  const isMedia = (file) => isVideo(file) || isAudio(file);
  const isDocx = (f) =>
    f.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || /\.docx$/i.test(f.name);
  const isDoc = (f) =>
    /^(application\/vnd\.google-apps\.(document|spreadsheet|presentation)|application\/(msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|vnd\.ms-excel|vnd\.oasis\.opendocument\.(text|spreadsheet)))/.test(
      f.mimeType || ''
    ) || /\.(docx?|xlsx?|odt|ods|pdf)$/i.test(f.name);

  async function driveList(query, fields = 'files(id,name,mimeType,webViewLink,modifiedTime)') {
    let all = [],
      pageToken;
    do {
      const p = new URLSearchParams({
        q: query,
        fields: `${fields},nextPageToken`,
        pageSize: '100',
        orderBy: 'name',
        supportsAllDrives: 'true',
        includeItemsFromAllDrives: 'true'
      });
      if (pageToken) p.set('pageToken', pageToken);
      p.set('key', cfg.driveApiKey);
      const res = await fetch(`${api}?${p}`, { cache: 'no-store' });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.error?.message || `Drive respondió ${res.status}.`);
      }
      const data = await res.json();
      all = all.concat(data.files || []);
      pageToken = data.nextPageToken;
    } while (pageToken);
    return all;
  }
  function listFolders(parentId) {
    return driveList(
      `'${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
    );
  }
  async function listSongs(rootId) {
    const folders = await listFolders(rootId);
    const songGroups = await Promise.all(
      folders.map(async (folder) => {
        const name = folder.name.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
        const language = languagesByFolder.get(name);
        if (!language) return [folder];

        const songs = await listFolders(folder.id);
        return songs.map((song) => ({ ...song, language }));
      })
    );
    return songGroups
      .flat()
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }
  function showError(title, message) {
    $('errorTitle').textContent = title;
    $('errorMessage').textContent = message;
    showView('errorView');
  }
  async function loadSongs() {
    setLoading('Cargando el cancionero público…');
    try {
      if (
        !cfg.driveApiKey ||
        cfg.driveApiKey.startsWith('PEGA_AQUI') ||
        !cfg.folderId ||
        cfg.folderId.startsWith('PEGA_AQUI')
      ) {
        showError(
          'Falta configurar el acceso público',
          'Completa driveApiKey y folderId en config.js. Si falta el archivo, créalo a partir de config.example.js.'
        );
        return;
      }
      state.songs = await listSongs(cfg.folderId);
      const total = state.songs.length;
      $('songCountValue').textContent = total;
      $('songCountLabel').textContent = total === 1 ? 'canción' : 'canciones';
      $('songCount').classList.remove('hidden');
      globalPlayer?.show();
      if (new URLSearchParams(location.search).has('song'))
        await openSong(new URLSearchParams(location.search).get('song'));
      else renderIndex();
    } catch (e) {
      showError(
        'No se pudo leer el cancionero público',
        `${e.message} Comprueba que la carpeta y su contenido sean públicos, y que la API key tenga habilitada Google Drive API.`
      );
    }
  }
  function initGlobalPlayer() {
    const root = $('globalPlayer');
    if (!root) return;

    const panel = $('globalPlayerPanel');
    const bar = $('globalPlayerBar');
    const open = $('globalPlayerOpen');
    const collapse = $('globalPlayerCollapse');
    const compactTitle = $('globalPlayerCompactTitle');
    const compactPlay = $('globalPlayerCompactPlay');
    const compactStatus = compactPlay.querySelector('.global-player-compact-status');
    const trackTitle = $('globalTrackTitle');
    const media = $('globalPlayerMedia');
    const play = $('globalPlayerPlay');
    const stop = $('globalPlayerStop');
    const previous = $('globalPlayerPrevious');
    const next = $('globalPlayerNext');
    const volume = $('globalPlayerVolume');
    media.volume = volume.valueAsNumber;
    const queue = $('globalPlayerQueue');
    const status = $('globalPlayerStatus');
    const retry = $('globalPlayerRetry');
    const footer = document.querySelector('body > footer');
    const catalog = new Map();
    const unavailable = new Set();
    let tracks = [];
    let selected = -1;
    let loading = false;
    let requestedCatalog = false;
    let wantsPlayback = false;
    let sourceFailed = false;
    let playRequest = 0;
    let startTimeout;
    let dockFrame = 0;
    let footerOverlap = 0;

    function scheduleDock() {
      if (!footer || dockFrame) return;
      dockFrame = requestAnimationFrame(() => {
        dockFrame = 0;
        const overlap = Math.max(0, Math.ceil(innerHeight - footer.getBoundingClientRect().top));
        if (overlap === footerOverlap) return;
        footerOverlap = overlap;
        document.body.style.setProperty('--player-footer-overlap', `${overlap}px`);
        keepVideoInViewport();
      });
    }
    window.addEventListener('scroll', scheduleDock, { passive: true });
    window.addEventListener('resize', scheduleDock);
    const dockObserver = new ResizeObserver(scheduleDock);
    dockObserver.observe(document.body);
    if (footer) dockObserver.observe(footer);

    function showCompactStatus(text) {
      if (compactStatus) compactStatus.textContent = text;
    }
    function updatePlayButtons() {
      const label = wantsPlayback ? 'Pausar' : 'Reproducir';
      const track = tracks[selected];
      for (const button of [play, compactPlay]) {
        button.setAttribute('aria-label', button === compactPlay && track ? `${label} ${track.songName}` : label);
        button.title = label;
        button.firstElementChild.textContent = wantsPlayback ? 'pause' : 'play_arrow';
      }
    }
    function updateSelection() {
      const track = tracks[selected];
      trackTitle.classList.remove('is-loading');
      trackTitle.textContent = track?.songName ?? (tracks.length ? 'Elige una pista' : 'No hay pistas disponibles');
      $('globalTrackFile').textContent = track?.name ?? '';
      compactTitle.textContent = track?.songName ?? '';
      compactPlay.classList.toggle('hidden', !track);
      const openLabel = track ? 'Maximizar reproductor global' : 'Abrir reproductor global';
      open.setAttribute('aria-label', openLabel);
      open.title = openLabel;
      open.firstElementChild.textContent = track ? 'add' : 'play_arrow';
      play.disabled = tracks.length === 0;
      stop.disabled = !track;
      previous.disabled = selected <= 0;
      next.disabled = selected < 0 || selected >= tracks.length - 1;
      queue.querySelector('[aria-current]')?.removeAttribute('aria-current');
      queue.children[selected]?.firstElementChild.setAttribute('aria-current', 'true');
      media.classList.toggle('hidden', !track || isAudio(track));
      updatePlayButtons();
    }
    function pause() {
      clearTimeout(startTimeout);
      playRequest++;
      wantsPlayback = false;
      media.pause();
      showCompactStatus(tracks[selected] ? 'Pausado' : '');
      updatePlayButtons();
    }
    function selectTrack(index, autoplay = false) {
      if (!tracks[index]) return;
      if (index !== selected) {
        pause();
        selected = index;
        sourceFailed = false;
        status.textContent = '';
        media.src = driveMediaUrl(tracks[index], driveDownloadApi);
        updateSelection();
        showCompactStatus('Pausado');
      }
      if (autoplay) startPlayback();
    }
    function advance() {
      const index = tracks.findIndex((track, i) => i > selected && !unavailable.has(track.id));
      if (index < 0) {
        pause();
        showCompactStatus('');
        return;
      }
      selectTrack(index, true);
    }
    function failTrack() {
      const track = tracks[selected];
      if (!track || sourceFailed) return;
      sourceFailed = true;
      unavailable.add(track.id);
      const label = queue.children[selected]?.querySelector('small');
      if (label) label.textContent = `${track.name} · No disponible`;
      if (wantsPlayback) advance();
      status.textContent = `No se pudo reproducir «${track.name}».`;
    }
    function startPlayback() {
      if (!tracks.length) return;
      if (selected < 0) selectTrack(0);
      if (state.videoVisible) setVideoVisibility(false);
      if (sourceFailed) {
        sourceFailed = false;
        media.load();
      }
      wantsPlayback = true;
      showCompactStatus('');
      updatePlayButtons();
      status.textContent = '';
      const request = ++playRequest;
      clearTimeout(startTimeout);
      startTimeout = setTimeout(failTrack, 15000);
      media.play().catch((error) => {
        if (request !== playRequest) return;
        if (error.name === 'NotAllowedError') {
          pause();
          status.textContent = 'Pulsa Reproducir para continuar.';
        } else failTrack();
      });
    }

    async function loadQueue() {
      if (loading) return;
      loading = true;
      requestedCatalog = true;
      retry.classList.add('hidden');
      const songs = state.songs;
      const pending = songs.filter((song) => !catalog.has(song.id));
      const folders = pending.values();
      let checked = songs.length - pending.length;
      status.textContent = '';
      const showProgress = (text) => {
        const progress = selected < 0 ? trackTitle : status;
        if (progress === trackTitle) trackTitle.classList.add('is-loading');
        progress.textContent = text;
      };
      showProgress('Buscando pistas…');
      async function scanFolders() {
        for (const song of folders) {
          try {
            const songName = formatSongName(song.name);
            const songTracks = [];
            const descendants = [song.id];
            for (const folderId of descendants) {
              const files = await driveList(`'${folderId}' in parents and trashed = false`, 'files(id,name,mimeType)');
              for (const file of files) {
                if (file.mimeType === 'application/vnd.google-apps.folder') descendants.push(file.id);
                else if (isMedia(file)) songTracks.push({ ...file, songName });
              }
            }
            catalog.set(song.id, songTracks);
          } catch {
            // Un fallo de una carpeta no impide cargar las demás.
          }
          checked++;
          if (checked % 10 === 0) showProgress(`Buscando pistas… ${checked} de ${songs.length}`);
        }
      }
      await Promise.all(Array.from({ length: Math.min(6, pending.length) }, scanFolders));
      const activeId = tracks[selected]?.id;
      tracks = songs.flatMap((song) => catalog.get(song.id) ?? []);
      selected = tracks.findIndex((track) => track.id === activeId);
      if (activeId && selected < 0) {
        pause();
        media.removeAttribute('src');
        media.load();
      }
      queue.innerHTML = tracks.map((track, index) => {
        const name = unavailable.has(track.id) ? `${track.name} · No disponible` : track.name;
        return `<li><button type="button" data-track="${index}"><span>${esc(track.songName)}</span><small>${esc(name)}</small></button></li>`;
      }).join('');
      updateSelection();
      const failed = songs.filter((song) => !catalog.has(song.id)).length;
      retry.classList.toggle('hidden', failed === 0);
      status.textContent = failed ? `No se pudieron revisar ${failed} de ${songs.length} carpetas.` : '';
      loading = false;
    }

    function setExpanded(expanded) {
      bar.classList.toggle('hidden', expanded);
      panel.classList.toggle('hidden', !expanded);
      open.setAttribute('aria-expanded', String(expanded));
    }
    open.addEventListener('click', () => {
      setExpanded(true);
      collapse.focus();
      if (!requestedCatalog) loadQueue();
    });
    collapse.addEventListener('click', () => {
      setExpanded(false);
      open.focus();
    });
    for (const button of [play, compactPlay]) {
      button.addEventListener('click', () => wantsPlayback ? pause() : startPlayback());
    }
    previous.addEventListener('click', () => selectTrack(selected - 1, wantsPlayback));
    next.addEventListener('click', () => selectTrack(selected + 1, wantsPlayback));
    stop.addEventListener('click', () => {
      selected = -1;
      pause();
      media.removeAttribute('src');
      media.load();
      updateSelection();
      play.focus();
    });
    volume.addEventListener('input', () => {
      media.volume = Number(volume.value);
      if (media.volume !== Number(volume.value)) {
        volume.value = media.volume;
        status.textContent = 'Ajusta el volumen con los controles del dispositivo.';
      }
    });
    volume.addEventListener('wheel', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      const previousVolume = volume.value;
      if (event.deltaY < 0) volume.stepUp();
      else volume.stepDown();
      if (volume.value !== previousVolume) volume.dispatchEvent(new Event('input', { bubbles: true }));
    }, { passive: false });
    retry.addEventListener('click', loadQueue);
    queue.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-track]');
      if (button) selectTrack(Number(button.dataset.track), true);
    });
    media.addEventListener('ended', () => { if (wantsPlayback) advance(); });
    media.addEventListener('error', () => { if (media.error) failTrack(); });
    media.addEventListener('waiting', () => { if (wantsPlayback) showCompactStatus(''); });
    media.addEventListener('pause', () => {
      if (wantsPlayback && media.paused && !media.ended && media.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) pause();
    });
    media.addEventListener('playing', () => {
      clearTimeout(startTimeout);
      if (!wantsPlayback || state.videoVisible) {
        pause();
        return;
      }
      showCompactStatus('Reproduciendo');
      const track = tracks[selected];
      if (track && unavailable.delete(track.id)) {
        const label = queue.children[selected]?.querySelector('small');
        if (label) label.textContent = track.name;
      }
    });
    return {
      show() {
        root.classList.remove('hidden');
        scheduleDock();
      },
      pauseForSong() {
        if (wantsPlayback) pause();
        setExpanded(false);
      }
    };
  }
  function renderAlphabet() {
    letterFilter.value = state.letter;
    $('alphabet').innerHTML = letters
      .map(
        (l) =>
          `<button class="letter${state.letter === l ? ' active' : ''}" ` +
          `data-letter="${l}" aria-pressed="${state.letter === l}">${l}</button>`
      )
      .join('');
    $('alphabet')
      .querySelectorAll('button')
      .forEach((b) =>
        b.addEventListener('click', () => {
          state.letter = state.letter === b.dataset.letter ? '' : b.dataset.letter;
          renderIndex();
        })
      );
  }
  function updateSongNavigation() {
    const maxScroll = songList.scrollWidth - songList.clientWidth;
    const hasHorizontalOverflow = horizontalSongList.matches && maxScroll > 1;
    songList.classList.toggle('has-horizontal-overflow', hasHorizontalOverflow);
    $('songNavigation').classList.toggle('hidden', !hasHorizontalOverflow);
    $('previousSongs').disabled = songList.scrollLeft <= 1;
    $('nextSongs').disabled = songList.scrollLeft >= maxScroll - 1;
  }
  function scrollSongPage(direction) {
    const column = songList.firstElementChild;
    if (!column) return;

    const layout = getComputedStyle(songList);
    const columnsPerPage = Number(layout.getPropertyValue('--visible-columns'));
    const columnWidth = column.getBoundingClientRect().width + parseFloat(layout.columnGap);
    const pageWidth = columnsPerPage * columnWidth;
    const current = songList.scrollLeft;
    const target =
      direction > 0
        ? Math.floor((current + 1) / pageWidth) + 1
        : Math.ceil((current - 1) / pageWidth) - 1;
    songList.scrollTo({ left: target * pageWidth });
  }
  function scrollSongsWithWheel(event) {
    if (!songList.classList.contains('has-horizontal-overflow') || event.ctrlKey || event.shiftKey)
      return;

    const { deltaX, deltaY, timeStamp } = event;
    if (Math.abs(deltaX) >= Math.abs(deltaY)) return;
    if (event.cancelable) event.preventDefault();

    const maxScroll = songList.scrollWidth - songList.clientWidth;
    const remaining = deltaY > 0 ? maxScroll - songList.scrollLeft : songList.scrollLeft;
    if (remaining <= 1) return;

    if (timeStamp - lastWheelPageAt < 125) return;

    lastWheelPageAt = timeStamp;
    scrollSongPage(Math.sign(deltaY));
  }
  function addDesktopSelect(select, desktop) {
    const nativeFilter = select.closest('label');
    const leading = nativeFilter.querySelector('span').cloneNode(true);
    const label = select.getAttribute('aria-label') || leading.textContent;
    const value = document.createElement('span');
    value.className = 'filter-trigger-value';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = `${nativeFilter.className} filter-trigger`;
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.append(leading, value, nativeFilter.querySelector('.select-arrow').cloneNode(true));

    const menu = document.createElement('div');
    menu.id = `${select.id}Menu`;
    menu.className = 'filter-menu';
    menu.popover = 'auto';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', label);
    trigger.setAttribute('popovertarget', menu.id);

    let items = [];
    nativeFilter.after(trigger, menu);

    const syncValue = () => {
      value.textContent = select.selectedOptions[0]?.label ?? '';
      trigger.setAttribute('aria-label', `${label} ${value.textContent}`.trim());
      items.forEach((item, index) => {
        item.setAttribute('aria-checked', String(index === select.selectedIndex));
      });
    };
    const closeMenu = () => {
      if (menu.matches(':popover-open')) menu.hidePopover();
    };
    const updateMode = () => {
      closeMenu();
      const useMenu = desktop.matches && !select.classList.contains('hidden');
      nativeFilter.classList.toggle('hidden', useMenu);
      trigger.classList.toggle('hidden', !useMenu);
    };

    const updateOptions = () => {
      updateMode();
      items = Array.from(select.options, (option) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.tabIndex = -1;
        item.textContent = option.label;
        item.setAttribute('role', 'menuitemradio');
        item.addEventListener('click', () => {
          menu.hidePopover();
          trigger.focus();
          if (select.value === option.value) return;
          select.value = option.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        });
        return item;
      });
      menu.replaceChildren(...items);
      syncValue();
    };

    const positionMenu = () => {
      const { left, top, bottom, width } = trigger.getBoundingClientRect();
      const menuWidth = Math.max(100, width);
      const below = window.innerHeight - bottom;
      const menuHeight = menu.scrollHeight || items.length * 30 + 10;
      const opensUp = below < menuHeight + 8 && top > below;
      menu.style.left = `${Math.min(left, document.documentElement.clientWidth - menuWidth - 4)}px`;
      menu.style.width = `${menuWidth}px`;
      menu.style.top = opensUp ? 'auto' : `${bottom + 4}px`;
      menu.style.bottom = opensUp ? `${window.innerHeight - top + 4}px` : 'auto';
      menu.style.maxHeight = `${Math.max(0, (opensUp ? top : below) - 8)}px`;
    };
    menu.addEventListener('beforetoggle', (event) => {
      const open = event.newState === 'open';
      trigger.setAttribute('aria-expanded', String(open));
      if (open) positionMenu();
    });
    menu.addEventListener('toggle', (event) => {
      if (event.newState !== 'open') return;
      positionMenu();
      items[select.selectedIndex]?.focus({ preventScroll: true });
      document.fonts.ready.then(() => {
        if (menu.matches(':popover-open')) positionMenu();
      });
    });
    menu.addEventListener('focusout', (event) => {
      const next = event.relatedTarget;
      if (next && next !== trigger && !menu.contains(next)) closeMenu();
    });
    trigger.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (!menu.matches(':popover-open')) trigger.click();
    });
    menu.addEventListener('keydown', (event) => {
      const current = items.indexOf(document.activeElement);
      const last = items.length - 1;
      const navigation = {
        ArrowDown: current === last ? 0 : current + 1,
        ArrowUp: current <= 0 ? last : current - 1,
        Home: 0,
        End: last
      };
      if (!Object.hasOwn(navigation, event.key)) return;
      event.preventDefault();
      items[navigation[event.key]].focus();
    });

    desktop.addEventListener('change', updateMode);
    window.addEventListener('scroll', closeMenu);
    window.addEventListener('resize', closeMenu);
    updateOptions();
    return { syncValue, updateOptions };
  }

  function renderIndex(scrollLeft = 0) {
    songRequest++;
    if (documentRequest) setDocument();
    if (state.videoVisible) setVideoVisibility(false);
    showView('indexView');
    desktopFilterUpdates.forEach((syncValue) => syncValue());
    const q = state.query.trim().toLocaleLowerCase('es');
    let rows = state.songs.filter((s) => {
      if (state.language && s.language !== state.language) return false;
      const first = s.name.trim().charAt(0).toLocaleUpperCase('es');
      const normalized = first.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const matchesLetter =
        !state.letter ||
        (state.letter === '#'
          ? !/^\p{L}/u.test(first)
          : state.letter === 'Ñ'
            ? first === 'Ñ'
            : normalized === state.letter && first !== 'Ñ');
      return (!q || s.name.toLocaleLowerCase('es').includes(q)) && matchesLetter;
    });
    if (state.sort === 'desc') rows.reverse();
    $('emptyState').classList.toggle('hidden', rows.length !== 0);
    const buttons = rows.map(
      (song, i) =>
        `<button class="song-row" data-id="${esc(song.id)}">` +
        `<span class="row-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>` +
        `<span class="row-letter" aria-hidden="true">${esc(song.name.slice(0, 1).toLocaleUpperCase('es'))}</span>` +
        `<span class="row-name">${esc(formatSongName(song.name))}</span>` +
        '<span class="material-icon row-arrow" aria-hidden="true">arrow_outward</span></button>'
    );
    const columns = [];
    for (let offset = 0; offset < buttons.length; offset += songsPerColumn) {
      columns.push(
        `<div class="song-column">${buttons.slice(offset, offset + songsPerColumn).join('')}</div>`
      );
    }
    songList.innerHTML = columns.join('');
    songList.classList.toggle('hidden', rows.length === 0);
    renderAlphabet();
    songList.scrollLeft = scrollLeft;
    indexScrollLeft = songList.scrollLeft;
    updateSongNavigation();
  }
  function setChooser(el, files, onChange) {
    el.innerHTML = files
      .map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`)
      .join('');
    el.classList.toggle('hidden', files.length < 2);
    el.onchange = () => onChange(files.find((f) => f.id === el.value));
  }
  function setDrivePreview(file) {
    const previous = $('documentFrame');
    const frame = previous.cloneNode(false);
    frame.removeAttribute('src');
    frame.classList.add('hidden');
    if (file) {
      frame.addEventListener('load', () => {
        if (!frame.isConnected) return;
        $('documentLoading').classList.add('hidden');
        frame.classList.remove('hidden');
      }, { once: true });
      const url = new URL(previewUrl(file));
      url.searchParams.set('cancionero', Date.now());
      frame.src = url.href;
    }
    previous.replaceWith(frame);
  }
  function setWordZoom(scale) {
    wordScale = Math.max(0.1, Math.min(3, scale));
    wordPages.style.setProperty('--word-scale', wordScale);
    $('wordZoomLabel').textContent = `${Math.round(wordScale * 100)}%`;
  }
  function changeWordZoom(factor) {
    wordFit = null;
    setWordZoom(wordScale * factor);
  }
  function zoomWordAt(factor, x, y) {
    const wrapper = wordPages.querySelector('.song-docx-wrapper');
    if (!wrapper || !Number.isFinite(factor) || factor <= 0) return;

    const previous = wordScale;
    const before = wrapper.getBoundingClientRect();
    changeWordZoom(factor);
    if (wordScale === previous || !Number.isFinite(x) || !Number.isFinite(y)) return;

    const after = wrapper.getBoundingClientRect();
    const ratio = wordScale / previous;
    wordPages.scrollBy(
      after.left + (x - before.left) * ratio - x,
      after.top + (y - before.top) * ratio - y
    );
  }
  function splitWordParagraph(paragraph, breaks) {
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    return [...breaks, null].map((lineBreak, index) => {
      if (lineBreak) range.setEndBefore(lineBreak);
      else range.setEnd(paragraph, paragraph.childNodes.length);
      const line = paragraph.cloneNode(false);
      if (index) line.style.marginBlockStart = '0';
      if (lineBreak) line.style.marginBlockEnd = '0';
      line.append(range.cloneContents());
      if (lineBreak) range.setStartAfter(lineBreak);
      return line;
    });
  }
  function paginateWordPreview() {
    const wrapper = wordPages?.querySelector('.song-docx-wrapper');
    if (wrapper?.childElementCount !== 1) return;
    let page = wrapper.firstElementChild;
    const articles = page.querySelectorAll(':scope > article');
    const pageHeight = Math.ceil(parseFloat(getComputedStyle(page).minHeight));
    if (articles.length !== 1 || !pageHeight || page.offsetHeight <= pageHeight + 1) return;
    if (page.querySelector(':scope > :not(header, article, footer)')) return;

    let article = articles[0];
    const blocks = [...article.children];
    const template = page.cloneNode(true);
    template.querySelector('article').replaceChildren();
    blocks.forEach((block) => block.remove());

    function placeBlock(block) {
      const pageHasContent = article.childElementCount > 0;
      article.append(block);
      if (page.offsetHeight <= pageHeight + 1) return;

      const breaks = block.matches('p') && block.querySelectorAll('br');
      if (breaks?.length) {
        block.remove();
        splitWordParagraph(block, breaks).forEach(placeBlock);
      } else if (pageHasContent) {
        const next = template.cloneNode(true);
        page.after(next);
        page = next;
        article = next.querySelector('article');
        article.append(block);
      }
    }

    blocks.forEach(placeBlock);
  }
  function layoutWordPages() {
    const wrapper = wordPages?.querySelector('.song-docx-wrapper');
    if (!wrapper || !wordPages.clientWidth || !wordPages.clientHeight) return;
    wordPages.style.setProperty('--word-columns', wideWordPreview.matches && wrapper.childElementCount > 1 ? 2 : 1);
    if (wordFit === 'width' || wordFit === 'auto') {
      const scale = wordPages.clientWidth / wrapper.offsetWidth;
      setWordZoom(wordFit === 'auto' ? Math.min(1, scale) : scale);
    } else if (wordFit === 'height') {
      const height = Math.max(...Array.from(wrapper.children, (page) => page.offsetHeight));
      const { paddingTop, paddingBottom } = getComputedStyle(wrapper);
      setWordZoom(wordPages.clientHeight / (height + parseFloat(paddingTop) + parseFloat(paddingBottom)));
    }
  }
  async function loadWordPreview(file, signal) {
    try {
      const [{ renderAsync }, response] = await Promise.all([
        import('../vendor/docx-preview-0.4.1.mjs'),
        fetch(driveMediaUrl(file, driveDownloadApi), { signal, cache: 'no-store' })
      ]);
      if (!response.ok) throw new Error(`Drive respondió ${response.status}.`);
      const staging = document.createElement('div');
      await renderAsync(await response.arrayBuffer(), staging, staging, {
        className: 'song-docx',
        ignoreLastRenderedPageBreak: false,
        useBase64URL: true,
        renderAltChunks: false
      });
      if (signal.aborted) return;
      wordPages.replaceChildren(...staging.childNodes);
      $('documentLoading').classList.add('hidden');
      wordPreview.classList.remove('hidden');
      wordControls.classList.remove('hidden');
      wordFit = 'auto';
      setWordZoom(1);
      paginateWordPreview();
      layoutWordPages();
      wordPages.scrollTo(0, 0);
      printFile?.classList.remove('hidden');
    } catch (error) {
      if (signal.aborted) return;
      console.warn('No se pudo abrir el Word en docx-preview.', error.name);
      setDrivePreview(file);
    }
    $('enterFullscreen').disabled = false;
  }
  function setDocument(file) {
    documentRequest?.abort();
    documentRequest = file ? new AbortController() : null;
    wordPreview?.classList.add('hidden');
    wordControls?.classList.add('hidden');
    wordPages?.replaceChildren();
    $('documentLoading').classList.toggle('hidden', !file);
    $('documentEmpty').classList.toggle('hidden', Boolean(file));
    $('editFile').classList.toggle('hidden', !file);
    const fileName = file?.name ?? 'Sin documento';
    $('documentLabel').textContent = fileName;
    if (fileChooserLabel) fileChooserLabel.textContent = fileName;
    fileChooserMenu?.syncValue();
    printFile?.classList.add('hidden');
    const isWordFile = Boolean(file && isDocx(file));
    $('documentFormatNotice')?.classList.toggle('hidden', !file || isWordFile);
    const useWordViewer = isWordFile && wordPreview && wordPages && wordControls;
    $('enterFullscreen').disabled = !file || Boolean(useWordViewer);
    setDrivePreview(useWordViewer ? null : file);
    if (!file) return;
    $('editFile').href = editUrl(file);
    $('fullscreenFileName').textContent = file.name;
    if (useWordViewer) loadWordPreview(file, documentRequest.signal);
  }
  function resetMediaPlayer(player) {
    if (!player) return;
    player.onerror = null;
    player.oncanplay = null;
    player.pause();
    if (player.hasAttribute('src')) {
      player.removeAttribute('src');
      player.load();
    }
    player.classList.add('hidden');
  }
  function setMedia(file) {
    const video = $('videoPlayer');
    const audio = $('audioPlayer');
    const frame = $('videoFrame');
    const screen = frame?.parentElement;
    const status = $('videoStatus');
    clearTimeout(mediaLoadTimeout);
    resetMediaPlayer(video);
    resetMediaPlayer(audio);
    frame?.removeAttribute('src');
    frame?.classList.add('hidden');
    screen?.classList.remove('is-audio');
    status?.classList.add('hidden');
    const name = file?.name ?? 'Reproductor';
    const title = $('videoTitle');
    if (title) title.textContent = name;
    if (mediaChooserLabel) mediaChooserLabel.textContent = name;
    mediaChooserMenu?.syncValue();
    if (!file) return;
    setVideoMinimized(false);

    const audioFile = isAudio(file);
    const player = audioFile ? audio : video;
    function showDriveMedia() {
      clearTimeout(mediaLoadTimeout);
      resetMediaPlayer(player);
      status?.classList.add('hidden');
      screen?.classList.remove('is-audio');
      if (frame) {
        frame.src = previewUrl(file);
        frame.classList.remove('hidden');
      }
      keepVideoInViewport();
    }
    if (!player) {
      showDriveMedia();
      return;
    }

    screen?.classList.toggle('is-audio', audioFile);
    player.classList.remove('hidden');
    status?.classList.remove('hidden');
    keepVideoInViewport();
    player.onerror = showDriveMedia;
    player.oncanplay = () => {
      clearTimeout(mediaLoadTimeout);
      status?.classList.add('hidden');
    };
    mediaLoadTimeout = setTimeout(showDriveMedia, 15000);
    player.src = driveMediaUrl(file, driveDownloadApi);
    player.play().catch(() => {});
  }
  async function openSong(id) {
    const request = ++songRequest;
    const isCurrent = () =>
      request === songRequest && new URLSearchParams(location.search).get('song') === id;
    if (documentRequest) setDocument();
    if (state.videoVisible) setVideoVisibility(false);
    setVideoMinimized(false);
    setLoading('Abriendo la canción…');
    try {
      const songIndex = state.songs.findIndex((s) => s.id === id);
      const song =
        state.songs[songIndex] ||
        (await fetch(
          `${api}/${encodeURIComponent(id)}?fields=id,name,mimeType,webViewLink,parents&key=${encodeURIComponent(cfg.driveApiKey)}`,
          { cache: 'no-store' }
        ).then(async (r) => {
          if (!r.ok) throw new Error('No se pudo encontrar esta canción.');
          return r.json();
        }));
      if (!isCurrent()) return;
      const files = await driveList(`'${song.id}' in parents and trashed = false`);
      if (!isCurrent()) return;
      state.docs = files
        .filter(isDoc)
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
      state.mediaFiles = files.filter(isMedia);
      const songName = formatSongName(song.name);
      $('songTitle').textContent = songName;
      $('folderLink').href = driveUrl(song.id);
      $('songPosition').textContent =
        songIndex < 0 ? 'Canción' : `Canción ${songIndex + 1} (de ${state.songs.length})`;
      setChooser(fileChooser, state.docs, setDocument);
      fileChooserMenu?.updateOptions();
      setDocument(state.docs[0]);
      setChooser(mediaChooser, state.mediaFiles, setMedia);
      mediaChooserMenu?.updateOptions();
      if (videoPanel !== videoWidget) videoWidget.classList.toggle('hidden', !state.mediaFiles.length);
      videoButtons.forEach((button) => button.classList.toggle('hidden', !state.mediaFiles.length));
      showView('songView', songName);
    } catch (e) {
      if (isCurrent()) showError('No se pudo abrir la canción', e.message);
    }
  }
  function setVideoVisibility(visible) {
    state.videoVisible = visible;
    videoPanel.classList.toggle('hidden', !visible);
    videoButtons.forEach((button) => button.setAttribute('aria-expanded', String(visible)));
    if (visible) {
      globalPlayer?.pauseForSong();
      setMedia(state.mediaFiles.find((f) => f.id === mediaChooser.value) || state.mediaFiles[0]);
      restoreVideoPosition();
    } else setMedia();
  }
  function setVideoMinimized(minimized) {
    if (!videoContent || !videoSizeButton) return;
    const label = minimized ? 'Maximizar reproductor' : 'Minimizar reproductor';
    videoContent.classList.toggle('hidden', minimized);
    videoSizeButton.title = label;
    videoSizeButton.setAttribute('aria-label', label);
    videoSizeButton.setAttribute('aria-expanded', String(!minimized));
    videoSizeButton.querySelector('.material-icon').textContent = minimized ? 'add' : 'remove';
  }
  function positionVideo(left, top) {
    const bar = $('globalPlayerBar');
    const lowerEdge = !videoWidget.closest('.fullscreen-overlay') && bar?.offsetHeight
      ? bar.getBoundingClientRect().top - 8
      : innerHeight - 8;
    videoWidget.style.right = 'auto';
    videoWidget.style.bottom = 'auto';
    videoWidget.style.left = `${Math.max(8, Math.min(innerWidth - videoWidget.offsetWidth - 8, left))}px`;
    videoWidget.style.top = `${Math.max(8, Math.min(lowerEdge - videoWidget.offsetHeight, top))}px`;
  }
  function keepVideoInViewport() {
    if (!videoWidget.style.top || !videoWidget.offsetWidth) return;
    const { left, top } = videoWidget.getBoundingClientRect();
    positionVideo(left, top);
  }
  function restoreVideoPosition() {
    try {
      const pos = JSON.parse(localStorage.getItem('cancionero-video-position') || 'null');
      if (Number.isFinite(pos?.left) && Number.isFinite(pos?.top)) positionVideo(pos.left, pos.top);
    } catch {}
  }
  const videoHandle = $('videoDragHandle'),
    videoHeader = videoHandle.closest('.video-heading') ?? videoHandle,
    videoWidget = $('videoWidget'),
    videoPanel = $('videoCard') ?? videoWidget,
    videoContent = $('videoContent'),
    videoSizeButton = $('toggleVideoSize'),
    videoButtons = [$('showVideo'), $('showFullscreenVideo')].filter(Boolean);
  let mediaLoadTimeout;
  let videoDrag = null;
  let suppressDragClick = false;
  videoSizeButton?.addEventListener('click', () => {
    if (!videoContent) return;
    const { left, top } = videoWidget.getBoundingClientRect();
    setVideoMinimized(!videoContent.classList.contains('hidden'));
    positionVideo(left, top);
  });
  videoHeader.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    suppressDragClick = false;
    videoDrag = null;
    if (e.target.closest('.filter-menu')) return;
    const control = e.target.closest('button, select, a, .file-select');
    if (control && control !== videoHandle && !control.closest('.video-heading-title .file-select')) return;
    const { left, top } = videoWidget.getBoundingClientRect();
    videoDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, left, top, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (videoDrag?.id !== e.pointerId || e.buttons === 0) return;
    const dx = e.clientX - videoDrag.x;
    const dy = e.clientY - videoDrag.y;
    if (!videoDrag.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      videoHeader.setPointerCapture(e.pointerId);
      videoDrag.moved = true;
      suppressDragClick = true;
      videoHeader.classList.add('is-dragging');
    }
    e.preventDefault();
    positionVideo(videoDrag.left + dx, videoDrag.top + dy);
  });
  videoHeader.addEventListener('click', (e) => {
    if (!suppressDragClick || e.detail === 0) return;
    suppressDragClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  const saveVideoPosition = () => {
    const rect = videoWidget.getBoundingClientRect();
    try {
      localStorage.setItem(
        'cancionero-video-position',
        JSON.stringify({ left: rect.left, top: rect.top })
      );
    } catch {}
  };
  const finishVideoDrag = (e) => {
    if (videoDrag?.id !== e.pointerId) return;
    if (videoDrag.moved) saveVideoPosition();
    videoDrag = null;
    videoHeader.classList.remove('is-dragging');
  };
  window.addEventListener('pointerup', finishVideoDrag);
  window.addEventListener('pointercancel', finishVideoDrag);
  videoHeader.addEventListener('lostpointercapture', (e) => {
    if (e.target === videoHeader) finishVideoDrag(e);
  });
  videoHandle.addEventListener('keydown', (e) => {
    if (e.target !== videoHandle || e.altKey || e.ctrlKey || e.metaKey) return;
    const offsets = { ArrowUp: [0, -16], ArrowDown: [0, 16], ArrowLeft: [-16, 0], ArrowRight: [16, 0] };
    if (!Object.hasOwn(offsets, e.key)) return;
    const [x, y] = offsets[e.key];
    const { left, top } = videoWidget.getBoundingClientRect();
    e.preventDefault();
    positionVideo(left + x, top + y);
    saveVideoPosition();
  });
  window.addEventListener('resize', keepVideoInViewport);

  const fullscreenOverlay = $('fullscreenOverlay');
  const fullscreenDocument = $('fullscreenDocument');
  let pinchDistance = 0;
  let gestureScale = 0;
  let videoPlaceholder = null,
    fullscreenFallback = false;
  const canPinchWord = () => wordPreview?.parentElement === fullscreenDocument &&
    !fullscreenOverlay.classList.contains('hidden') && !wordPreview.classList.contains('hidden');

  function pinchWord(event) {
    const { 0: first, 1: second } = event.touches;
    if (!canPinchWord() || event.touches.length !== 2 ||
      !wordPages.contains(first.target) || !wordPages.contains(second.target)) {
      pinchDistance = 0;
      return;
    }
    event.preventDefault();
    const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
    if (event.type === 'touchmove' && pinchDistance && distance) {
      zoomWordAt(
        distance / pinchDistance,
        (first.clientX + second.clientX) / 2,
        (first.clientY + second.clientY) / 2
      );
    }
    pinchDistance = distance;
  }

  wordPages?.addEventListener('touchstart', pinchWord, { passive: false });
  wordPages?.addEventListener('touchmove', pinchWord, { passive: false });
  for (const type of ['touchend', 'touchcancel']) {
    wordPages?.addEventListener(type, () => { pinchDistance = 0; });
  }
  wordPages?.addEventListener('wheel', (event) => {
    if (!event.ctrlKey || !canPinchWord()) return;
    event.preventDefault();
    if (pinchDistance || gestureScale) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? wordPages.clientHeight : 1;
    zoomWordAt(Math.exp(-event.deltaY * unit / 600), event.clientX, event.clientY);
  }, { passive: false });

  // WebKit also exposes trackpad pinches as gesture events.
  wordPages?.addEventListener('gesturestart', (event) => {
    if (!canPinchWord()) return;
    event.preventDefault();
    gestureScale = event.scale;
  });
  wordPages?.addEventListener('gesturechange', (event) => {
    if (!canPinchWord() || !gestureScale) return;
    event.preventDefault();
    if (!pinchDistance) zoomWordAt(event.scale / gestureScale, event.clientX, event.clientY);
    gestureScale = event.scale;
  });
  wordPages?.addEventListener('gestureend', () => { gestureScale = 0; });

  function moveWordPreview(container, toolbar) {
    pinchDistance = 0;
    gestureScale = 0;
    const { scrollLeft, scrollTop } = wordPages;
    container.append(wordPreview);
    toolbar?.prepend(wordControls);
    layoutWordPages();
    wordPages.scrollTo(scrollLeft, scrollTop);
  }
  async function enterFullscreen() {
    const showingWord = wordPreview && !wordPreview.classList.contains('hidden');
    if (!showingWord && !$('documentFrame').getAttribute('src')) return;
    $('fullscreenFileName').textContent = $('documentLabel').textContent;
    const previous = $('fullscreenFrame');
    if (showingWord) previous.classList.add('hidden');
    else {
      const frame = previous.cloneNode(false);
      frame.classList.remove('hidden');
      frame.src = $('documentFrame').src;
      previous.replaceWith(frame);
    }
    if (!videoPlaceholder) {
      videoPlaceholder = document.createComment('video-widget-home');
      videoWidget.before(videoPlaceholder);
    }
    fullscreenOverlay.append(videoWidget);
    fullscreenOverlay.classList.remove('hidden');
    if (showingWord) moveWordPreview(fullscreenDocument, document.querySelector('.fullscreen-controls'));
    try {
      if (!fullscreenOverlay.requestFullscreen) throw new Error('Pantalla completa no disponible');
      await fullscreenOverlay.requestFullscreen();
    } catch {
      fullscreenFallback = true;
      fullscreenOverlay.classList.add('fullscreen-fallback');
    }
  }
  function finishFullscreen() {
    if (wordPreview?.parentElement === fullscreenDocument)
      moveWordPreview($('documentArea'), document.querySelector('.document-actions'));
    fullscreenOverlay.classList.add('hidden');
    fullscreenOverlay.classList.remove('fullscreen-fallback');
    fullscreenFallback = false;
    $('fullscreenFrame').removeAttribute('src');
    if (videoPlaceholder?.parentNode)
      videoPlaceholder.parentNode.insertBefore(videoWidget, videoPlaceholder.nextSibling);
    videoPlaceholder?.remove();
    videoPlaceholder = null;
  }
  async function exitFullscreen() {
    if (document.fullscreenElement === fullscreenOverlay) {
      try {
        await document.exitFullscreen();
      } catch {
        finishFullscreen();
      }
    } else finishFullscreen();
  }
  document.addEventListener('fullscreenchange', () => {
    if (
      !document.fullscreenElement &&
      !fullscreenFallback &&
      !fullscreenOverlay.classList.contains('hidden')
    )
      finishFullscreen();
  });
  $('enterFullscreen').addEventListener('click', enterFullscreen);
  $('exitFullscreen').addEventListener('click', exitFullscreen);
  for (const [id, factor] of [['wordZoomIn', 1.1], ['wordZoomOut', 1 / 1.1]])
    $(id)?.addEventListener('click', () => changeWordZoom(factor));
  for (const [id, fit] of [['wordFitWidth', 'width'], ['wordFitHeight', 'height']])
    $(id)?.addEventListener('click', () => {
      wordFit = fit;
      layoutWordPages();
    });
  if (wordPages) new ResizeObserver(layoutWordPages).observe(wordPages);
  wideWordPreview.addEventListener('change', layoutWordPages);
  const editModalTitle = $('editModalTitle');
  for (const [id, title] of [
    ['editFile', editModalTitle.textContent],
    ['folderLink', 'Carpeta abierta en otra pestaña']
  ]) {
    $(id).addEventListener('click', () => {
      editModalTitle.textContent = title;
      $('editModal').classList.remove('hidden');
      $('confirmEditReload').focus();
    });
  }
  printFile?.addEventListener('click', () => {
    if ($('documentArea').querySelector('#wordPreview:not(.hidden)')) {
      window.print();
    }
  });
  $('confirmEditReload').addEventListener('click', () => location.reload());
  $('refresh').addEventListener('click', loadSongs);
  if (cfg.folderId && !cfg.folderId.startsWith('PEGA_AQUI')) {
    $('rootFolderLink').href = driveUrl(cfg.folderId);
    $('rootFolderLink').classList.remove('hidden');
  }
  $('previousSongs').addEventListener('click', () => scrollSongPage(-1));
  $('nextSongs').addEventListener('click', () => scrollSongPage(1));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (
      $('indexView').classList.contains('hidden') ||
      $('songNavigation').classList.contains('hidden')
    )
      return;

    const focused = document.activeElement;
    if (
      focused?.matches('input, select, textarea, .filter-trigger, .filter-menu button') ||
      focused?.closest('#globalPlayer') ||
      focused?.isContentEditable
    ) return;

    const button = $(event.key === 'ArrowLeft' ? 'previousSongs' : 'nextSongs');
    if (button.disabled) return;

    event.preventDefault();
    button.click();
  });
  songList.addEventListener('wheel', scrollSongsWithWheel, { passive: false });
  songList.addEventListener('scroll', () => {
    if (songList.clientWidth === 0) return;
    indexScrollLeft = songList.scrollLeft;
    updateSongNavigation();
  });
  window.addEventListener('resize', updateSongNavigation);
  songList.addEventListener('click', (event) => {
    const button = event.target.closest('.song-row');
    if (!button) return;

    indexScrollLeft = songList.scrollLeft;
    const songId = button.dataset.id;
    const url = new URL(location.href);
    url.searchParams.set('song', songId);
    history.pushState(
      { view: 'song', songId, fromIndex: true },
      '',
      `${url.pathname}${url.search}${url.hash}`
    );
    openSong(songId);
  });
  $('sortOrder').addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderIndex();
  });
  $('searchInput').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderIndex();
  });
  $('songLanguage').value = state.language;
  $('songLanguage').addEventListener('change', (e) => {
    state.language = e.target.value;
    renderIndex();
  });
  const filterToolbar = $('searchInput').closest('.toolbar');
  const filterHeader = filterToolbar.parentElement;
  const indexHeader = filterToolbar.closest('.hero');
  const placeFilterToolbar = () => {
    if (horizontalSongList.matches) filterHeader.insertBefore(filterToolbar, $('alphabet'));
    else indexHeader.after(filterToolbar);
  };
  horizontalSongList.addEventListener('change', placeFilterToolbar);
  placeFilterToolbar();
  const desktop = matchMedia('(min-width: 721px) and (hover: hover) and (pointer: fine)');
  const supportsPopover = typeof HTMLElement.prototype.showPopover === 'function';
  const fileChooser = $('fileChooser');
  const fileChooserLabel = $('fileChooserLabel');
  const fileChooserMenu = supportsPopover && fileChooserLabel ? addDesktopSelect(fileChooser, desktop) : null;
  const mediaChooser = $('videoChooser');
  const mediaChooserLabel = $('mediaChooserLabel');
  const mediaChooserMenu = supportsPopover && mediaChooserLabel ? addDesktopSelect(mediaChooser, desktop) : null;
  if (supportsPopover) {
    for (const id of ['songLanguage', 'sortOrder']) {
      desktopFilterUpdates.push(addDesktopSelect($(id), desktop).syncValue);
    }
  }
  letterFilter.insertAdjacentHTML(
    'beforeend',
    letters.map((letter) => `<option value="${letter}">${letter}</option>`).join('')
  );
  letterFilter.addEventListener('change', (e) => {
    state.letter = e.target.value;
    renderIndex();
  });
  $('clearFilters').addEventListener('click', () => {
    state.query = '';
    state.letter = '';
    state.language = '';
    $('searchInput').value = '';
    $('songLanguage').value = '';
    renderIndex();
  });
  $('closeVideo').addEventListener('click', () => setVideoVisibility(false));
  videoButtons.forEach((button) => button.addEventListener('click', () => setVideoVisibility(!state.videoVisible)));
  const globalPlayer = initGlobalPlayer();
  $('backToIndex').addEventListener('click', () => {
    if (history.state?.view === 'song' && history.state.fromIndex) {
      history.back();
      return;
    }
    const url = new URL(location.href);
    url.searchParams.delete('song');
    history.replaceState({ view: 'index' }, '', `${url.pathname}${url.search}${url.hash}`);
    renderIndex();
  });
  $('retry').addEventListener('click', loadSongs);
  document.querySelectorAll('.notice-close').forEach((button) => {
    button.addEventListener('click', () => button.closest('.notice').classList.add('hidden'));
  });
  const initialSongId = new URLSearchParams(location.search).get('song');
  history.replaceState(
    initialSongId ? { view: 'song', songId: initialSongId, fromIndex: false } : { view: 'index' },
    '',
    location.href
  );
  window.addEventListener('popstate', () => {
    const songId = new URLSearchParams(location.search).get('song');
    if (songId) openSong(songId);
    else renderIndex(indexScrollLeft);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (fullscreenFallback) {
      e.preventDefault();
      exitFullscreen();
    } else if (document.activeElement === $('searchInput')) {
      $('searchInput').blur();
    }
  });
  if (
    cfg.driveApiKey &&
    !cfg.driveApiKey.startsWith('PEGA_AQUI') &&
    cfg.folderId &&
    !cfg.folderId.startsWith('PEGA_AQUI')
  )
    loadSongs();
  else {
    const notice = $('setupNotice');
    const message = notice.querySelector('.notice-message') ?? notice;
    message.innerHTML =
      'Para mostrar el cancionero sin iniciar sesión, completa <code>driveApiKey</code> y ' +
      '<code>folderId</code> en <code>config.js</code>. ' +
      'Si falta el archivo, créalo a partir de <code>config.example.js</code>.';
    notice.classList.remove('hidden');
    showView('indexView');
    $('loadingView').classList.add('hidden');
  }
})();
