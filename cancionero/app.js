(() => {
  'use strict';
  const cfg = window.CANCIONERO_CONFIG || {};
  const $ = id => document.getElementById(id);
  const state = { songs: [], letter: '', language: '', zoom: 1, currentSong: null, docs: [], videos: [], videoVisible: true, sort: 'asc', query: '' };
  const views = ['loadingView', 'indexView', 'songView', 'errorView'];
  const api = 'https://www.googleapis.com/drive/v3/files';
  const languagesByFolder = new Map([['espanol', 'es'], ['ingles', 'en']]);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const showView = name => views.forEach(id => $(id).classList.toggle('hidden', id !== name));
  const setLoading = text => { $('loadingText').textContent = text; showView('loadingView'); };
  const driveUrl = id => `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`;
  const previewUrl = f => {
    const id = encodeURIComponent(f.id);
    if (f.mimeType === 'application/vnd.google-apps.document') return `https://docs.google.com/document/d/${id}/preview`;
    if (f.mimeType === 'application/vnd.google-apps.spreadsheet') return `https://docs.google.com/spreadsheets/d/${id}/preview`;
    if (f.mimeType === 'application/vnd.google-apps.presentation') return `https://docs.google.com/presentation/d/${id}/embed?start=false&loop=false&delayms=3000`;
    return `https://drive.google.com/file/d/${id}/preview`;
  };
  const editUrl = f => f.webViewLink || (f.mimeType === 'application/vnd.google-apps.spreadsheet' ? `https://docs.google.com/spreadsheets/d/${f.id}/edit` : f.mimeType === 'application/vnd.google-apps.document' ? `https://docs.google.com/document/d/${f.id}/edit` : `https://drive.google.com/file/d/${f.id}/view`);
  const isVideo = f => f.mimeType?.startsWith('video/') || /\.(mp4|mov|m4v|webm|avi|mpeg|mpg)$/i.test(f.name);
  const isDoc = f => /^(application\/vnd\.google-apps\.(document|spreadsheet|presentation)|application\/(msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|vnd\.ms-excel|vnd\.oasis\.opendocument\.(text|spreadsheet)))/.test(f.mimeType || '') || /\.(docx?|xlsx?|odt|ods|pdf)$/i.test(f.name);

  async function driveList(query, fields = 'files(id,name,mimeType,webViewLink,modifiedTime)') {
    let all = [], pageToken;
    do {
      const p = new URLSearchParams({ q: query, fields: `${fields},nextPageToken`, pageSize: '100', orderBy: 'name', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' });
      if (pageToken) p.set('pageToken', pageToken);
      p.set('key', cfg.driveApiKey);
      const res = await fetch(`${api}?${p}`);
      if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error?.message || `Drive respondió ${res.status}.`); }
      const data = await res.json(); all = all.concat(data.files || []); pageToken = data.nextPageToken;
    } while (pageToken);
    return all;
  }
  function listFolders(parentId) {
    return driveList(`'${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
  }
  async function listSongs(rootId) {
    const folders = await listFolders(rootId);
    const songGroups = await Promise.all(folders.map(async folder => {
      const name = folder.name.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
      const language = languagesByFolder.get(name);
      if (!language) return [folder];

      const songs = await listFolders(folder.id);
      return songs.map(song => ({ ...song, language }));
    }));
    return songGroups.flat().sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }
  function showError(title, message) { $('errorTitle').textContent = title; $('errorMessage').textContent = message; showView('errorView'); }
  async function loadSongs() {
    setLoading('Cargando el cancionero público…');
    try {
      if (!cfg.driveApiKey || cfg.driveApiKey.startsWith('PEGA_AQUI') || !cfg.folderId || cfg.folderId.startsWith('PEGA_AQUI')) {
        showError('Falta configurar el acceso público', 'Completa driveApiKey y folderId en config.js. Si falta el archivo, créalo a partir de config.example.js.'); return;
      }
      state.songs = await listSongs(cfg.folderId);
      if (new URLSearchParams(location.search).has('song')) await openSong(new URLSearchParams(location.search).get('song'));
      else renderIndex();
    } catch (e) { showError('No se pudo leer el cancionero público', `${e.message} Comprueba que la carpeta y su contenido sean públicos, y que la API key tenga habilitada Google Drive API.`); }
  }
  function renderAlphabet() {
    const letters = ['#', ...'ABCDEFGHIJKLMN', 'Ñ', ...'OPQRSTUVWXYZ'];
    $('alphabet').innerHTML = letters.map(l => `<button class="letter${state.letter===l?' active':''}" data-letter="${l}" aria-pressed="${state.letter===l}">${l}</button>`).join('');
    $('alphabet').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { state.letter = state.letter === b.dataset.letter ? '' : b.dataset.letter; renderIndex(); }));
  }
  function renderIndex() {
    showView('indexView'); $('songCount').textContent = state.songs.length;
    const q = state.query.trim().toLocaleLowerCase('es');
    let rows = state.songs.filter(s => {
      if (state.language && s.language !== state.language) return false;
      const first = s.name.trim().charAt(0).toLocaleUpperCase('es');
      const normalized = first.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
      const matchesLetter = !state.letter || (state.letter === '#' ? !/^\p{L}/u.test(first) : state.letter === 'Ñ' ? first === 'Ñ' : normalized === state.letter && first !== 'Ñ');
      return (!q || s.name.toLocaleLowerCase('es').includes(q)) && matchesLetter;
    });
    if (state.sort === 'desc') rows.reverse();
    $('resultCount').textContent = `${rows.length} ${rows.length === 1 ? 'canción' : 'canciones'}`;
    $('clearFilters').classList.toggle('hidden', !q && !state.letter && !state.language);
    $('emptyState').classList.toggle('hidden', rows.length !== 0);
    $('songList').innerHTML = rows.map((s,i) => `<button class="song-row" data-id="${esc(s.id)}"><span class="row-number">${String(i+1).padStart(2,'0')}</span><span class="row-letter">${esc(s.name.slice(0,1).toLocaleUpperCase('es'))}</span><span class="row-name">${esc(s.name)}</span><span class="row-arrow">↗</span></button>`).join('');
    $('songList').querySelectorAll('.song-row').forEach(b => b.addEventListener('click', () => {
      const url = new URL(location.href);
      url.searchParams.set('song', b.dataset.id);
      history.pushState({ view: 'song', songId: b.dataset.id, fromIndex: true }, '', `${url.pathname}${url.search}${url.hash}`);
      openSong(b.dataset.id);
    }));
    renderAlphabet();
  }
  function setChooser(el, files, onChange) {
    el.innerHTML = files.map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('');
    el.classList.toggle('hidden', files.length < 2); el.onchange = () => onChange(files.find(f => f.id === el.value));
  }
  function setDocument(file) {
    const frame = $('documentFrame'), empty = $('documentEmpty');
    if (!file) { frame.classList.add('hidden'); empty.classList.remove('hidden'); $('documentLabel').textContent = 'Sin documento'; $('editFile').classList.add('hidden'); $('enterFullscreen').disabled = true; return; }
    frame.classList.remove('hidden'); empty.classList.add('hidden');
    frame.src = previewUrl(file); $('documentLabel').textContent = file.name;
    $('editFile').href = editUrl(file); $('editFile').classList.remove('hidden'); $('enterFullscreen').disabled = false;
    $('fullscreenFileName').textContent = file.name;
    $('fileMeta').textContent = file.mimeType?.includes('spreadsheet') || /\.xlsx?$/i.test(file.name) ? 'Hoja de cálculo · Vista previa de Google Drive' : 'Documento · Vista previa de Google Drive';
  }
  function setVideo(file) {
    if (file) $('videoFrame').src = previewUrl(file); else $('videoFrame').removeAttribute('src');
    $('openVideo').href = file ? editUrl(file) : '#';
  }
  async function openSong(id) {
    setLoading('Abriendo la canción…');
    try {
      const song = state.songs.find(s => s.id === id) || await fetch(`${api}/${encodeURIComponent(id)}?fields=id,name,mimeType,webViewLink,parents&key=${encodeURIComponent(cfg.driveApiKey)}`).then(async r => { if (!r.ok) throw new Error('No se pudo encontrar esta canción.'); return r.json(); });
      state.currentSong = song;
      const files = await driveList(`'${song.id}' in parents and trashed = false`);
      if (new URLSearchParams(location.search).get('song') !== id) return;
      state.docs = files.filter(isDoc).sort((a,b)=>a.name.localeCompare(b.name,'es',{sensitivity:'base'})); state.videos = files.filter(isVideo);
      $('songTitle').textContent = song.name; $('folderLink').href = driveUrl(song.id); $('songPosition').textContent = `${state.songs.findIndex(s=>s.id===id)+1} / ${state.songs.length}`;
      setChooser($('fileChooser'), state.docs, setDocument); setDocument(state.docs[0]);
      setChooser($('videoChooser'), state.videos, setVideo);
      const hasVideo = state.videos.length > 0; $('videoWidget').classList.toggle('hidden', !hasVideo);
      if (hasVideo) { setVideo(state.videos[0]); setVideoVisibility(false); restoreVideoPosition(); }
      else setVideoVisibility(false);
      showView('songView');
    } catch (e) { if (new URLSearchParams(location.search).get('song') === id) showError('No se pudo abrir la canción', e.message); }
  }
  function setVideoVisibility(visible) {
    state.videoVisible = visible;
    $('videoCard').classList.toggle('hidden', !visible);
    $('showVideo').setAttribute('aria-expanded', String(visible));
    if (!visible) $('videoFrame').removeAttribute('src');
    else if (state.videos.length && !$('videoFrame').getAttribute('src')) setVideo(state.videos.find(f=>f.id===$('videoChooser').value) || state.videos[0]);
  }
  function restoreVideoPosition() {
    try {
      const pos = JSON.parse(localStorage.getItem('cancionero-video-position') || 'null');
      if (Number.isFinite(pos?.left) && Number.isFinite(pos?.top)) {
        const widget = $('videoWidget');
        widget.style.right = 'auto'; widget.style.bottom = 'auto';
        widget.style.left = `${Math.max(8, Math.min(innerWidth - widget.offsetWidth - 8, pos.left))}px`;
        widget.style.top = `${Math.max(8, Math.min(innerHeight - widget.offsetHeight - 8, pos.top))}px`;
      }
    } catch { }
  }
  const videoHandle = $('videoDragHandle'), videoWidget = $('videoWidget');
  let videoDrag = null;
  videoHandle.addEventListener('pointerdown', e => {
    if (e.target.closest('button, select, a')) return;
    const rect = videoWidget.getBoundingClientRect();
    videoDrag = { offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top };
    videoWidget.style.right = 'auto'; videoWidget.style.bottom = 'auto';
    videoHandle.setPointerCapture(e.pointerId); e.preventDefault();
  });
  videoHandle.addEventListener('pointermove', e => {
    if (!videoDrag) return;
    const left = Math.max(8, Math.min(innerWidth - videoWidget.offsetWidth - 8, e.clientX - videoDrag.offsetX));
    const highest = $('videoCard').classList.contains('hidden') ? 8 : Math.max(8, $('videoCard').offsetHeight + 8);
    const top = Math.max(highest, Math.min(innerHeight - videoWidget.offsetHeight - 8, e.clientY - videoDrag.offsetY));
    videoWidget.style.left = `${left}px`; videoWidget.style.top = `${top}px`;
  });
  const saveVideoPosition = () => {
    if (!videoDrag) return;
    videoDrag = null;
    const rect = videoWidget.getBoundingClientRect();
    try { localStorage.setItem('cancionero-video-position', JSON.stringify({ left: rect.left, top: rect.top })); } catch { }
  };
  videoHandle.addEventListener('pointerup', saveVideoPosition); videoHandle.addEventListener('pointercancel', saveVideoPosition);

  const fullscreenOverlay = $('fullscreenOverlay'), fullscreenFrame = $('fullscreenFrame');
  let videoPlaceholder = null, fullscreenFallback = false;
  function setZoom(n) {
    state.zoom = Math.max(.6, Math.min(1.6, Math.round(n * 10) / 10));
    $('documentFrame').style.zoom = state.zoom; fullscreenFrame.style.zoom = state.zoom;
    $('zoomLabel').textContent = $('fullZoomLabel').textContent = `${Math.round(state.zoom * 100)}%`;
  }
  async function enterFullscreen() {
    if (!$('documentFrame').getAttribute('src')) return;
    $('fullscreenFileName').textContent = $('documentLabel').textContent;
    fullscreenFrame.src = $('documentFrame').src;
    setZoom(state.zoom);
    if (!videoPlaceholder) { videoPlaceholder = document.createComment('video-widget-home'); videoWidget.before(videoPlaceholder); }
    fullscreenOverlay.append(videoWidget);
    fullscreenOverlay.classList.remove('hidden');
    try {
      if (!fullscreenOverlay.requestFullscreen) throw new Error('Pantalla completa no disponible');
      await fullscreenOverlay.requestFullscreen();
    } catch {
      fullscreenFallback = true; fullscreenOverlay.classList.add('fullscreen-fallback');
    }
  }
  function finishFullscreen() {
    fullscreenOverlay.classList.add('hidden'); fullscreenOverlay.classList.remove('fullscreen-fallback');
    fullscreenFallback = false; fullscreenFrame.removeAttribute('src');
    if (videoPlaceholder?.parentNode) videoPlaceholder.parentNode.insertBefore(videoWidget, videoPlaceholder.nextSibling);
    videoPlaceholder?.remove(); videoPlaceholder = null;
  }
  async function exitFullscreen() {
    if (document.fullscreenElement === fullscreenOverlay) {
      try { await document.exitFullscreen(); } catch { finishFullscreen(); }
    } else finishFullscreen();
  }
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && !fullscreenFallback && !fullscreenOverlay.classList.contains('hidden')) finishFullscreen();
  });
  $('enterFullscreen').addEventListener('click', enterFullscreen);
  $('exitFullscreen').addEventListener('click', exitFullscreen);
  $('fullZoomIn').addEventListener('click', () => setZoom(state.zoom + .1));
  $('fullZoomOut').addEventListener('click', () => setZoom(state.zoom - .1));
  $('fitHeight').addEventListener('click', () => { setZoom(1); $('fullscreenDocument').scrollTo(0, 0); });
  $('editFile').addEventListener('click', () => { $('editModal').classList.remove('hidden'); $('confirmEditReload').focus(); });
  $('confirmEditReload').addEventListener('click', () => location.reload());
  $('refresh').addEventListener('click', loadSongs);
  $('sortOrder').addEventListener('change', e => { state.sort = e.target.value; renderIndex(); });
  $('searchInput').addEventListener('input', e => { state.query = e.target.value; renderIndex(); });
  $('songLanguage').value = state.language;
  $('songLanguage').addEventListener('change', e => { state.language = e.target.value; renderIndex(); });
  $('clearFilters').addEventListener('click', () => {
    state.query = '';
    state.letter = '';
    state.language = '';
    $('searchInput').value = '';
    $('songLanguage').value = '';
    renderIndex();
  });
  $('zoomIn').addEventListener('click', () => setZoom(state.zoom + .1)); $('zoomOut').addEventListener('click', () => setZoom(state.zoom - .1));
  $('closeVideo').addEventListener('click', () => setVideoVisibility(false)); $('showVideo').addEventListener('click', () => setVideoVisibility($('videoCard').classList.contains('hidden')));
  $('backToIndex').addEventListener('click', () => {
    if (history.state?.view === 'song' && history.state.fromIndex) { history.back(); return; }
    const url = new URL(location.href);
    url.searchParams.delete('song');
    history.replaceState({ view: 'index' }, '', `${url.pathname}${url.search}${url.hash}`);
    renderIndex();
  });
  $('retry').addEventListener('click', loadSongs);
  const initialSongId = new URLSearchParams(location.search).get('song');
  history.replaceState(initialSongId ? { view: 'song', songId: initialSongId, fromIndex: false } : { view: 'index' }, '', location.href);
  window.addEventListener('popstate', () => {
    const songId = new URLSearchParams(location.search).get('song');
    if (songId) openSong(songId);
    else renderIndex();
  });
  document.addEventListener('keydown', e => { if (e.key==='/' && !['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName) && !new URLSearchParams(location.search).has('song')) { e.preventDefault(); $('searchInput').focus(); } if (e.key==='Escape' && fullscreenFallback) { e.preventDefault(); exitFullscreen(); } else if (e.key==='Escape' && document.activeElement===$('searchInput')) { $('searchInput').blur(); } });
  if (cfg.driveApiKey && !cfg.driveApiKey.startsWith('PEGA_AQUI') && cfg.folderId && !cfg.folderId.startsWith('PEGA_AQUI')) loadSongs();
  else { $('setupNotice').innerHTML='Para mostrar el cancionero sin iniciar sesión, completa <code>driveApiKey</code> y <code>folderId</code> en <code>config.js</code>. Si falta el archivo, créalo a partir de <code>config.example.js</code>.'; $('setupNotice').classList.remove('hidden'); showView('indexView'); $('loadingView').classList.add('hidden'); }
})();
