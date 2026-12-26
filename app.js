(() => {
  'use strict';

  const KEYS = {
    songs: 'fretdeck_songs',
    setlists: 'fretdeck_setlists',
    ampPresets: 'fretdeck_amp_presets',
    pedalDefaults: 'fretdeck_pedal_defaults',
    guitarImages: 'fretdeck_guitar_images',
    lastImport: 'fretdeck_last_import_meta'
  };

  const DEFAULT_PEDAL_DEFAULTS = {
    ts9: { drive: 55, tone: 50, level: 65, active: false },
    ds1: { tone: 50, dist: 60, level: 60, active: false },
    fuzz: { fuzz: 70, volume: 65, active: false },
    chorus: { rate: 45, depth: 55, mix: 50, active: false },
    delay: { time: 400, feedback: 35, mix: 40, active: false },
    reverb: { decay: 55, tone: 50, mix: 35, active: false }
  };

  const PEDAL_META = [
    { id: 'ts9', name: 'Tube Screamer', color: '#16a34a', knobs: ['drive', 'tone', 'level'] },
    { id: 'ds1', name: 'Distortion DS', color: '#ea580c', knobs: ['tone', 'dist', 'level'] },
    { id: 'fuzz', name: 'Classic Fuzz', color: '#9333ea', knobs: ['fuzz', 'volume'] },
    { id: 'chorus', name: 'Analog Chorus', color: '#2563eb', knobs: ['rate', 'depth', 'mix'] },
    { id: 'delay', name: 'Tape Delay', color: '#0d9488', knobs: ['time', 'feedback', 'mix'] },
    { id: 'reverb', name: 'Spring Reverb', color: '#d97706', knobs: ['decay', 'tone', 'mix'] }
  ];

  const GUITAR_TYPES = ['Stratocaster', 'Les Paul', 'Hollowbody', 'Acoustic'];

  const DEMO_DATA = {
    songs: [
      {
        id: 'song-1',
        title: 'This Charming Man',
        artist: 'The Smiths',
        tuning: 'Standard',
        capo: 2,
        bpm: 132,
        confidence: 4,
        guitar: 'Stratocaster',
        ampPreset: 'Vox AC30 Chime',
        lyrics: "Punctured bicycle on a hillside desolate\nWill nature make a man of me yet?\n...\nI would go out tonight, but I haven't got a stitch to wear.",
        syncNotes: 'Capo 2. Clean bridge+middle, subtle chorus, lock into the arpeggio turnaround.',
        tabs: 'e|--0---0---0---|\nB|--2---3---2---|',
        tabImages: [],
        videos: [],
        pedalSettings: {
          ...DEFAULT_PEDAL_DEFAULTS,
          chorus: { rate: 52, depth: 60, mix: 45, active: true }
        }
      },
      {
        id: 'song-2',
        title: 'Reptilia',
        artist: 'The Strokes',
        tuning: 'Standard',
        capo: 0,
        bpm: 152,
        confidence: 5,
        guitar: 'Hollowbody',
        ampPreset: 'Crunch Edge',
        lyrics: 'He seemed impressed by the way you came in\nTell us how you afforded that rock and roll lifestyle.',
        syncNotes: 'Tight octave riff; kick in overdrive for the chorus.',
        tabs: '',
        tabImages: [],
        videos: [],
        pedalSettings: {
          ...DEFAULT_PEDAL_DEFAULTS,
          ts9: { drive: 62, tone: 58, level: 70, active: true }
        }
      }
    ],
    setlists: [
      {
        id: 'sl-default',
        name: 'Main Gig Set',
        items: [
          { id: 'it-1', type: 'song', songId: 'song-1' },
          { id: 'it-2', type: 'break', label: 'Quick Tune / Drink Break' },
          { id: 'it-3', type: 'song', songId: 'song-2' }
        ]
      }
    ],
    ampPresets: ['Vox AC30 Chime', 'Crunch Edge', 'Clean Fender', 'High Gain Brit'],
    pedalDefaults: DEFAULT_PEDAL_DEFAULTS,
    guitarImages: {}
  };

  const escapeHtml = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const normalizeTuning = (t) => (t && String(t).trim()) || 'Standard';

  const sanitizeJsonFilename = (name) => {
    const cleaned = String(name || '')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '-');
    const base = cleaned || `fretdeck-backup-${new Date().toISOString().slice(0, 10)}`;
    return base.toLowerCase().endsWith('.json') ? base : `${base}.json`;
  };

  const stripBom = (text) => String(text || '').replace(/^\uFEFF/, '');

  const safeGetStorage = (key, fallback) => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return { value: fallback, exists: false };
      return { value: JSON.parse(raw), exists: true };
    } catch {
      return { value: fallback, exists: false };
    }
  };

  const safeSetStorage = (key, value, onError) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      if (onError) onError(err);
      return false;
    }
  };

  const copyToClipboardSafe = async (text) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  };

  const clonePedals = (src) => {
    const out = {};
    PEDAL_META.forEach((m) => {
      const base = DEFAULT_PEDAL_DEFAULTS[m.id];
      out[m.id] = { ...base, ...((src && src[m.id]) || {}) };
    });
    return out;
  };

  function guitarSvgHtml(type = 'Stratocaster', size = 44) {
    const palette = {
      Stratocaster: '#38bdf8',
      'Les Paul': '#f59e0b',
      Hollowbody: '#ef4444',
      Acoustic: '#d97706'
    };
    const fill = palette[type] || '#38bdf8';
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" aria-hidden="true">
      <path d="M46 8l10 10-7 7-10-10 7-7z" fill="#94a3b8"/>
      <path d="M42 16l6 6-18 18-6-6 18-18z" fill="#cbd5e1"/>
      <path d="M28 29c5-2 11 1 13 6 2 5 0 11-4 14-4 3-7 8-12 9-6 1-12-3-13-9-1-6 3-11 7-14 3-2 6-5 9-6z" fill="${fill}" stroke="#0f172a" stroke-width="2"/>
      <circle cx="23" cy="43" r="4" fill="#0f172a"/>
    </svg>`;
  }

  function pedalSvgHtml(meta, active) {
    return `<svg viewBox="0 0 72 96" width="44" height="58" aria-hidden="true">
      <rect x="4" y="4" width="64" height="88" rx="10" fill="${meta.color}" stroke="${active ? '#ffffff' : '#1e293b'}" stroke-width="${active ? '3' : '2'}"/>
      <circle cx="21" cy="24" r="6" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.5"/>
      <circle cx="36" cy="24" r="6" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.5"/>
      <circle cx="51" cy="24" r="6" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.5"/>
      <rect x="24" y="58" width="24" height="22" rx="4" fill="#cbd5e1"/>
      <circle cx="36" cy="45" r="4" fill="${active ? '#4ade80' : '#475569'}"/>
    </svg>`;
  }

  // --- App State ---
  const state = {
    activeTab: 'library',
    songs: (() => {
      const r = safeGetStorage(KEYS.songs, DEMO_DATA.songs);
      return Array.isArray(r.value) ? r.value : DEMO_DATA.songs;
    })(),
    setlists: (() => {
      const r = safeGetStorage(KEYS.setlists, DEMO_DATA.setlists);
      return Array.isArray(r.value) ? r.value : DEMO_DATA.setlists;
    })(),
    ampPresets: (() => {
      const r = safeGetStorage(KEYS.ampPresets, DEMO_DATA.ampPresets);
      return Array.isArray(r.value) ? r.value : DEMO_DATA.ampPresets;
    })(),
    pedalDefaults: (() => {
      const r = safeGetStorage(KEYS.pedalDefaults, DEFAULT_PEDAL_DEFAULTS);
      return { ...DEFAULT_PEDAL_DEFAULTS, ...(r.value || {}) };
    })(),
    guitarImages: (() => {
      const r = safeGetStorage(KEYS.guitarImages, {});
      return r.value && typeof r.value === 'object' ? r.value : {};
    })(),
    lastImportMeta: safeGetStorage(KEYS.lastImport, null).value,

    query: '',
    minConf: 0,
    practiceIdx: 0,
    stageSetlistId: '',
    stageIdx: 0,
    stageFontSize: 20,
    autoScroll: false,
    selectedSetlistId: '',

    modal: null, // { type, payload }
    toastTimer: null
  };

  state.stageSetlistId = state.setlists[0]?.id || '';
  state.selectedSetlistId = state.setlists[0]?.id || '';

  // --- Metronome ---
  const metronome = {
    playing: false,
    bpm: 120,
    ctx: null,
    timer: null,
    start(bpm) {
      this.stop();
      this.bpm = Math.max(40, Math.min(240, Number(bpm) || 120));
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx && !this.ctx) this.ctx = new AudioCtx();
      const ms = Math.max(200, Math.round(60000 / this.bpm));
      const tick = () => {
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.04);
      };
      tick();
      this.timer = setInterval(tick, ms);
      this.playing = true;
    },
    stop() {
      this.playing = false;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }
  };

  // --- Auto-scroll ---
  let autoScrollTimer = null;
  function syncAutoScroll() {
    if (autoScrollTimer) {
      clearInterval(autoScrollTimer);
      autoScrollTimer = null;
    }
    if (!state.autoScroll || state.activeTab !== 'stage') return;
    autoScrollTimer = setInterval(() => {
      const el = document.getElementById('stage-lyrics-box');
      if (el) el.scrollTop += 1;
    }, 60);
  }

  function showToast(msg, type = 'info') {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('is-error', type === 'error');
    el.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3600);
  }

  function persistAll() {
    const onErr = () => showToast('Storage quota reached — export JSON to back up.', 'error');
    safeSetStorage(KEYS.songs, state.songs, onErr);
    safeSetStorage(KEYS.setlists, state.setlists, onErr);
    safeSetStorage(KEYS.ampPresets, state.ampPresets, onErr);
    safeSetStorage(KEYS.pedalDefaults, state.pedalDefaults, onErr);
    safeSetStorage(KEYS.guitarImages, state.guitarImages, onErr);
    if (state.lastImportMeta) safeSetStorage(KEYS.lastImport, state.lastImportMeta, onErr);
  }

  function exportPayloadJson(filename) {
    const finalName = sanitizeJsonFilename(filename);
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      songs: state.songs,
      setlists: state.setlists,
      ampPresets: state.ampPresets,
      pedalDefaults: state.pedalDefaults,
      guitarImages: state.guitarImages
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    showToast(`Exported ${finalName} (${state.songs.length} songs, ${state.setlists.length} setlists)`);
  }

  function applyImportedPayload(rawText, sourceName = 'pasted-json.json') {
    const parsed = JSON.parse(stripBom(rawText));
    const envelope = Array.isArray(parsed)
      ? { songs: parsed }
      : parsed?.data && Array.isArray(parsed.data.songs)
        ? parsed.data
        : parsed;

    if (!envelope || !Array.isArray(envelope.songs)) {
      throw new Error('JSON must contain a songs array.');
    }

    const nextPedalDefaults = { ...DEFAULT_PEDAL_DEFAULTS, ...(envelope.pedalDefaults || {}) };

    state.songs = envelope.songs.map((s, i) => {
      const mergedPedals = {};
      PEDAL_META.forEach((meta) => {
        const base = nextPedalDefaults[meta.id] || DEFAULT_PEDAL_DEFAULTS[meta.id];
        mergedPedals[meta.id] = { ...base, ...(s.pedalSettings?.[meta.id] || {}) };
      });
      return {
        id: s.id || `imported-${Date.now()}-${i}`,
        title: s.title || 'Untitled',
        artist: s.artist || '',
        tuning: normalizeTuning(s.tuning),
        capo: Number(s.capo) || 0,
        bpm: Number(s.bpm) || 120,
        confidence: Number(s.confidence) || 3,
        guitar: GUITAR_TYPES.includes(s.guitar) ? s.guitar : 'Stratocaster',
        ampPreset: s.ampPreset || 'Vox AC30 Chime',
        lyrics: s.lyrics || '',
        syncNotes: s.syncNotes || '',
        tabs: s.tabs || '',
        tabImages: Array.isArray(s.tabImages) ? s.tabImages : [],
        videos: Array.isArray(s.videos) ? s.videos : [],
        pedalSettings: mergedPedals
      };
    });

    if (Array.isArray(envelope.setlists)) state.setlists = envelope.setlists;
    if (Array.isArray(envelope.ampPresets) && envelope.ampPresets.length) state.ampPresets = envelope.ampPresets;
    state.pedalDefaults = nextPedalDefaults;
    if (envelope.guitarImages && typeof envelope.guitarImages === 'object') {
      state.guitarImages = envelope.guitarImages;
    }

    state.lastImportMeta = { fileName: sourceName, importedAt: new Date().toISOString() };
    state.practiceIdx = 0;
    state.stageIdx = 0;
    state.stageSetlistId = state.setlists[0]?.id || '';
    state.selectedSetlistId = state.setlists[0]?.id || '';
    persistAll();
    render();
    showToast(`Imported ${state.songs.length} songs from ${sourceName}`);
  }

  function filteredSongs() {
    const q = state.query.trim().toLowerCase();
    return state.songs.filter((s) => {
      if ((Number(s.confidence) || 0) < state.minConf) return false;
      if (!q) return true;
      return (
        String(s.title || '').toLowerCase().includes(q) ||
        String(s.artist || '').toLowerCase().includes(q) ||
        String(s.tuning || '').toLowerCase().includes(q)
      );
    });
  }

  function metronomeHtml(bpm) {
    const safeBpm = Number(bpm) || 120;
    return `<div class="metronome">
      <span class="muted">BPM</span>
      <input type="number" id="metro-bpm" min="40" max="240" value="${safeBpm}">
      <button type="button" id="metro-toggle" class="btn btn-sm ${metronome.playing ? 'btn-danger' : 'btn-ok'}">
        ${metronome.playing ? 'Stop' : 'Click'}
      </button>
    </div>`;
  }

  function renderLibrary() {
    const list = filteredSongs();
    return `
      <div class="toolbar">
        <input type="search" id="search-input" placeholder="Search title, artist, tuning..." value="${escapeHtml(state.query)}" style="max-width:280px">
        <select id="conf-filter" style="max-width:170px">
          <option value="0" ${state.minConf === 0 ? 'selected' : ''}>All confidence</option>
          <option value="3" ${state.minConf === 3 ? 'selected' : ''}>3+ / 5</option>
          <option value="4" ${state.minConf === 4 ? 'selected' : ''}>4+ / 5</option>
          <option value="5" ${state.minConf === 5 ? 'selected' : ''}>5 / 5</option>
        </select>
        <button type="button" id="btn-new-song" class="btn">+ New Song</button>
      </div>
      <div class="grid-cards">
        ${list.map((s) => `
          <article class="card">
            <div class="card-head">
              <div>
                <h3 class="card-title">${escapeHtml(s.title)}</h3>
                <div class="muted">${escapeHtml(s.artist || 'Unknown artist')}</div>
              </div>
              ${guitarSvgHtml(s.guitar, 40)}
            </div>
            <div class="badges">
              <span class="badge">${escapeHtml(normalizeTuning(s.tuning))}</span>
              <span class="badge">Capo ${Number(s.capo) || 0}</span>
              <span class="badge">${Number(s.bpm) || 120} BPM</span>
              <span class="badge">${escapeHtml(s.ampPreset || 'Amp')}</span>
              <span class="badge">Conf ${Number(s.confidence) || 3}/5</span>
            </div>
            <div class="row-gap">
              <button type="button" class="btn btn-sm btn-secondary" data-edit-song="${escapeHtml(s.id)}">Edit</button>
              <button type="button" class="btn btn-sm btn-ghost" data-practice-song="${escapeHtml(s.id)}">Practice</button>
              <button type="button" class="btn btn-sm btn-danger" data-delete-song="${escapeHtml(s.id)}">Delete</button>
            </div>
          </article>
        `).join('') || '<p class="muted">No matching songs.</p>'}
      </div>
    `;
  }

  function renderPractice() {
    if (!state.songs.length) return '<p class="muted">Add a song in Library first.</p>';
    const idx = Math.max(0, Math.min(state.practiceIdx, state.songs.length - 1));
    const s = state.songs[idx];
    const activePedals = PEDAL_META.filter((m) => s.pedalSettings?.[m.id]?.active);

    return `
      <div class="toolbar">
        <select id="practice-select" style="max-width:340px">
          ${state.songs.map((song, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${escapeHtml(song.title)} — ${escapeHtml(song.artist || '')}</option>`).join('')}
        </select>
        ${metronomeHtml(s.bpm)}
        <button type="button" class="btn btn-secondary" data-edit-song="${escapeHtml(s.id)}">Edit Song</button>
      </div>
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">${escapeHtml(s.title)}</h2>
            <div class="muted">${escapeHtml(s.artist)} · ${escapeHtml(s.guitar)} · ${escapeHtml(s.ampPreset)} · Capo ${Number(s.capo) || 0}</div>
          </div>
          ${guitarSvgHtml(s.guitar, 48)}
        </div>
        ${s.syncNotes ? `<div class="mono-box">${escapeHtml(s.syncNotes)}</div>` : ''}
        <div class="stage-lyrics">${escapeHtml(s.lyrics || 'No lyrics added.')}</div>
        ${s.tabs ? `<div class="mono-box">${escapeHtml(s.tabs)}</div>` : ''}
        ${activePedals.length ? `
          <div class="badges">
            ${activePedals.map((p) => `<span class="badge">${escapeHtml(p.name)} ON</span>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderStage() {
    const sl = state.setlists.find((x) => x.id === state.stageSetlistId) || state.setlists[0] || null;
    const items = sl?.items || [];
    const idx = items.length ? Math.max(0, Math.min(state.stageIdx, items.length - 1)) : 0;
    const item = items[idx] || null;
    const song = item?.type === 'song' ? state.songs.find((s) => s.id === item.songId) || null : null;

    return `
      <div class="toolbar">
        <select id="stage-setlist" style="max-width:260px">
          ${state.setlists.map((s) => `<option value="${escapeHtml(s.id)}" ${sl && s.id === sl.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
        </select>
        <button type="button" id="stage-prev" class="btn btn-secondary" ${idx === 0 ? 'disabled' : ''}>Prev</button>
        <span class="muted">${items.length ? `${idx + 1} / ${items.length}` : '0 / 0'}</span>
        <button type="button" id="stage-next" class="btn btn-secondary" ${idx >= items.length - 1 ? 'disabled' : ''}>Next</button>
        <button type="button" id="stage-autoscroll" class="btn ${state.autoScroll ? 'btn-ok' : 'btn-ghost'}">
          Auto-Scroll: ${state.autoScroll ? 'ON' : 'OFF'}
        </button>
        <label class="muted">Size
          <input type="range" id="stage-font-size" min="15" max="36" value="${state.stageFontSize}" style="width:90px;vertical-align:middle">
        </label>
      </div>
      <div class="card">
        ${!item ? '<p class="muted">This setlist has no items yet.</p>' : item.type === 'break' ? `
          <h2 class="card-title">${escapeHtml(item.label || 'Break')}</h2>
          <p class="muted">Take a breath, tune up, check levels.</p>
        ` : !song ? '<p class="muted">Referenced song was deleted.</p>' : `
          <div class="card-head">
            <div>
              <h2 class="card-title" style="font-size:24px">${escapeHtml(song.title)}</h2>
              <div class="muted">${escapeHtml(song.artist)} · ${escapeHtml(song.tuning)} · Capo ${Number(song.capo) || 0} · ${Number(song.bpm) || 120} BPM · ${escapeHtml(song.ampPreset)}</div>
            </div>
            ${metronomeHtml(song.bpm)}
          </div>
          ${song.syncNotes ? `<div class="mono-box">${escapeHtml(song.syncNotes)}</div>` : ''}
          <div id="stage-lyrics-box" class="stage-lyrics" style="font-size:${state.stageFontSize}px">${escapeHtml(song.lyrics || 'No lyrics.')}</div>
        `}
      </div>
    `;
  }

  function renderSetlists() {
    const selected = state.setlists.find((s) => s.id === state.selectedSetlistId) || state.setlists[0] || null;
    return `
      <form id="form-new-setlist" class="toolbar">
        <input type="text" id="new-setlist-name" placeholder="New setlist name..." style="max-width:260px">
        <button type="submit" class="btn">Create Setlist</button>
      </form>
      <div class="form-grid">
        <div class="card">
          <h3 class="card-title">Setlists</h3>
          ${state.setlists.map((s) => `
            <div class="list-item">
              <button type="button" class="btn btn-sm ${selected && s.id === selected.id ? '' : 'btn-ghost'}" data-select-setlist="${escapeHtml(s.id)}">
                ${escapeHtml(s.name)} (${(s.items || []).length})
              </button>
              <button type="button" class="btn btn-sm btn-danger" data-delete-setlist="${escapeHtml(s.id)}">✕</button>
            </div>
          `).join('') || '<p class="muted">No setlists yet.</p>'}
        </div>
        <div class="card">
          ${!selected ? '<p class="muted">Select or create a setlist.</p>' : `
            <div class="card-head">
              <h3 class="card-title">${escapeHtml(selected.name)}</h3>
              <div class="row-gap">
                <button type="button" class="btn btn-sm" data-open-picker="${escapeHtml(selected.id)}">+ Song</button>
                <button type="button" class="btn btn-sm btn-secondary" data-add-break="${escapeHtml(selected.id)}">+ Break</button>
              </div>
            </div>
            ${(selected.items || []).map((it, i) => {
              const song = it.type === 'song' ? state.songs.find((s) => s.id === it.songId) : null;
              const label = it.type === 'break' ? (it.label || 'Break') : (song ? `${song.title} — ${song.artist}` : 'Missing song');
              return `
                <div class="list-item">
                  <span><strong>${i + 1}.</strong> ${escapeHtml(label)}</span>
                  <div class="row-gap">
                    <button type="button" class="btn btn-sm btn-ghost" data-move-item="${escapeHtml(selected.id)}:${i}:-1" ${i === 0 ? 'disabled' : ''}>↑</button>
                    <button type="button" class="btn btn-sm btn-ghost" data-move-item="${escapeHtml(selected.id)}:${i}:1" ${i >= selected.items.length - 1 ? 'disabled' : ''}>↓</button>
                    <button type="button" class="btn btn-sm btn-danger" data-remove-item="${escapeHtml(selected.id)}:${i}">✕</button>
                  </div>
                </div>
              `;
            }).join('') || '<p class="muted">Empty setlist.</p>'}
          `}
        </div>
      </div>
    `;
  }

  function renderRigs() {
    return `
      <div class="card" style="margin-bottom:16px">
        <h3 class="card-title">Amp Presets</h3>
        <div class="badges">
          ${state.ampPresets.map((a) => `<span class="badge">${escapeHtml(a)}</span>`).join('')}
        </div>
        <form id="form-add-amp" class="row-gap">
          <input type="text" id="new-amp-name" placeholder="Add amp preset (e.g. Vox VT20+ Boutique CL)..." style="max-width:320px">
          <button type="submit" class="btn btn-sm">Add Preset</button>
        </form>
      </div>
      <div class="pedal-grid">
        ${PEDAL_META.map((meta) => {
          const p = state.pedalDefaults[meta.id] || DEFAULT_PEDAL_DEFAULTS[meta.id];
          return `
            <div class="pedal-card">
              <div class="pedal-head">
                ${pedalSvgHtml(meta, !!p.active)}
                <div>
                  <strong>${escapeHtml(meta.name)}</strong>
                  <div class="muted">${p.active ? 'Default ON' : 'Default OFF'}</div>
                </div>
              </div>
              <button type="button" class="btn btn-sm ${p.active ? 'btn-ok' : 'btn-ghost'}" data-toggle-pedal-default="${escapeHtml(meta.id)}">
                ${p.active ? 'Active' : 'Bypassed'}
              </button>
              ${meta.knobs.map((k) => {
                const max = k === 'time' ? 1000 : 100;
                const val = Number(p[k] ?? 50);
                return `
                  <div class="knob-row">
                    <label>${escapeHtml(k)}</label>
                    <input type="range" min="0" max="${max}" value="${val}" data-pedal-knob="${escapeHtml(meta.id)}:${escapeHtml(k)}">
                    <span>${val}</span>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const m = state.modal;
    if (!m) {
      root.innerHTML = '';
      return;
    }

    if (m.type === 'zoom') {
      root.innerHTML = `
        <div class="modal-backdrop" data-modal-close="1">
          <div class="modal-panel" onclick="event.stopPropagation()">
            <div class="modal-header"><h2>Preview</h2><button type="button" class="btn btn-sm btn-ghost" data-modal-close="1">✕</button></div>
            <div class="modal-body"><img src="${escapeHtml(m.src)}" alt="Tab preview" style="max-width:100%;border-radius:10px"></div>
          </div>
        </div>
      `;
      return;
    }

    if (m.type === 'song-editor') {
      const s = m.song;
      const pedals = clonePedals(s.pedalSettings);
      root.innerHTML = `
        <div class="modal-backdrop" data-modal-close="1">
          <div class="modal-panel" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h2>${s._isNew ? 'New Song' : 'Edit Song'}</h2>
              <button type="button" class="btn btn-sm btn-ghost" data-modal-close="1">✕</button>
            </div>
            <form id="form-song-editor" class="modal-body">
              <div class="form-grid">
                <div class="field"><label>Title</label><input name="title" required value="${escapeHtml(s.title)}"></div>
                <div class="field"><label>Artist</label><input name="artist" value="${escapeHtml(s.artist)}"></div>
                <div class="field"><label>Tuning</label><input name="tuning" value="${escapeHtml(s.tuning)}"></div>
                <div class="field"><label>Capo</label><input type="number" name="capo" min="0" max="12" value="${Number(s.capo) || 0}"></div>
                <div class="field"><label>BPM</label><input type="number" name="bpm" min="40" max="240" value="${Number(s.bpm) || 120}"></div>
                <div class="field"><label>Confidence (1–5)</label><input type="number" name="confidence" min="1" max="5" value="${Number(s.confidence) || 3}"></div>
                <div class="field">
                  <label>Guitar</label>
                  <select name="guitar">
                    ${GUITAR_TYPES.map((g) => `<option value="${g}" ${s.guitar === g ? 'selected' : ''}>${g}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>Amp Preset</label>
                  <select name="ampPreset">
                    ${state.ampPresets.map((a) => `<option value="${escapeHtml(a)}" ${s.ampPreset === a ? 'selected' : ''}>${escapeHtml(a)}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div class="field"><label>Sync / Tone Notes</label><textarea name="syncNotes">${escapeHtml(s.syncNotes)}</textarea></div>
              <div class="field"><label>Lyrics</label><textarea name="lyrics" style="min-height:150px">${escapeHtml(s.lyrics)}</textarea></div>
              <div class="field"><label>Tabs</label><textarea name="tabs">${escapeHtml(s.tabs)}</textarea></div>
              <div class="pedal-grid">
                ${PEDAL_META.map((meta) => `
                  <label class="list-item" style="cursor:pointer">
                    <span>${escapeHtml(meta.name)}</span>
                    <input type="checkbox" name="pedal_${meta.id}" ${pedals[meta.id]?.active ? 'checked' : ''} style="width:auto">
                  </label>
                `).join('')}
              </div>
              <div class="row-gap" style="justify-content:flex-end">
                <button type="button" class="btn btn-ghost" data-modal-close="1">Cancel</button>
                <button type="submit" class="btn">Save Song</button>
              </div>
            </form>
          </div>
        </div>
      `;
      return;
    }

    if (m.type === 'picker') {
      const sl = state.setlists.find((x) => x.id === m.setlistId);
      root.innerHTML = `
        <div class="modal-backdrop" data-modal-close="1">
          <div class="modal-panel" onclick="event.stopPropagation()">
            <div class="modal-header">
              <h2>Add Songs to ${escapeHtml(sl?.name || 'Setlist')}</h2>
              <button type="button" class="btn btn-sm btn-ghost" data-modal-close="1">✕</button>
            </div>
            <div class="modal-body">
              ${state.songs.map((s) => `
                <div class="list-item">
                  <span>${escapeHtml(s.title)} <span class="muted">(${escapeHtml(s.artist)})</span></span>
                  <button type="button" class="btn btn-sm" data-pick-add="${escapeHtml(m.setlistId)}:${escapeHtml(s.id)}">Add</button>
                </div>
              `).join('') || '<p class="muted">No songs available.</p>'}
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (m.type === 'export') {
      const defaultName = state.lastImportMeta?.fileName
        ? sanitizeJsonFilename(state.lastImportMeta.fileName)
        : `fretdeck-backup-${new Date().toISOString().slice(0, 10)}.json`;
      root.innerHTML = `
        <div class="modal-backdrop" data-modal-close="1">
          <div class="modal-panel" onclick="event.stopPropagation()">
            <div class="modal-header"><h2>Export JSON</h2><button type="button" class="btn btn-sm btn-ghost" data-modal-close="1">✕</button></div>
            <form id="form-export" class="modal-body">
              <div class="field"><label>Filename</label><input id="export-filename" value="${escapeHtml(defaultName)}"></div>
              <div class="row-gap">
                <button type="submit" class="btn">Download JSON</button>
                <button type="button" id="btn-copy-json" class="btn btn-secondary">Copy JSON</button>
              </div>
            </form>
          </div>
        </div>
      `;
      return;
    }

    if (m.type === 'import') {
      root.innerHTML = `
        <div class="modal-backdrop" data-modal-close="1">
          <div class="modal-panel" onclick="event.stopPropagation()">
            <div class="modal-header"><h2>Import JSON</h2><button type="button" class="btn btn-sm btn-ghost" data-modal-close="1">✕</button></div>
            <div class="modal-body">
              <div class="field"><label>Choose .json file</label><input type="file" id="import-file" accept=".json,application/json"></div>
              <div class="field"><label>Or paste JSON</label><textarea id="import-text" placeholder='{"songs":[...]}'></textarea></div>
              <div class="row-gap">
                <button type="button" id="btn-import-paste" class="btn">Import Pasted JSON</button>
                <button type="button" id="btn-load-demo" class="btn btn-secondary">Restore Demo Data</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }
  }

  function render() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === state.activeTab);
    });

    const main = document.getElementById('app');
    if (!main) return;

    if (state.activeTab === 'library') main.innerHTML = renderLibrary();
    else if (state.activeTab === 'practice') main.innerHTML = renderPractice();
    else if (state.activeTab === 'stage') main.innerHTML = renderStage();
    else if (state.activeTab === 'setlists') main.innerHTML = renderSetlists();
    else if (state.activeTab === 'rigs') main.innerHTML = renderRigs();

    renderModal();
    syncAutoScroll();
  }

  // --- Event Delegation ---
  document.addEventListener('click', async (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;

    const tabBtn = t.closest('.tab-btn');
    if (tabBtn) {
      state.activeTab = tabBtn.dataset.tab;
      render();
      return;
    }

    if (t.closest('#btn-open-import')) {
      state.modal = { type: 'import' };
      renderModal();
      return;
    }

    if (t.closest('#btn-open-export')) {
      state.modal = { type: 'export' };
      renderModal();
      return;
    }

    if (t.closest('[data-modal-close]')) {
      state.modal = null;
      renderModal();
      return;
    }

    if (t.closest('#btn-new-song')) {
      state.modal = {
        type: 'song-editor',
        song: {
          _isNew: true,
          id: `song-${Date.now()}`,
          title: '',
          artist: '',
          tuning: 'Standard',
          capo: 0,
          bpm: 120,
          confidence: 3,
          guitar: 'Stratocaster',
          ampPreset: state.ampPresets[0] || 'Vox AC30 Chime',
          lyrics: '',
          syncNotes: '',
          tabs: '',
          tabImages: [],
          videos: [],
          pedalSettings: clonePedals(state.pedalDefaults)
        }
      };
      renderModal();
      return;
    }

    const editId = t.closest('[data-edit-song]')?.dataset.editSong;
    if (editId) {
      const found = state.songs.find((s) => s.id === editId);
      if (found) {
        state.modal = { type: 'song-editor', song: { ...found, _isNew: false } };
        renderModal();
      }
      return;
    }

    const delSongId = t.closest('[data-delete-song]')?.dataset.deleteSong;
    if (delSongId) {
      state.songs = state.songs.filter((s) => s.id !== delSongId);
      persistAll();
      render();
      showToast('Song deleted');
      return;
    }

    const pracId = t.closest('[data-practice-song]')?.dataset.practiceSong;
    if (pracId) {
      const i = state.songs.findIndex((s) => s.id === pracId);
      if (i !== -1) {
        state.practiceIdx = i;
        state.activeTab = 'practice';
        render();
      }
      return;
    }

    if (t.closest('#metro-toggle')) {
      if (metronome.playing) metronome.stop();
      else {
        const bpmInput = document.getElementById('metro-bpm');
        metronome.start(bpmInput ? bpmInput.value : 120);
      }
      render();
      return;
    }

    if (t.closest('#stage-prev')) {
      state.stageIdx = Math.max(0, state.stageIdx - 1);
      render();
      return;
    }
    if (t.closest('#stage-next')) {
      state.stageIdx += 1;
      render();
      return;
    }
    if (t.closest('#stage-autoscroll')) {
      state.autoScroll = !state.autoScroll;
      render();
      return;
    }

    const selSl = t.closest('[data-select-setlist]')?.dataset.selectSetlist;
    if (selSl) {
      state.selectedSetlistId = selSl;
      render();
      return;
    }

    const delSl = t.closest('[data-delete-setlist]')?.dataset.deleteSetlist;
    if (delSl) {
      state.setlists = state.setlists.filter((s) => s.id !== delSl);
      if (state.selectedSetlistId === delSl) state.selectedSetlistId = state.setlists[0]?.id || '';
      if (state.stageSetlistId === delSl) state.stageSetlistId = state.setlists[0]?.id || '';
      persistAll();
      render();
      return;
    }

    const pickSl = t.closest('[data-open-picker]')?.dataset.openPicker;
    if (pickSl) {
      state.modal = { type: 'picker', setlistId: pickSl };
      renderModal();
      return;
    }

    const pickAdd = t.closest('[data-pick-add]')?.dataset.pickAdd;
    if (pickAdd) {
      const [slId, songId] = pickAdd.split(':');
      state.setlists = state.setlists.map((s) =>
        s.id === slId
          ? { ...s, items: [...(s.items || []), { id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type: 'song', songId }] }
          : s
      );
      persistAll();
      showToast('Added to setlist');
      return;
    }

    const addBreakSl = t.closest('[data-add-break]')?.dataset.addBreak;
    if (addBreakSl) {
      state.setlists = state.setlists.map((s) =>
        s.id === addBreakSl
          ? { ...s, items: [...(s.items || []), { id: `brk-${Date.now()}`, type: 'break', label: 'Quick Tune / Drink Break' }] }
          : s
      );
      persistAll();
      render();
      return;
    }

    const moveSpec = t.closest('[data-move-item]')?.dataset.moveItem;
    if (moveSpec) {
      const [slId, idxStr, dirStr] = moveSpec.split(':');
      const idx = Number(idxStr);
      const dir = Number(dirStr);
      state.setlists = state.setlists.map((s) => {
        if (s.id !== slId) return s;
        const arr = [...(s.items || [])];
        const target = idx + dir;
        if (target < 0 || target >= arr.length) return s;
        [arr[idx], arr[target]] = [arr[target], arr[idx]];
        return { ...s, items: arr };
      });
      persistAll();
      render();
      return;
    }

    const remSpec = t.closest('[data-remove-item]')?.dataset.removeItem;
    if (remSpec) {
      const [slId, idxStr] = remSpec.split(':');
      const idx = Number(idxStr);
      state.setlists = state.setlists.map((s) =>
        s.id === slId ? { ...s, items: (s.items || []).filter((_, i) => i !== idx) } : s
      );
      persistAll();
      render();
      return;
    }

    const pedalId = t.closest('[data-toggle-pedal-default]')?.dataset.togglePedalDefault;
    if (pedalId) {
      const cur = state.pedalDefaults[pedalId] || DEFAULT_PEDAL_DEFAULTS[pedalId];
      state.pedalDefaults = { ...state.pedalDefaults, [pedalId]: { ...cur, active: !cur.active } };
      persistAll();
      render();
      return;
    }

    if (t.closest('#btn-copy-json')) {
      const payload = JSON.stringify({
        version: 1,
        exportedAt: new Date().toISOString(),
        songs: state.songs,
        setlists: state.setlists,
        ampPresets: state.ampPresets,
        pedalDefaults: state.pedalDefaults,
        guitarImages: state.guitarImages
      }, null, 2);
      const ok = await copyToClipboardSafe(payload);
      showToast(ok ? 'JSON copied to clipboard' : 'Copy failed', ok ? 'info' : 'error');
      return;
    }

    if (t.closest('#btn-import-paste')) {
      const raw = document.getElementById('import-text')?.value || '';
      try {
        applyImportedPayload(raw, 'pasted-json.json');
        state.modal = null;
        renderModal();
      } catch (err) {
        showToast(err.message || 'Invalid JSON', 'error');
      }
      return;
    }

    if (t.closest('#btn-load-demo')) {
      applyImportedPayload(JSON.stringify(DEMO_DATA), 'demo-data.json');
      state.modal = null;
      renderModal();
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.id === 'search-input') state.query = t.value;
    if (t.id === 'stage-font-size') {
      state.stageFontSize = Number(t.value) || 20;
      const box = document.getElementById('stage-lyrics-box');
      if (box) box.style.fontSize = `${state.stageFontSize}px`;
    }
    const knobSpec = t.dataset.pedalKnob;
    if (knobSpec) {
      const [pedalId, knob] = knobSpec.split(':');
      const cur = state.pedalDefaults[pedalId] || DEFAULT_PEDAL_DEFAULTS[pedalId];
      state.pedalDefaults = { ...state.pedalDefaults, [pedalId]: { ...cur, [knob]: Number(t.value) } };
      persistAll();
      if (t.nextElementSibling) t.nextElementSibling.textContent = t.value;
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.id === 'search-input' || t.id === 'conf-filter') {
      if (t.id === 'conf-filter') state.minConf = Number(t.value) || 0;
      render();
    }
    if (t.id === 'practice-select') {
      state.practiceIdx = Number(t.value) || 0;
      render();
    }
    if (t.id === 'stage-setlist') {
      state.stageSetlistId = t.value;
      state.stageIdx = 0;
      render();
    }
    if (t.id === 'import-file' && t.files && t.files[0]) {
      const file = t.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        try {
          applyImportedPayload(String(reader.result || ''), file.name);
          state.modal = null;
          renderModal();
        } catch (err) {
          showToast(err.message || 'Invalid JSON file', 'error');
        }
      };
      reader.readAsText(file);
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    e.preventDefault();

    if (form.id === 'form-new-setlist') {
      const input = document.getElementById('new-setlist-name');
      const name = (input?.value || '').trim();
      if (!name) return;
      const created = { id: `sl-${Date.now()}`, name, items: [] };
      state.setlists = [...state.setlists, created];
      state.selectedSetlistId = created.id;
      state.stageSetlistId = state.stageSetlistId || created.id;
      persistAll();
      render();
      return;
    }

    if (form.id === 'form-add-amp') {
      const input = document.getElementById('new-amp-name');
      const name = (input?.value || '').trim();
      if (!name) return;
      if (!state.ampPresets.includes(name)) state.ampPresets = [...state.ampPresets, name];
      persistAll();
      render();
      return;
    }

    if (form.id === 'form-export') {
      const filename = document.getElementById('export-filename')?.value || '';
      exportPayloadJson(filename);
      state.modal = null;
      renderModal();
      return;
    }

    if (form.id === 'form-song-editor' && state.modal?.type === 'song-editor') {
      const fd = new FormData(form);
      const prev = state.modal.song;
      const nextPedals = clonePedals(prev.pedalSettings);
      PEDAL_META.forEach((meta) => {
        nextPedals[meta.id].active = fd.has(`pedal_${meta.id}`);
      });

      const saved = {
        id: prev.id,
        title: String(fd.get('title') || 'Untitled').trim(),
        artist: String(fd.get('artist') || '').trim(),
        tuning: normalizeTuning(fd.get('tuning')),
        capo: Number(fd.get('capo')) || 0,
        bpm: Number(fd.get('bpm')) || 120,
        confidence: Math.max(1, Math.min(5, Number(fd.get('confidence')) || 3)),
        guitar: GUITAR_TYPES.includes(fd.get('guitar')) ? fd.get('guitar') : 'Stratocaster',
        ampPreset: String(fd.get('ampPreset') || state.ampPresets[0] || 'Vox AC30 Chime'),
        syncNotes: String(fd.get('syncNotes') || ''),
        lyrics: String(fd.get('lyrics') || ''),
        tabs: String(fd.get('tabs') || ''),
        tabImages: Array.isArray(prev.tabImages) ? prev.tabImages : [],
        videos: Array.isArray(prev.videos) ? prev.videos : [],
        pedalSettings: nextPedals
      };

      const exists = state.songs.some((s) => s.id === saved.id);
      state.songs = exists ? state.songs.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...state.songs];
      state.modal = null;
      persistAll();
      render();
      showToast(`Saved "${saved.title}"`);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.modal) {
      e.preventDefault();
      state.modal = null;
      renderModal();
    }
  });

  render();
})();