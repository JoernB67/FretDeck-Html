const { useState, useEffect, useMemo, useRef, useCallback, useId } = React;

const APP_VERSION = '2.2.0';

// --- Storage Keys ---
const KEYS = {
  songs: 'fretdeck_songs',
  setlists: 'fretdeck_setlists',
  ampPresets: 'fretdeck_amp_presets',
  pedalDefaults: 'fretdeck_pedal_defaults',
  guitarImages: 'fretdeck_guitar_images',
  guitars: 'fretdeck_guitars',
  lastImport: 'fretdeck_last_import_meta'
};

const DEFAULT_SOURCE_META = {
  sourceType: 'localStorage',
  fileName: 'fretdeck_songs',
  pathLabel: 'Browser localStorage',
  importedAt: null
};

const DEFAULT_PEDAL_DEFAULTS = {
  ts9: { drive: 55, tone: 50, level: 65, active: false },
  ds1: { tone: 50, dist: 60, level: 60, active: false },
  fuzz: { fuzz: 70, volume: 65, active: false },
  chorus: { rate: 45, depth: 55, mix: 50, active: false },
  delay: { time: 400, feedback: 35, mix: 40, active: false },
  reverb: { decay: 55, tone: 50, mix: 35, active: false },
  comp: { sustain: 55, attack: 45, level: 65, active: false },
  boost: { gain: 60, tone: 55, active: false },
  eq: { low: 50, mid: 55, high: 52, active: false },
  trem: { rate: 50, depth: 55, wave: 40, active: false },
  phaser: { rate: 40, depth: 60, mix: 50, active: false },
  flanger: { rate: 35, depth: 55, regen: 45, active: false },
  octave: { sub: 50, direct: 70, up: 35, active: false },
  gate: { thresh: 45, decay: 50, active: false }
};

const PEDAL_META = [
  { id: 'ts9', name: 'Tube Screamer', color: '#16a34a', knobs: ['drive', 'tone', 'level'] },
  { id: 'ds1', name: 'Distortion DS', color: '#ea580c', knobs: ['tone', 'dist', 'level'] },
  { id: 'fuzz', name: 'Classic Fuzz', color: '#9333ea', knobs: ['fuzz', 'volume'] },
  { id: 'chorus', name: 'Analog Chorus', color: '#2563eb', knobs: ['rate', 'depth', 'mix'] },
  { id: 'delay', name: 'Tape Delay', color: '#0d9488', knobs: ['time', 'feedback', 'mix'] },
  { id: 'reverb', name: 'Spring Reverb', color: '#d97706', knobs: ['decay', 'tone', 'mix'] },
  { id: 'comp', name: 'Compressor', color: '#64748b', knobs: ['sustain', 'attack', 'level'] },
  { id: 'boost', name: 'Clean Boost', color: '#eab308', knobs: ['gain', 'tone'] },
  { id: 'eq', name: 'Graphic EQ', color: '#334155', knobs: ['low', 'mid', 'high'] },
  { id: 'trem', name: 'Tremolo', color: '#dc2626', knobs: ['rate', 'depth', 'wave'] },
  { id: 'phaser', name: 'Vintage Phaser', color: '#f97316', knobs: ['rate', 'depth', 'mix'] },
  { id: 'flanger', name: 'Jet Flanger', color: '#4f46e5', knobs: ['rate', 'depth', 'regen'] },
  { id: 'octave', name: 'Octaver', color: '#0284c7', knobs: ['sub', 'direct', 'up'] },
  { id: 'gate', name: 'Noise Gate', color: '#475569', knobs: ['thresh', 'decay'] }
];

const GUITAR_SHAPES = ['Stratocaster', 'Les Paul', 'Gretsch', 'Telecaster', 'Acoustic'];

const GUITAR_COLOR_OPTIONS = [
  { id: 'sky', label: 'Sky Blue', value: '#38bdf8' },
  { id: 'black', label: 'Black', value: '#18181b' },
  { id: 'green', label: 'Green', value: '#16a34a' },
  { id: 'sunburst', label: 'Sunburst', value: 'sunburst' },
  { id: 'yellow', label: 'Yellow', value: '#eab308' },
  { id: 'red', label: 'Red', value: '#dc2626' },
  { id: 'amber', label: 'Amber', value: '#d97706' },
  { id: 'cream', label: 'Cream', value: '#fef3c7' }
];

const DEFAULT_GUITARS = [
  { name: 'Stratocaster', shape: 'Stratocaster', color: '#38bdf8' },
  { name: 'Les Paul', shape: 'Les Paul', color: '#18181b' },
  { name: 'Gretsch', shape: 'Gretsch', color: '#16a34a' },
  { name: 'Telecaster', shape: 'Telecaster', color: 'sunburst' },
  { name: 'Acoustic', shape: 'Acoustic', color: '#eab308' }
];

const normalizeGuitarName = (g) => {
  const clean = String(g || '').trim();
  if (!clean) return 'Stratocaster';
  if (clean.toLowerCase() === 'hollowbody') return 'Gretsch';
  return clean;
};

const normalizeGuitars = (list) => {
  if (!Array.isArray(list) || !list.length) return DEFAULT_GUITARS;
  const seen = new Set();
  const out = [];
  list.forEach((item) => {
    const raw = typeof item === 'string' ? { name: item } : item;
    if (!raw || !raw.name) return;
    const name = normalizeGuitarName(raw.name);
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    const preset = DEFAULT_GUITARS.find((d) => d.name.toLowerCase() === key);
    const shape = GUITAR_SHAPES.includes(raw.shape) ? raw.shape : preset?.shape || 'Stratocaster';
    const color = typeof raw.color === 'string' && raw.color.trim() ? raw.color.trim() : preset?.color || '#38bdf8';
    out.push({ name, shape, color });
  });
  return out.length ? out : DEFAULT_GUITARS;
};

const resolveGuitarMeta = (guitarName, guitars = DEFAULT_GUITARS) => {
  const normalized = normalizeGuitarName(guitarName);
  const key = normalized.toLowerCase();
  return (
    guitars.find((g) => g.name.toLowerCase() === key) ||
    DEFAULT_GUITARS.find((g) => g.name.toLowerCase() === key) ||
    { name: normalized, shape: 'Stratocaster', color: '#38bdf8' }
  );
};
const TRONICAL_BANKS = ['None', 'Red', 'Green'];
const TRONICAL_SLOTS = ['', 'E', 'A', 'D', 'G', 'B', 'e', '1', '2', '3', '4', '5', '6'];

const TUNING_BANKS = {
  red: {
    name: 'Red Main Tuning Preset bank',
    presets: {
      E: 'standard',
      A: 'DADGAD',
      D: 'whole step',
      G: 'drop D',
      B: 'E flat',
      e: 'double drop D'
    }
  },
  green: {
    name: 'Green Main Tuning Preset Bank',
    presets: {
      E: 'open E',
      A: 'open A',
      D: 'open D',
      G: 'open G',
      B: 'dobro',
      e: 'all 4ths'
    }
  }
};

const TUNING_PRESET_LIST = Object.entries(TUNING_BANKS).flatMap(([bankKey, bankObj]) =>
  Object.entries(bankObj.presets).map(([slotKey, label]) => ({
    bankKey,
    bank: bankKey === 'red' ? 'Red' : 'Green',
    bankName: bankObj.name,
    slotKey,
    label
  }))
);

const findTuningPreset = (tuning) => {
  const needle = String(tuning || '').trim().toLowerCase();
  if (!needle) return null;
  return TUNING_PRESET_LIST.find((p) => p.label.toLowerCase() === needle) || null;
};

const DEMO_DATA = {
  songs: [
    {
      id: 'song-1',
      title: 'This Charming Man',
      artist: 'The Smiths',
      tuning: 'Standard',
      tronicalBank: 'Green',
      tronicalSlot: '2',
      capo: 2,
      bpm: 132,
      confidence: 4,
      guitar: 'Stratocaster',
      ampPreset: 'Vox AC30 Chime',
      lyrics: "Punctured bicycle on a hillside desolate\nWill nature make a man of me yet?\n...\nI would go out tonight, but I haven't got a stitch to wear.",
      comments: "Intro riff x2 (Capo 2)\nWait for snare pickup\n...\nKick in subtle chorus",
      syncNotes: 'Capo 2. Clean bridge+middle, subtle chorus, lock into the arpeggio turnaround.',
      tabs: 'e|--0---0---0---|\nB|--2---3---2---|',
      tabImages: [],
      videos: [
        { id: 'vid-1', label: 'Rehearsal Reference', url: 'https://www.youtube.com/results?search_query=This+Charming+Man+guitar+lesson' }
      ],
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
      tronicalBank: 'Red',
      tronicalSlot: '1',
      capo: 0,
      bpm: 152,
      confidence: 5,
      guitar: 'Gretsch',
      ampPreset: 'Crunch Edge',
      lyrics: 'He seemed impressed by the way you came in\nTell us how you afforded that rock and roll lifestyle.',
      comments: 'Tight octave riff\nKick in overdrive on chorus',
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

const MAX_SONG_PEDALS = 4;

const getPedalRange = (knob) =>
  knob === 'time' ? { min: 50, max: 1000, step: 5, unit: 'ms' } : { min: 0, max: 100, step: 1, unit: '' };

const VALID_PEDAL_IDS = PEDAL_META.map((m) => m.id);

const mergeSongPedalSettings = (pedalSettings, pedalDefaults = DEFAULT_PEDAL_DEFAULTS) => {
  const merged = {};
  PEDAL_META.forEach((meta) => {
    const base = pedalDefaults[meta.id] || DEFAULT_PEDAL_DEFAULTS[meta.id];
    merged[meta.id] = { ...base, ...(pedalSettings?.[meta.id] || {}) };
  });
  return merged;
};

const normalizeSelectedPedals = (song, pedalDefaults = DEFAULT_PEDAL_DEFAULTS) => {
  if (Array.isArray(song?.selectedPedals)) {
    const seen = new Set();
    return song.selectedPedals
      .filter((id) => {
        if (!VALID_PEDAL_IDS.includes(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .slice(0, MAX_SONG_PEDALS);
  }
  const merged = mergeSongPedalSettings(song?.pedalSettings, pedalDefaults);
  return VALID_PEDAL_IDS.filter((id) => Boolean(merged[id]?.active)).slice(0, MAX_SONG_PEDALS);
};

const normalizeTuning = (t) => (t && String(t).trim()) || 'Standard';

const normalizeComments = (c) => (typeof c === 'string' ? c : c === null || c === undefined ? '' : String(c));

const normalizeCommentImages = (imgs) => {
  if (!Array.isArray(imgs)) return [];
  return imgs
    .filter((im) => im && typeof im.dataUrl === 'string' && im.dataUrl.startsWith('data:image/'))
    .map((im, i) => ({
      id: im.id || `cimg-${Date.now()}-${i}`,
      dataUrl: im.dataUrl,
      x: typeof im.x === 'number' ? Math.max(0, Math.min(90, im.x)) : 8,
      y: typeof im.y === 'number' ? Math.max(0, Math.min(90, im.y)) : 12,
      width: typeof im.width === 'number' ? Math.max(80, Math.min(480, im.width)) : 180
    }));
};

const jsonpRequest = (url, timeoutMs = 6000) =>
  new Promise((resolve, reject) => {
    const cbName = `fdJsonp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const script = document.createElement('script');
    let settled = false;
    const cleanup = () => {
      try { delete window[cbName]; } catch { window[cbName] = undefined; }
      script.remove();
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Request timed out'));
    }, timeoutMs);
    window[cbName] = (data) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(data);
    };
    script.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      reject(new Error('Network error'));
    };
    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}output=jsonp&callback=${cbName}`;
    document.head.appendChild(script);
  });

const fetchBpmFromWeb = async (title, artist) => {
  const q = [title, artist].filter(Boolean).join(' ').trim();
  if (!q) return { bpm: null, source: null };
  const searchRes = await jsonpRequest(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=3`);
  const candidates = Array.isArray(searchRes?.data) ? searchRes.data : [];
  for (const track of candidates) {
    if (!track?.id) continue;
    const detail = await jsonpRequest(`https://api.deezer.com/track/${track.id}`);
    const bpm = Number(detail?.bpm);
    if (bpm >= 40 && bpm <= 240) {
      return { bpm: Math.round(bpm), source: `${detail.title || title} (Deezer)` };
    }
  }
  return { bpm: null, source: null };
};

const getLineCount = (text) => String(text || '').split('\n').length;

const normalizeTronicalBank = (bank) => {
  const clean = String(bank || '').trim().toLowerCase();
  if (clean === 'red') return 'Red';
  if (clean === 'green') return 'Green';
  return 'None';
};

const normalizeTronicalSlot = (slot) => {
  if (slot === null || slot === undefined) return '';
  return String(slot).trim().slice(0, 12);
};

const sanitizeUrl = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const normalizeVideos = (videos) => {
  if (!Array.isArray(videos)) return [];
  return videos
    .map((v, i) => {
      if (typeof v === 'string') {
        const url = sanitizeUrl(v);
        return url ? { id: `vid-${i}`, label: `Video ${i + 1}`, url } : null;
      }
      if (!v || typeof v !== 'object') return null;
      const url = sanitizeUrl(v.url || v.link || '');
      const label = String(v.label || v.title || '').trim() || (url ? 'Video Link' : '');
      if (!url && !label) return null;
      return { id: v.id || `vid-${Date.now()}-${i}`, label, url };
    })
    .filter(Boolean);
};

const formatTronicalBadge = (song) => {
  const bank = normalizeTronicalBank(song?.tronicalBank);
  if (bank === 'None') return '';
  const slot = normalizeTronicalSlot(song?.tronicalSlot);
  return slot ? `Tronical ${bank} #${slot}` : `Tronical ${bank}`;
};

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

function GuitarSVG({ type = 'Stratocaster', guitars, shape: shapeProp, color: colorProp, className = 'w-12 h-12' }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `g-fill-${uid}`;
  const glossId = `g-gloss-${uid}`;
  const meta = resolveGuitarMeta(type, guitars);
  const shape = GUITAR_SHAPES.includes(shapeProp) ? shapeProp : meta.shape;
  const color = colorProp || meta.color || '#38bdf8';
  const isDark = color === '#18181b' || color.toLowerCase() === '#000000';
  const fill = color === 'sunburst' ? `url(#${gradId})` : color;
  const stroke = isDark ? '#94a3b8' : shape === 'Gretsch' ? '#bbf7d0' : shape === 'Acoustic' ? '#78350f' : color === 'sunburst' ? '#27120a' : '#0f172a';
  const woodNeck = shape === 'Stratocaster' || shape === 'Telecaster' ? '#e7c592' : '#4a2f1d';
  const fretBoard = shape === 'Telecaster' && color === 'sunburst' ? '#d4a373' : '#2a1d17';
  const headstockFill =
    shape === 'Les Paul' ? (isDark ? '#18181b' : '#27272a') :
    shape === 'Gretsch' ? '#052e16' :
    shape === 'Acoustic' ? '#5c2d12' : '#deb887';

  return (
    <svg viewBox="0 0 80 80" className={className} fill="none" aria-hidden="true">
      <defs>
        {color === 'sunburst' && (
          <radialGradient id={gradId} cx="49%" cy="61%" r="36%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="38%" stopColor="#f59e0b" />
            <stop offset="68%" stopColor="#b45309" />
            <stop offset="90%" stopColor="#451a03" />
            <stop offset="100%" stopColor="#140c08" />
          </radialGradient>
        )}
        <linearGradient id={glossId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.30" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      <g transform="rotate(34 40 40)">
        {/* Headstock */}
        {shape === 'Stratocaster' || shape === 'Telecaster' ? (
          <g>
            <path
              d={shape === 'Telecaster'
                ? 'M37.5 3 C37.5 1.5 41.5 1 43 3 L43.2 12 L37.8 12 Z'
                : 'M36.5 3 C36.5 1.2 42 0.8 43.8 2.8 C44.5 5 43.2 7.5 43 12 L37.8 12 Z'}
              fill={headstockFill}
              stroke="#78350f"
              strokeWidth="0.6"
            />
            {[4, 5.6, 7.2, 8.8, 10.2, 11.4].map((y, i) => (
              <circle key={i} cx="36.2" cy={y} r="0.9" fill="#e2e8f0" />
            ))}
          </g>
        ) : (
          <g>
            <path
              d="M36 2.5 L44 2.5 L43.2 12 L36.8 12 Z"
              fill={headstockFill}
              stroke={isDark || shape === 'Gretsch' ? '#94a3b8' : '#78350f'}
              strokeWidth="0.6"
            />
            {[4.6, 7.2, 9.8].map((y, i) => (
              <React.Fragment key={i}>
                <circle cx="34.9" cy={y} r="0.9" fill="#e2e8f0" />
                <circle cx="45.1" cy={y} r="0.9" fill="#e2e8f0" />
              </React.Fragment>
            ))}
          </g>
        )}

        {/* Neck & fretboard */}
        <rect x="37.7" y="12" width="4.6" height="26" fill={woodNeck} />
        <rect x="38" y="12" width="4" height="26" fill={fretBoard} />
        <line x1="37.8" y1="12.2" x2="42.2" y2="12.2" stroke="#f8fafc" strokeWidth="0.9" />
        {[15, 18, 21, 24, 27, 30, 33, 36].map((y) => (
          <line key={y} x1="38" y1={y} x2="42" y2={y} stroke="#94a3b8" strokeWidth="0.35" opacity="0.7" />
        ))}
        {[19.5, 25.5, 31.5].map((y) => (
          <circle key={y} cx="40" cy={y} r="0.55" fill="#e2e8f0" opacity="0.85" />
        ))}

        {/* Body by shape */}
        {shape === 'Stratocaster' && (
          <g>
            <path
              d="M36.5 36 C33.5 32 30 33 30 37 C30 40 32.5 42 32.5 45 C32.5 48 27 51 27 59 C27 67 32.5 72 40 72 C47.5 72 53 67 53 59 C53 51 47.5 48 47.5 45 C47.5 42 49.5 39 49 36 C48.4 33.4 45 34 43.2 37 Z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.2"
            />
            <path
              d="M36.5 36 C33.5 32 30 33 30 37 C30 40 32.5 42 32.5 45 C32.5 48 27 51 27 59 C27 67 32.5 72 40 72 C47.5 72 53 67 53 59 C53 51 47.5 48 47.5 45 C47.5 42 49.5 39 49 36 C48.4 33.4 45 34 43.2 37 Z"
              fill={`url(#${glossId})`}
            />
            {/* Pickguard */}
            <path
              d="M34 39 C31.5 42 32.5 46 34 49 C35.5 52 34 55 34.5 59 C36 62 42 63 45.5 60 C48.5 57.5 48 53 46.5 48 C45.5 44 46 40 43.5 38.5 L42.5 40 L37.5 40 Z"
              fill="#f8fafc"
              opacity="0.92"
            />
            {/* 3 single-coil pickups */}
            <rect x="35.8" y="42.5" width="8.4" height="2.3" rx="1" fill="#e2e8f0" stroke="#475569" strokeWidth="0.4" />
            <rect x="35.8" y="48" width="8.4" height="2.3" rx="1" fill="#e2e8f0" stroke="#475569" strokeWidth="0.4" />
            <rect x="35.6" y="53.6" width="8.8" height="2.3" rx="1" transform="rotate(-7 40 54.7)" fill="#e2e8f0" stroke="#475569" strokeWidth="0.4" />
            {/* Bridge + knobs */}
            <rect x="35.2" y="59.2" width="9.6" height="4.2" rx="0.8" fill="#cbd5e1" stroke="#334155" strokeWidth="0.5" />
            <circle cx="47.2" cy="58.5" r="1.4" fill="#f8fafc" stroke="#334155" strokeWidth="0.4" />
            <circle cx="46.2" cy="63" r="1.4" fill="#f8fafc" stroke="#334155" strokeWidth="0.4" />
            <circle cx="42.8" cy="66" r="1.4" fill="#f8fafc" stroke="#334155" strokeWidth="0.4" />
            <line x1="49" y1="53.5" x2="47.2" y2="56.2" stroke="#1e293b" strokeWidth="0.9" strokeLinecap="round" />
          </g>
        )}

        {shape === 'Les Paul' && (
          <g>
            <path
              d="M36 37 C31.5 37 29.5 41.5 31 46 C31.8 48.5 30 50.5 28.2 53 C25 57.5 25.5 65.5 31 69.5 C34.5 72 45.5 72 49 69.5 C54.5 65.5 55 57.5 51.8 53 C50 50.5 48.2 48.5 49 45 C50 41 47.2 37.5 44.5 40.2 C43.5 41.2 43 40.5 43 37 Z"
              fill={fill}
              stroke={isDark ? '#e2e8f0' : stroke}
              strokeWidth="1.4"
            />
            <path
              d="M36 37 C31.5 37 29.5 41.5 31 46 C31.8 48.5 30 50.5 28.2 53 C25 57.5 25.5 65.5 31 69.5 C34.5 72 45.5 72 49 69.5 C54.5 65.5 55 57.5 51.8 53 C50 50.5 48.2 48.5 49 45 C50 41 47.2 37.5 44.5 40.2 C43.5 41.2 43 40.5 43 37 Z"
              fill={`url(#${glossId})`}
            />
            {/* Cream pickguard */}
            <path d="M44.5 44 C49 44.5 50 50.5 49.5 55 L44.5 53 Z" fill="#fef3c7" stroke="#92400e" strokeWidth="0.4" opacity="0.92" />
            {/* Toggle switch */}
            <circle cx="33.5" cy="42.5" r="1.8" fill="#fef3c7" stroke="#334155" strokeWidth="0.4" />
            <circle cx="33.5" cy="42.5" r="0.8" fill="#d97706" />
            {/* Dual humbuckers */}
            <rect x="35.3" y="42.5" width="9.4" height="4.4" rx="0.6" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.5" />
            <rect x="35.3" y="51.2" width="9.4" height="4.4" rx="0.6" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.5" />
            {/* Tune-o-matic bridge + stopbar */}
            <rect x="34.8" y="58" width="10.4" height="1.9" rx="0.5" fill="#e2e8f0" />
            <rect x="34.5" y="62.2" width="11" height="2.4" rx="0.9" fill="#cbd5e1" />
            {/* 4 speed knobs */}
            <circle cx="46.5" cy="59.5" r="1.5" fill="#d97706" stroke="#fef3c7" strokeWidth="0.4" />
            <circle cx="49.5" cy="62" r="1.5" fill="#d97706" stroke="#fef3c7" strokeWidth="0.4" />
            <circle cx="45" cy="64" r="1.5" fill="#d97706" stroke="#fef3c7" strokeWidth="0.4" />
            <circle cx="48" cy="66.5" r="1.5" fill="#d97706" stroke="#fef3c7" strokeWidth="0.4" />
          </g>
        )}

        {shape === 'Gretsch' && (
          <g>
            <path
              d="M36.5 36.5 C31.5 35.5 27.5 40 28.5 46 C29.2 49.5 28 51.5 26 54.5 C23 59.5 24 67.5 30 71 C34 73.2 46 73.2 50 71 C56 67.5 57 59.5 54 54.5 C52 51.5 50.8 49.5 51.5 46 C52.5 40 48.5 35.5 43.5 36.5 Z"
              fill={fill}
              stroke="#e2e8f0"
              strokeWidth="1.3"
            />
            <path
              d="M36.5 36.5 C31.5 35.5 27.5 40 28.5 46 C29.2 49.5 28 51.5 26 54.5 C23 59.5 24 67.5 30 71 C34 73.2 46 73.2 50 71 C56 67.5 57 59.5 54 54.5 C52 51.5 50.8 49.5 51.5 46 C52.5 40 48.5 35.5 43.5 36.5 Z"
              fill={`url(#${glossId})`}
            />
            {/* F-holes */}
            <path d="M31.5 50 C30 53 31.8 55 30.8 58.5 C30.4 59.8 29.5 60 29.2 59.5" stroke="#052e16" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M48.5 50 C50 53 48.2 55 49.2 58.5 C49.6 59.8 50.5 60 50.8 59.5" stroke="#052e16" strokeWidth="1.4" strokeLinecap="round" />
            {/* Pickguard */}
            <path d="M44 43 L49.5 44 C50.5 48 50 51.5 48.5 53.5 L44 50.5 Z" fill="#f8fafc" opacity="0.88" stroke="#94a3b8" strokeWidth="0.4" />
            {/* Filter'Tron pickups */}
            <rect x="35.5" y="42.5" width="9" height="3.8" rx="0.7" fill="#e2e8f0" stroke="#475569" strokeWidth="0.45" />
            <rect x="35.5" y="51" width="9" height="3.8" rx="0.7" fill="#e2e8f0" stroke="#475569" strokeWidth="0.45" />
            {/* Bridge + Bigsby vibrato */}
            <rect x="35" y="57.6" width="10" height="2" rx="0.5" fill="#e2e8f0" />
            <rect x="36" y="62" width="8" height="7" rx="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.5" />
            <path d="M41 64.5 Q45.5 63.5 45.8 58" stroke="#f8fafc" strokeWidth="1.1" strokeLinecap="round" />
            <circle cx="32.5" cy="43.5" r="1.3" fill="#e2e8f0" />
          </g>
        )}

        {shape === 'Telecaster' && (
          <g>
            <path
              d="M36.5 36.5 C32 35.5 29.5 39.5 30.8 44.5 C31.5 47.5 29.8 50 28 53 C25.5 57.5 26 65.5 31 69.5 C34.5 72 45.5 72 49 69.5 C54 65.5 54.5 57.5 52 53 C50 50 48.5 47.5 49 44 C49.6 40 46.8 36.8 44.2 39.8 C43.4 40.7 43 39.5 43 36.5 Z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.3"
            />
            <path
              d="M36.5 36.5 C32 35.5 29.5 39.5 30.8 44.5 C31.5 47.5 29.8 50 28 53 C25.5 57.5 26 65.5 31 69.5 C34.5 72 45.5 72 49 69.5 C54 65.5 54.5 57.5 52 53 C50 50 48.5 47.5 49 44 C49.6 40 46.8 36.8 44.2 39.8 C43.4 40.7 43 39.5 43 36.5 Z"
              fill={`url(#${glossId})`}
            />
            {/* Black Tele pickguard */}
            <path d="M35.5 39.5 C32.5 41.5 32.8 47 34.5 50.5 L42.8 50.5 L43.5 40.5 Z" fill="#18181b" stroke="#475569" strokeWidth="0.45" />
            {/* Neck lipstick pickup */}
            <rect x="36.2" y="42.4" width="7.6" height="2.4" rx="1" fill="#e2e8f0" stroke="#334155" strokeWidth="0.4" />
            {/* Chrome ashtray bridge + slanted pickup */}
            <rect x="34.5" y="53.8" width="11" height="9" rx="1" fill="#cbd5e1" stroke="#334155" strokeWidth="0.5" />
            <rect x="35.6" y="55.3" width="8.8" height="2.4" rx="0.8" transform="rotate(-6 40 56.5)" fill="#18181b" />
            {/* Chrome control plate */}
            <rect x="46.2" y="52.5" width="3.2" height="12.5" rx="1.2" fill="#e2e8f0" stroke="#475569" strokeWidth="0.4" />
            <circle cx="47.8" cy="59.8" r="1.2" fill="#94a3b8" />
            <circle cx="47.8" cy="63" r="1.2" fill="#94a3b8" />
            <circle cx="47.8" cy="54.8" r="0.8" fill="#0f172a" />
          </g>
        )}

        {shape === 'Acoustic' && (
          <g>
            <path
              d="M36 36 C30 36 27 41.5 29 47.5 C29.8 50 28.5 52 26.5 55 C23 60.2 24 68 30 71.2 C34 73.2 46 73.2 50 71.2 C56 68 57 60.2 53.5 55 C51.5 52 50.2 50 51 47.5 C53 41.5 50 36 44 36 Z"
              fill={fill}
              stroke="#78350f"
              strokeWidth="1.4"
            />
            <path
              d="M36 36 C30 36 27 41.5 29 47.5 C29.8 50 28.5 52 26.5 55 C23 60.2 24 68 30 71.2 C34 73.2 46 73.2 50 71.2 C56 68 57 60.2 53.5 55 C51.5 52 50.2 50 51 47.5 C53 41.5 50 36 44 36 Z"
              fill={`url(#${glossId})`}
            />
            {/* Rosette & soundhole */}
            <circle cx="40" cy="48.5" r="6.2" fill="none" stroke="#92400e" strokeWidth="1" strokeDasharray="1.5 0.8" />
            <circle cx="40" cy="48.5" r="4.9" fill="#2c1506" stroke="#fef08a" strokeWidth="0.6" />
            {/* Tortoiseshell pickguard */}
            <path d="M44.5 47.5 C48 48 50.5 52 49.5 55.5 C47.5 56 44.8 53.8 44 51 Z" fill="#7c2d12" opacity="0.9" />
            {/* Rosewood bridge + saddle + pins */}
            <path d="M33 60.5 L47 60.5 L46 64.2 L34 64.2 Z" fill="#3f1d0b" />
            <line x1="35" y1="61.5" x2="45" y2="61.5" stroke="#fef9c3" strokeWidth="0.8" />
          </g>
        )}

        {/* Strings running from nut to bridge */}
        {[38.5, 39.1, 39.7, 40.3, 40.9, 41.5].map((x, idx) => (
          <line
            key={idx}
            x1={x}
            y1="12"
            x2={x}
            y2={shape === 'Acoustic' ? '61.5' : shape === 'Telecaster' ? '59' : '60.5'}
            stroke="#f8fafc"
            strokeWidth={idx < 2 ? '0.28' : '0.2'}
            opacity="0.55"
          />
        ))}
      </g>
    </svg>
  );
}

function PedalSVG({ meta, active, settings, className = 'w-12 h-16 shrink-0' }) {
  const cfg = settings || {};
  const knobPositions = meta.knobs.length === 2 ? [25, 47] : [20, 36, 52];

  return (
    <svg viewBox="0 0 72 96" className={className} aria-hidden="true">
      {/* Side audio jacks */}
      <rect x="0" y="28" width="4" height="10" rx="1" fill="#94a3b8" />
      <rect x="68" y="28" width="4" height="10" rx="1" fill="#94a3b8" />
      {/* Top power jack */}
      <rect x="30" y="0" width="12" height="4" rx="1" fill="#334155" />
      {/* Enclosure body */}
      <rect
        x="4" y="4" width="64" height="88" rx="9"
        fill={meta.color}
        stroke={active ? '#f8fafc' : '#1e293b'}
        strokeWidth={active ? '2.6' : '2'}
      />
      <rect x="7" y="7" width="58" height="32" rx="6" fill="#000000" fillOpacity="0.16" />
      {/* Knobs with live pointer rotation */}
      {meta.knobs.map((knob, idx) => {
        const cx = knobPositions[idx] ?? 36;
        const range = getPedalRange(knob);
        const val = typeof cfg[knob] === 'number' ? cfg[knob] : (range.min + range.max) / 2;
        const norm = Math.max(0, Math.min(1, (val - range.min) / (range.max - range.min || 1)));
        const angle = -135 + norm * 270;
        return (
          <g key={knob} transform={`rotate(${angle} ${cx} 23)`}>
            <circle cx={cx} cy="23" r="6.8" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.2" />
            <line x1={cx} y1="23" x2={cx} y2="17" stroke="#f8fafc" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      })}
      {/* LED bezel */}
      <circle cx="36" cy="46" r="5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
      <circle cx="36" cy="46" r="3.2" fill={active ? '#4ade80' : '#475569'} />
      {/* Footswitch plate */}
      <rect x="16" y="56" width="40" height="30" rx="5" fill="#0f172a" fillOpacity="0.28" stroke="#e2e8f0" strokeWidth="1" />
      <circle cx="36" cy="71" r="6.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.4" />
      <circle cx="36" cy="71" r="3.5" fill="#f8fafc" />
    </svg>
  );
}

const modalStack = [];
function Modal({ title, onClose, children, maxWidth = 'max-w-2xl' }) {
  const idRef = useRef(Symbol('modal'));

  useEffect(() => {
    const entry = idRef.current;
    modalStack.push(entry);
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && modalStack[modalStack.length - 1] === entry) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const idx = modalStack.indexOf(entry);
      if (idx !== -1) modalStack.splice(idx, 1);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-2xl border border-slate-700 bg-panel shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-5 space-y-4">{children}</div>
      </div>
    </div>
  );
}

function MetronomeWidget({ bpm, onChangeBpm }) {
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef(null);
  const timerRef = useRef(null);

  const stop = useCallback(() => {
    setPlaying(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!playing) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const intervalMs = Math.max(200, Math.round(60000 / Math.max(40, Math.min(240, bpm || 120))));

    const tick = () => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    };

    tick();
    timerRef.current = setInterval(tick, intervalMs);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing, bpm]);

  useEffect(() => () => {
    stop();
    if (ctxRef.current && ctxRef.current.close) {
      ctxRef.current.close().catch(() => {});
    }
  }, [stop]);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-card px-3 py-2">
      <span className="text-xs font-medium text-slate-400">BPM</span>
      <input
        type="number"
        min="40"
        max="240"
        value={bpm}
        onChange={(e) => onChangeBpm(Number(e.target.value) || 120)}
        className="w-16 rounded-lg border border-slate-700 bg-surface px-2 py-1 text-sm text-white"
      />
      <button
        type="button"
        onClick={() => (playing ? stop() : setPlaying(true))}
        className={`rounded-lg px-3 py-1 text-xs font-semibold ${
          playing ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white hover:bg-emerald-500'
        }`}
      >
        {playing ? 'Stop' : 'Click'}
      </button>
    </div>
  );
}

function TuningSelect({ value, onSelectTuning, className = '', ariaLabel = 'Tuning' }) {
  const current = normalizeTuning(value);
  const matched = findTuningPreset(current);
  const selectValue = matched ? matched.label : current;

  return (
    <select
      aria-label={ariaLabel}
      value={selectValue}
      onChange={(e) => {
        const nextVal = e.target.value;
        const preset = findTuningPreset(nextVal);
        onSelectTuning(nextVal, preset);
      }}
      className={className}
    >
      {!matched && (
        <optgroup label="Custom">
          <option value={current}>{current}</option>
        </optgroup>
      )}
      {Object.entries(TUNING_BANKS).map(([bankKey, bankObj]) => (
        <optgroup key={bankKey} label={bankObj.name}>
          {Object.entries(bankObj.presets).map(([slotKey, label]) => (
            <option key={`${bankKey}-${slotKey}`} value={label}>
              {label} ({slotKey})
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function VideoLinksSection({ videos = [], onChange }) {
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');

  const addVideo = () => {
    const cleanUrl = sanitizeUrl(url);
    if (!cleanUrl) return;
    const cleanLabel = label.trim() || `Video ${videos.length + 1}`;
    onChange([...videos, { id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label: cleanLabel, url: cleanUrl }]);
    setLabel('');
    setUrl('');
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-800 bg-surface/60 p-3">
      <label className="text-xs font-semibold text-slate-300">Video Links (Lesson / Rehearsal / Live)</label>
      <div className="grid gap-2 sm:grid-cols-5">
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label (e.g. Solo cam)"
          className="sm:col-span-2 rounded-lg border border-slate-700 bg-surface px-2.5 py-1.5 text-xs text-white"
        />
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://youtube.com/..."
          className="sm:col-span-2 rounded-lg border border-slate-700 bg-surface px-2.5 py-1.5 text-xs text-white"
        />
        <button
          type="button"
          onClick={addVideo}
          className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
        >
          + Add
        </button>
      </div>

      {videos.length > 0 && (
        <ul className="space-y-1.5 pt-1">
          {videos.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-3 rounded-lg bg-card px-3 py-1.5 text-xs">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                <span className="font-semibold text-white shrink-0">{v.label}</span>
                {v.url && (
                  <a
                    href={v.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block min-w-0 flex-1 truncate text-sky-300 underline"
                    title={v.url}
                  >
                    {v.url}
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => onChange(videos.filter((item) => item.id !== v.id))}
                className="text-rose-400 hover:text-rose-300 shrink-0"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StageTempoButton({ bpm }) {
  const [playing, setPlaying] = useState(false);
  const [flash, setFlash] = useState(false);
  const ctxRef = useRef(null);
  const timerRef = useRef(null);
  const flashTimerRef = useRef(null);
  const beatRef = useRef(0);

  const stop = useCallback(() => {
    setPlaying(false);
    setFlash(false);
    beatRef.current = 0;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (flashTimerRef.current) {
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!playing) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx && !ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    const safeBpm = Math.max(40, Math.min(240, Number(bpm) || 120));
    const intervalMs = Math.max(200, Math.round(60000 / safeBpm));

    const triggerBeat = () => {
      const isDownbeat = beatRef.current % 4 === 0;
      beatRef.current += 1;
      setFlash(true);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setFlash(false), 95);

      const ctx = ctxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = isDownbeat ? 1100 : 880;
      gain.gain.value = isDownbeat ? 0.12 : 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.045);
    };

    triggerBeat();
    timerRef.current = setInterval(triggerBeat, intervalMs);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [playing, bpm]);

  useEffect(() => () => {
    stop();
    if (ctxRef.current && ctxRef.current.close) {
      ctxRef.current.close().catch(() => {});
    }
  }, [stop]);

  return (
    <button
      type="button"
      aria-label={playing ? `Stop tempo click (${bpm} BPM)` : `Start tempo click (${bpm} BPM)`}
      aria-pressed={playing}
      onClick={() => (playing ? stop() : setPlaying(true))}
      title="Tap to toggle flashing + audio tempo click"
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition duration-75 shrink-0 ${
        playing
          ? flash
            ? 'border-amber-200 bg-amber-300 text-slate-950 shadow-[0_0_16px_rgba(252,211,77,0.85)]'
            : 'border-amber-500/70 bg-amber-500/20 text-amber-200'
          : 'border-slate-700 bg-card text-slate-200 hover:bg-slate-700'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full transition-colors duration-75 ${
          playing ? (flash ? 'bg-slate-950' : 'bg-amber-400') : 'bg-slate-500'
        }`}
      />
      <span className="font-mono">{bpm || 120}</span>
      <span>BPM</span>
    </button>
  );
}

function LyricsCommentsSplit({
  lyrics = '',
  comments = '',
  onChangeComments,
  commentImages = [],
  onChangeCommentImages,
  onZoomImage,
  fontSize = 16,
  lineHeight = 1.5,
  surfaceClass = 'border-slate-800 bg-surface text-slate-100',
  minLines = 6,
  commentsPlaceholder = 'Line-synced cues, chord reminders, transitions... (Cmd/Ctrl+V to paste image)'
}) {
  const commentsRef = useRef(null);
  const lyricsRef = useRef(null);
  const containerRef = useRef(null);
  const dragRef = useRef(null);
  const lineCount = Math.max(minLines, getLineCount(lyrics), getLineCount(comments));

  const syncHeights = useCallback(() => {
    const lEl = lyricsRef.current;
    const cEl = commentsRef.current;
    if (!cEl || !lEl) return;
    // Reset both heights to 'auto' so shrinking text also shrinks both boxes cleanly
    const minPx = Math.ceil(lineCount * fontSize * lineHeight + 34);
    lEl.style.height = 'auto';
    cEl.style.height = 'auto';
    lEl.style.minHeight = `${minPx}px`;
    cEl.style.minHeight = `${minPx}px`;
    const nextHeight = Math.max(minPx, lEl.scrollHeight, cEl.scrollHeight);
    lEl.style.height = `${nextHeight}px`;
    cEl.style.height = `${nextHeight}px`;
  }, [lineCount, fontSize, lineHeight]);

  useEffect(() => {
    syncHeights();
  }, [lyrics, comments, syncHeights]);

  // Re-measure on viewport resize (e.g. iPad rotation) so soft-wrapped lines stay aligned
  useEffect(() => {
    window.addEventListener('resize', syncHeights);
    return () => window.removeEventListener('resize', syncHeights);
  }, [syncHeights]);

  const appendImageFile = useCallback(
    (file) => {
      if (!file || !onChangeCommentImages) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string' || !reader.result.startsWith('data:image/')) return;
        const offset = (commentImages.length % 5) * 6;
        onChangeCommentImages((prev) => [
          ...(prev || []),
          {
            id: `cimg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            dataUrl: reader.result,
            x: Math.min(70, 8 + offset),
            y: Math.min(70, 12 + offset),
            width: 180
          }
        ]);
      };
      reader.readAsDataURL(file);
    },
    [commentImages.length, onChangeCommentImages]
  );

  const handlePaste = (e) => {
    if (!onChangeCommentImages || !e.clipboardData) return;
    const items = Array.from(e.clipboardData.items || []);
    const imgItem = items.find((item) => item.type && item.type.startsWith('image/'));
    if (!imgItem) return;
    const file = imgItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    appendImageFile(file);
  };

  const handlePointerDownImg = (e, img) => {
    if (e.target.closest('button')) return;
    const box = containerRef.current;
    if (!box || !onChangeCommentImages) return;
    const rect = box.getBoundingClientRect();
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      id: img.id,
      startX: e.clientX,
      startY: e.clientY,
      origXPct: img.x,
      origYPct: img.y,
      boxW: rect.width || 1,
      boxH: rect.height || 1
    };
  };

  const handlePointerMoveImg = (e) => {
    const drag = dragRef.current;
    if (!drag || !onChangeCommentImages) return;
    const dxPct = ((e.clientX - drag.startX) / drag.boxW) * 100;
    const dyPct = ((e.clientY - drag.startY) / drag.boxH) * 100;
    const nextX = Math.max(0, Math.min(88, drag.origXPct + dxPct));
    const nextY = Math.max(0, Math.min(88, drag.origYPct + dyPct));
    onChangeCommentImages((prev) =>
      (prev || []).map((im) => (im.id === drag.id ? { ...im, x: nextX, y: nextY } : im))
    );
  };

  const handlePointerUpImg = (e) => {
    if (dragRef.current) {
      try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch {}
      dragRef.current = null;
    }
  };

  const sharedBoxStyle = {
    fontSize: `${fontSize}px`,
    lineHeight,
    minHeight: `${Math.ceil(lineCount * fontSize * lineHeight + 34)}px`
  };

  return (
    <div className="grid gap-4 md:grid-cols-2 items-stretch">
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          <span>Lyrics</span>
          <span className="font-mono normal-case text-slate-500">{getLineCount(lyrics)} lines</span>
        </div>
        <pre
          ref={lyricsRef}
          style={sharedBoxStyle}
          className={`w-full whitespace-pre-wrap break-words rounded-xl border p-4 font-sans ${surfaceClass}`}
        >
          {lyrics || 'No lyrics added yet.'}
        </pre>
      </div>
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          <span>Comments</span>
          <div className="flex items-center gap-2">
            {onChangeCommentImages && (
              <label
                className="cursor-pointer rounded border border-slate-700 bg-card px-1.5 py-0.5 font-sans text-[10px] font-medium normal-case text-slate-300 hover:border-sky-500/60 hover:text-white"
                title="Attach or paste (Cmd/Ctrl+V) an image into comments"
              >
                + Img
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) appendImageFile(f);
                  }}
                />
              </label>
            )}
            <span className="font-mono normal-case text-slate-500">{getLineCount(comments)} lines</span>
          </div>
        </div>
        <div ref={containerRef} className="relative">
          <textarea
            ref={commentsRef}
            aria-label="Song comments"
            rows={lineCount}
            value={comments}
            onChange={(e) => onChangeComments(e.target.value)}
            onPaste={handlePaste}
            placeholder={commentsPlaceholder}
            style={sharedBoxStyle}
            className={`w-full resize-none overflow-hidden rounded-xl border p-4 font-sans placeholder:text-slate-600 focus:border-sky-500/70 focus:outline-none ${surfaceClass}`}
          />
          {commentImages.map((img) => (
            <div
              key={img.id}
              data-comment-image={img.id}
              onPointerDown={(e) => handlePointerDownImg(e, img)}
              onPointerMove={handlePointerMoveImg}
              onPointerUp={handlePointerUpImg}
              onPointerCancel={handlePointerUpImg}
              style={{ left: `${img.x}%`, top: `${img.y}%`, width: `${img.width}px` }}
              className="group absolute z-10 max-w-[92%] cursor-grab select-none touch-none rounded-lg border border-sky-400/50 bg-slate-950/90 p-1 shadow-xl active:cursor-grabbing"
            >
              <div className="mb-1 flex items-center justify-end gap-1">
                <button
                  type="button"
                  aria-label="Shrink comment image"
                  onClick={() =>
                    onChangeCommentImages((prev) =>
                      (prev || []).map((im) =>
                        im.id === img.id ? { ...im, width: Math.max(80, im.width - 30) } : im
                      )
                    )
                  }
                  className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-slate-700"
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label="Enlarge comment image"
                  onClick={() =>
                    onChangeCommentImages((prev) =>
                      (prev || []).map((im) =>
                        im.id === img.id ? { ...im, width: Math.min(480, im.width + 30) } : im
                      )
                    )
                  }
                  className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-slate-700"
                >
                  +
                </button>
                {onZoomImage && (
                  <button
                    type="button"
                    aria-label="Zoom comment image"
                    onClick={() => onZoomImage(img.dataUrl)}
                    className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-slate-700"
                  >
                    ⤢
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Remove comment image"
                  onClick={() =>
                    onChangeCommentImages((prev) => (prev || []).filter((im) => im.id !== img.id))
                  }
                  className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] text-white hover:bg-rose-500"
                >
                  ✕
                </button>
              </div>
              <img
                src={img.dataUrl}
                alt="Comment attachment"
                draggable={false}
                className="w-full rounded pointer-events-none"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SongHeaderMeta({ song, guitars, pedalDefaults, onOpenPedal, showBpm = false }) {
  const bank = normalizeTronicalBank(song.tronicalBank);
  const tronicalLabel = formatTronicalBadge(song);
  const selectedIds = normalizeSelectedPedals(song, pedalDefaults);
  const pedalSettings = mergeSongPedalSettings(song.pedalSettings, pedalDefaults);

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1.5">
      <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200">
        {normalizeGuitarName(song.guitar)}
      </span>
      <span className="inline-flex items-center gap-1 rounded-lg border border-violet-500/35 bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-200">
        {song.ampPreset}
      </span>
      <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-200">
        {song.tuning}
      </span>
      <span
        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
          song.capo > 0
            ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
            : 'border-slate-700/70 bg-card text-slate-400'
        }`}
      >
        {song.capo > 0 ? `Capo ${song.capo}` : 'No Capo'}
      </span>
      {tronicalLabel && (
        <span
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
            bank === 'Red'
              ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
              : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${bank === 'Red' ? 'bg-rose-400' : 'bg-emerald-400'}`} />
          {tronicalLabel}
        </span>
      )}
      {showBpm && (
        <span className="inline-flex items-center rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs font-medium text-slate-200">
          {song.bpm} BPM
        </span>
      )}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-surface/80 px-2 py-1">
          {selectedIds.map((pid) => {
            const meta = PEDAL_META.find((m) => m.id === pid);
            if (!meta) return null;
            const cfg = pedalSettings[pid];
            return (
              <button
                key={pid}
                type="button"
                onClick={() => onOpenPedal(song, pid)}
                title={`${meta.name} — tap to adjust`}
                className="rounded-md p-0.5 transition hover:scale-105 hover:bg-slate-800"
              >
                <PedalSVG meta={meta} active={Boolean(cfg?.active)} settings={cfg} className="w-6 h-8 shrink-0" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PedalSettingsModal({ song, pedalId, pedalDefaults, onClose, onSave, onRemove }) {
  const meta = PEDAL_META.find((m) => m.id === pedalId);
  const defaults = pedalDefaults[pedalId] || DEFAULT_PEDAL_DEFAULTS[pedalId] || {};
  const initial = { ...defaults, ...(song?.pedalSettings?.[pedalId] || {}) };
  const [cfg, setCfg] = useState(initial);

  if (!meta) return null;

  return (
    <Modal title={`${meta.name} — ${song.title || 'Song'}`} onClose={onClose} maxWidth="max-w-md">
      <div className="flex items-center gap-4 rounded-xl border border-slate-800 bg-surface/60 p-4">
        <PedalSVG meta={meta} active={Boolean(cfg.active)} settings={cfg} className="w-20 h-28 shrink-0" />
        <div className="space-y-2.5 flex-1">
          <div>
            <div className="text-base font-bold text-white">{meta.name}</div>
            <div className="text-xs text-slate-400">Stored specifically for this song</div>
          </div>
          <button
            type="button"
            onClick={() => setCfg((prev) => ({ ...prev, active: !prev.active }))}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              cfg.active
                ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-card text-slate-300'
            }`}
          >
            {cfg.active ? '● Active (ON)' : '○ Bypassed (OFF)'}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {meta.knobs.map((knob) => {
          const range = getPedalRange(knob);
          const val = typeof cfg[knob] === 'number' ? cfg[knob] : range.min;
          return (
            <div key={knob} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wide text-slate-300">{knob}</span>
                <span className="font-mono text-sky-300">
                  {val}{range.unit ? ` ${range.unit}` : ''}
                </span>
              </div>
              <input
                type="range"
                aria-label={`${meta.name} ${knob}`}
                min={range.min}
                max={range.max}
                step={range.step}
                value={val}
                onChange={(e) => setCfg((prev) => ({ ...prev, [knob]: Number(e.target.value) }))}
                className="w-full accent-sky-500"
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCfg({ ...defaults, active: cfg.active })}
            className="rounded-lg border border-slate-700 bg-card px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
          >
            Reset Default
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
          >
            Remove
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(cfg)}
            className="rounded-lg bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
          >
            Save Pedal
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ScrollSpeedControl({ speed, onChange }) {
  return (
    <div className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-card px-1 py-0.5 text-xs shrink-0">
      <button
        type="button"
        aria-label="Decrease scroll speed"
        disabled={speed <= 1}
        onClick={() => onChange(Math.max(1, speed - 1))}
        className="rounded px-1.5 py-0.5 font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-35"
      >
        −
      </button>
      <span
        className="min-w-[1.6rem] text-center font-mono text-[11px] text-slate-300"
        title="Scroll speed (1–10)"
      >
        {speed}x
      </span>
      <button
        type="button"
        aria-label="Increase scroll speed"
        disabled={speed >= 10}
        onClick={() => onChange(Math.min(10, speed + 1))}
        className="rounded px-1.5 py-0.5 font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-35"
      >
        +
      </button>
    </div>
  );
}

function LibraryPedalAdder({ song, pedalDefaults, onAdd }) {
  const selected = normalizeSelectedPedals(song, pedalDefaults);
  const available = PEDAL_META.filter((m) => !selected.includes(m.id));
  const [pick, setPick] = useState(available[0]?.id || '');

  useEffect(() => {
    if (!available.some((m) => m.id === pick)) {
      setPick(available[0]?.id || '');
    }
  }, [selected.join(','), pick]);

  if (selected.length >= MAX_SONG_PEDALS || !available.length) {
    return (
      <span className="rounded border border-slate-700/60 bg-surface/60 px-2 py-0.5 font-mono text-[10px] text-slate-400">
        {selected.length}/{MAX_SONG_PEDALS}
      </span>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <select
        aria-label={`Add pedal to ${song.title}`}
        value={pick}
        onChange={(e) => setPick(e.target.value)}
        className="max-w-[125px] rounded border border-slate-700 bg-card px-1.5 py-0.5 text-[11px] text-slate-200 focus:border-sky-500/70 focus:outline-none"
      >
        {available.map((m) => (
          <option key={m.id} value={m.id}>{m.name}</option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => { if (pick) onAdd(pick); }}
        className="rounded border border-sky-500/40 bg-sky-600/20 px-2 py-0.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-600/35 shrink-0"
      >
        Add
      </button>
    </div>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState('library');
  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg, type = 'info') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const onStorageError = useCallback(() => {
    showToast('Storage quota reached — export JSON to back up.', 'error');
  }, [showToast]);

  const [songs, setSongs] = useState(() => {
    const res = safeGetStorage(KEYS.songs, DEMO_DATA.songs);
    const list = Array.isArray(res.value) ? res.value : DEMO_DATA.songs;
    return list.map((s) => ({
      ...s,
      guitar: normalizeGuitarName(s.guitar),
      tuning: normalizeTuning(s.tuning),
      tronicalBank: normalizeTronicalBank(s.tronicalBank),
      tronicalSlot: normalizeTronicalSlot(s.tronicalSlot),
      comments: normalizeComments(s.comments),
      commentImages: normalizeCommentImages(s.commentImages),
      videos: normalizeVideos(s.videos),
      selectedPedals: normalizeSelectedPedals(s, DEFAULT_PEDAL_DEFAULTS),
      pedalSettings: mergeSongPedalSettings(s.pedalSettings, DEFAULT_PEDAL_DEFAULTS)
    }));
  });
  const [setlists, setSetlists] = useState(() => {
    const res = safeGetStorage(KEYS.setlists, DEMO_DATA.setlists);
    return Array.isArray(res.value) ? res.value : DEMO_DATA.setlists;
  });
  const [ampPresets, setAmpPresets] = useState(() => {
    const res = safeGetStorage(KEYS.ampPresets, DEMO_DATA.ampPresets);
    return Array.isArray(res.value) ? res.value : DEMO_DATA.ampPresets;
  });
  const [pedalDefaults, setPedalDefaults] = useState(() => {
    const res = safeGetStorage(KEYS.pedalDefaults, DEFAULT_PEDAL_DEFAULTS);
    return { ...DEFAULT_PEDAL_DEFAULTS, ...(res.value || {}) };
  });
  const [guitarImages, setGuitarImages] = useState(() => {
    const res = safeGetStorage(KEYS.guitarImages, {});
    return res.value || {};
  });
  const [guitars, setGuitars] = useState(() => {
    const res = safeGetStorage(KEYS.guitars, DEFAULT_GUITARS);
    return normalizeGuitars(res.value);
  });
  const [dataSourceMeta, setDataSourceMeta] = useState(() => {
    const res = safeGetStorage(KEYS.lastImport, null);
    return res.value && typeof res.value === 'object'
      ? { ...DEFAULT_SOURCE_META, ...res.value }
      : DEFAULT_SOURCE_META;
  });

  useEffect(() => { safeSetStorage(KEYS.songs, songs, onStorageError); }, [songs, onStorageError]);
  useEffect(() => { safeSetStorage(KEYS.setlists, setlists, onStorageError); }, [setlists, onStorageError]);
  useEffect(() => { safeSetStorage(KEYS.ampPresets, ampPresets, onStorageError); }, [ampPresets, onStorageError]);
  useEffect(() => { safeSetStorage(KEYS.pedalDefaults, pedalDefaults, onStorageError); }, [pedalDefaults, onStorageError]);
  useEffect(() => { safeSetStorage(KEYS.guitarImages, guitarImages, onStorageError); }, [guitarImages, onStorageError]);
  useEffect(() => { safeSetStorage(KEYS.guitars, guitars, onStorageError); }, [guitars, onStorageError]);
  useEffect(() => { safeSetStorage(KEYS.lastImport, dataSourceMeta, onStorageError); }, [dataSourceMeta, onStorageError]);

  const [query, setQuery] = useState('');
  const [minConf, setMinConf] = useState(0);
  const [bankFilter, setBankFilter] = useState('All');

  const [practiceIdx, setPracticeIdx] = useState(0);
  const [practiceAutoScroll, setPracticeAutoScroll] = useState(false);
  const practiceScrollRef = useRef(null);
  const practiceScrollAccRef = useRef(0);
  const [stageSetlistId, setStageSetlistId] = useState(() => setlists[0]?.id || '');
  const [stageIdx, setStageIdx] = useState(0);
  const [stageFontSize, setStageFontSize] = useState(20);
  const [autoScroll, setAutoScroll] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(2);
  const stageScrollRef = useRef(null);
  const stageScrollAccRef = useRef(0);

  useEffect(() => {
    if (!practiceAutoScroll) return;
    practiceScrollAccRef.current = 0;
    const pxPerTick = (6 + (scrollSpeed - 1) * 7.5) * 0.04;
    const id = setInterval(() => {
      const el = practiceScrollRef.current;
      if (!el) return;
      practiceScrollAccRef.current += pxPerTick;
      const step = Math.floor(practiceScrollAccRef.current);
      if (step >= 1) {
        el.scrollTop += step;
        practiceScrollAccRef.current -= step;
      }
    }, 40);
    return () => clearInterval(id);
  }, [practiceAutoScroll, scrollSpeed]);

  useEffect(() => {
    if (!autoScroll) return;
    stageScrollAccRef.current = 0;
    const pxPerTick = (6 + (scrollSpeed - 1) * 7.5) * 0.04;
    const id = setInterval(() => {
      const el = stageScrollRef.current;
      if (!el) return;
      stageScrollAccRef.current += pxPerTick;
      const step = Math.floor(stageScrollAccRef.current);
      if (step >= 1) {
        el.scrollTop += step;
        stageScrollAccRef.current -= step;
      }
    }, 40);
    return () => clearInterval(id);
  }, [autoScroll, scrollSpeed]);

  const [editingSong, setEditingSong] = useState(null);
  const [editingPedal, setEditingPedal] = useState(null);
  const [zoomImage, setZoomImage] = useState(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [pickerSetlistId, setPickerSetlistId] = useState(null);
  const [newSetlistName, setNewSetlistName] = useState('');
  const [newAmpName, setNewAmpName] = useState('');
  const [newGuitarName, setNewGuitarName] = useState('');
  const [newGuitarShape, setNewGuitarShape] = useState('Telecaster');
  const [newGuitarColor, setNewGuitarColor] = useState('sunburst');

  const filteredSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return songs.filter((s) => {
      if ((s.confidence || 0) < minConf) return false;
      if (bankFilter !== 'All' && normalizeTronicalBank(s.tronicalBank) !== bankFilter) return false;
      if (!q) return true;
      return (
        String(s.title || '').toLowerCase().includes(q) ||
        String(s.artist || '').toLowerCase().includes(q) ||
        String(s.tuning || '').toLowerCase().includes(q) ||
        formatTronicalBadge(s).toLowerCase().includes(q)
      );
    });
  }, [songs, query, minConf, bankFilter]);

  const applyImportedPayload = useCallback(
    (rawText, sourceName = 'pasted-json.json', options = {}) => {
      const { sourceType = 'import', relativePath = '' } = options;
      const parsed = JSON.parse(stripBom(rawText));
      const envelope = Array.isArray(parsed)
        ? { songs: parsed }
        : parsed?.data && Array.isArray(parsed.data.songs)
          ? parsed.data
          : parsed;

      if (!envelope || !Array.isArray(envelope.songs)) {
        throw new Error('JSON must contain a songs array.');
      }

      const nextPedalDefaults = {
        ...DEFAULT_PEDAL_DEFAULTS,
        ...(envelope.pedalDefaults || {})
      };

      const normalizedSongs = envelope.songs.map((s, i) => {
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
          tronicalBank: normalizeTronicalBank(s.tronicalBank ?? s.tronical?.bank),
          tronicalSlot: normalizeTronicalSlot(s.tronicalSlot ?? s.tronical?.slot),
          capo: Number(s.capo) || 0,
          bpm: Number(s.bpm) || 120,
          confidence: Number(s.confidence) || 3,
          guitar: normalizeGuitarName(s.guitar),
          ampPreset: s.ampPreset || 'Vox AC30 Chime',
          lyrics: s.lyrics || '',
          comments: normalizeComments(s.comments),
          commentImages: normalizeCommentImages(s.commentImages),
          syncNotes: s.syncNotes || '',
          tabs: s.tabs || '',
          tabImages: Array.isArray(s.tabImages) ? s.tabImages : [],
          videos: normalizeVideos(s.videos),
          selectedPedals: normalizeSelectedPedals({ ...s, pedalSettings: mergedPedals }, nextPedalDefaults),
          pedalSettings: mergedPedals
        };
      });

      setSongs(normalizedSongs);
      if (Array.isArray(envelope.setlists)) setSetlists(envelope.setlists);
      if (Array.isArray(envelope.ampPresets) && envelope.ampPresets.length) {
        setAmpPresets(envelope.ampPresets);
      }
      setPedalDefaults(nextPedalDefaults);
      if (envelope.guitarImages && typeof envelope.guitarImages === 'object') {
        setGuitarImages(envelope.guitarImages);
      }
      if (Array.isArray(envelope.guitars) && envelope.guitars.length) {
        setGuitars(normalizeGuitars(envelope.guitars));
      }

      setDataSourceMeta({
        sourceType,
        fileName: sourceName,
        pathLabel:
          relativePath ||
          (sourceType === 'demo'
            ? 'Built-in Demo'
            : sourceType === 'paste'
              ? 'Clipboard / Paste'
              : 'Sandbox (path hidden by browser)'),
        importedAt: new Date().toISOString()
      });
      showToast(`Imported ${normalizedSongs.length} songs from ${sourceName}`);
    },
    [showToast]
  );

  const exportPayloadJson = useCallback(
    async (filename) => {
      const finalName = sanitizeJsonFilename(filename);
      const payload = {
        version: 2,
        exportedAt: new Date().toISOString(),
        songs,
        setlists,
        ampPresets,
        pedalDefaults,
        guitarImages,
        guitars
      };
      const jsonText = JSON.stringify(payload, null, 2);

      // Progressive enhancement: Chrome/Edge desktop supports picking a target folder & filename
      if (typeof window.showSaveFilePicker === 'function') {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName: finalName,
            types: [{ description: 'JSON Backup', accept: { 'application/json': ['.json'] } }]
          });
          const writable = await handle.createWritable();
          await writable.write(jsonText);
          await writable.close();
          const savedName = handle.name || finalName;
          showToast(`Saved ${savedName} (${songs.length} songs, ${setlists.length} setlists)`);
          return savedName;
        } catch (err) {
          if (err?.name === 'AbortError') return null;
          // Fall through to standard browser save prompt on other errors
        }
      }

      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = finalName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      showToast(`Saved ${finalName} (${songs.length} songs, ${setlists.length} setlists)`);
      return finalName;
    },
    [songs, setlists, ampPresets, pedalDefaults, guitarImages, guitars, showToast]
  );

  const handleSaveSong = (songData) => {
    const cleanSong = {
      ...songData,
      guitar: normalizeGuitarName(songData.guitar),
      tuning: normalizeTuning(songData.tuning),
      tronicalBank: normalizeTronicalBank(songData.tronicalBank),
      tronicalSlot: normalizeTronicalSlot(songData.tronicalSlot),
      comments: normalizeComments(songData.comments),
      commentImages: normalizeCommentImages(songData.commentImages),
      videos: normalizeVideos(songData.videos),
      selectedPedals: normalizeSelectedPedals(songData, pedalDefaults),
      pedalSettings: mergeSongPedalSettings(songData.pedalSettings, pedalDefaults)
    };
    setSongs((prev) => {
      const exists = prev.some((s) => s.id === cleanSong.id);
      return exists ? prev.map((s) => (s.id === cleanSong.id ? cleanSong : s)) : [cleanSong, ...prev];
    });
    setEditingSong(null);
    showToast(`Saved "${cleanSong.title}"`);
  };

  const handleCreateSetlist = (e) => {
    e.preventDefault();
    const name = newSetlistName.trim();
    if (!name) return;
    const created = { id: `sl-${Date.now()}`, name, items: [] };
    setSetlists((prev) => [...prev, created]);
    setNewSetlistName('');
    setStageSetlistId((prev) => prev || created.id);
    setPickerSetlistId(created.id);
  };

  const handleAddSongToSetlist = (setlistId, songId) => {
    setSetlists((prev) =>
      prev.map((sl) =>
        sl.id === setlistId
          ? {
              ...sl,
              items: [
                ...(sl.items || []),
                { id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type: 'song', songId }
              ]
            }
          : sl
      )
    );
  };

  const safePracticeIdx = songs.length ? Math.min(practiceIdx, songs.length - 1) : 0;
  const practiceSong = songs[safePracticeIdx] || null;

  const activeStageSetlist = setlists.find((s) => s.id === stageSetlistId) || setlists[0] || null;
  const stageItems = activeStageSetlist?.items || [];
  const safeStageIdx = stageItems.length ? Math.min(stageIdx, stageItems.length - 1) : 0;
  const currentStageItem = stageItems[safeStageIdx] || null;
  const currentStageSong =
    currentStageItem?.type === 'song'
      ? songs.find((s) => s.id === currentStageItem.songId) || null
      : null;

  return (
    <div className="min-h-screen bg-surface text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-panel/95 backdrop-blur px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <GuitarSVG type="Stratocaster" guitars={guitars} className="w-9 h-9" />
            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
                <span>FretDeck</span>
                <span className="rounded-md border border-slate-700 bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                  v{APP_VERSION}
                </span>
              </h1>
              <p className="text-xs text-slate-400">
                {songs.length} songs · {setlists.length} setlists
              </p>
            </div>
            <div
              className="flex max-w-[min(65vw,440px)] items-center gap-2 rounded-xl border border-slate-800 bg-surface/90 px-3 py-1.5 text-[11px] text-slate-300"
              title={`${dataSourceMeta.pathLabel ? `${dataSourceMeta.pathLabel} / ` : ''}${dataSourceMeta.fileName}`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  dataSourceMeta.sourceType === 'localStorage' ? 'bg-sky-400' : 'bg-emerald-400'
                }`}
              />
              <span className="font-mono font-semibold text-white truncate">
                {dataSourceMeta.fileName}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setEditingSong({
                  id: `song-${Date.now()}`,
                  title: '',
                  artist: '',
                  tuning: 'Standard',
                  tronicalBank: 'None',
                  tronicalSlot: '',
                  capo: 0,
                  bpm: 120,
                  confidence: 3,
                  guitar: guitars[0]?.name || 'Stratocaster',
                  ampPreset: ampPresets[0] || 'Vox AC30 Chime',
                  lyrics: '',
                  comments: '',
                  commentImages: [],
                  syncNotes: '',
                  tabs: '',
                  tabImages: [],
                  videos: [],
                  selectedPedals: [],
                  pedalSettings: mergeSongPedalSettings({}, pedalDefaults)
                })
              }
              className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
            >
              + Add Song
            </button>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="rounded-lg border border-slate-700 bg-card px-3 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
              >
                Import JSON
              </button>
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
              >
                Export JSON
              </button>
            </div>
          </div>
        </div>

        <nav className="mx-auto mt-3 flex max-w-6xl gap-1 overflow-x-auto no-scrollbar">
          {[
            ['library', 'Library'],
            ['practice', 'Practice Mode'],
            ['setlists', 'Setlists'],
            ['stage', 'Stage Mode'],
            ['rig', 'Rig Ref']
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === id
                  ? 'bg-white text-slate-950'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl ${
            toast.type === 'error'
              ? 'border-rose-500/50 bg-rose-950 text-rose-200'
              : 'border-emerald-500/40 bg-slate-900 text-emerald-200'
          }`}
        >
          {toast.msg}
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 p-4 space-y-4">
        {activeTab === 'library' && (
          <>
            <div className="flex flex-wrap gap-3">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search song, artist, tuning, or Tronical bank..."
                className="flex-1 min-w-[220px] rounded-xl border border-slate-800 bg-panel px-3.5 py-2 text-sm text-white"
              />
              <select
                value={bankFilter}
                onChange={(e) => setBankFilter(e.target.value)}
                className="rounded-xl border border-slate-800 bg-panel px-3 py-2 text-sm text-slate-200"
              >
                <option value="All">All Tronical banks</option>
                <option value="Red">Red bank</option>
                <option value="Green">Green bank</option>
                <option value="None">No bank</option>
              </select>
              <select
                value={minConf}
                onChange={(e) => setMinConf(Number(e.target.value))}
                className="rounded-xl border border-slate-800 bg-panel px-3 py-2 text-sm text-slate-200"
              >
                <option value={0}>All confidence</option>
                <option value={3}>3+ stars</option>
                <option value={4}>4+ stars</option>
                <option value={5}>5 stars only</option>
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSongs.map((song) => {
                const bank = normalizeTronicalBank(song.tronicalBank);
                const tronicalLabel = formatTronicalBadge(song);
                return (
                  <div key={song.id} className="rounded-2xl border border-slate-800 bg-panel p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="rounded-xl border border-slate-800 bg-surface/60 p-1 shrink-0">
                        <GuitarSVG type={song.guitar} guitars={guitars} className="w-12 h-12" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-white truncate">{song.title}</h3>
                        <p className="text-xs text-slate-400 truncate">{song.artist || 'Unknown artist'}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-slate-300">
                          <TuningSelect
                            value={song.tuning}
                            ariaLabel={`Tuning for ${song.title}`}
                            onSelectTuning={(nextTuning, preset) => {
                              setSongs((prev) =>
                                prev.map((s) =>
                                  s.id === song.id
                                    ? {
                                        ...s,
                                        tuning: nextTuning,
                                        ...(preset
                                          ? { tronicalBank: preset.bank, tronicalSlot: preset.slotKey }
                                          : {})
                                      }
                                    : s
                                )
                              );
                            }}
                            className="max-w-full rounded border border-slate-700/70 bg-card px-1.5 py-0.5 text-[11px] text-slate-200 focus:border-sky-500/70 focus:outline-none"
                          />
                          {tronicalLabel && (
                            <span
                              className={`rounded border px-2 py-0.5 font-medium ${
                                bank === 'Red'
                                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              }`}
                            >
                              {tronicalLabel}
                            </span>
                          )}
                          {song.capo > 0 && (
                            <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-medium text-amber-200">
                              Capo {song.capo}
                            </span>
                          )}
                          <span className="rounded bg-card px-2 py-0.5">{song.bpm} BPM</span>
                          <span className="rounded bg-card px-2 py-0.5">{'★'.repeat(song.confidence || 0)}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {normalizeSelectedPedals(song, pedalDefaults).map((pid) => {
                            const meta = PEDAL_META.find((m) => m.id === pid);
                            if (!meta) return null;
                            const cfg = mergeSongPedalSettings(song.pedalSettings, pedalDefaults)[pid];
                            return (
                              <button
                                key={pid}
                                type="button"
                                title={`${meta.name} — click to edit settings`}
                                aria-label={`Configure ${meta.name} for ${song.title}`}
                                onClick={() => setEditingPedal({ songId: song.id, pedalId: pid })}
                                className="rounded-lg border border-slate-700/70 bg-surface/80 p-1 transition hover:border-sky-500/60 hover:bg-slate-800"
                              >
                                <PedalSVG meta={meta} active={Boolean(cfg?.active)} settings={cfg} className="w-6 h-8" />
                              </button>
                            );
                          })}
                          <LibraryPedalAdder
                            song={song}
                            pedalDefaults={pedalDefaults}
                            onAdd={(pid) => {
                              const meta = PEDAL_META.find((m) => m.id === pid);
                              setSongs((prev) =>
                                prev.map((s) => {
                                  if (s.id !== song.id) return s;
                                  const curr = normalizeSelectedPedals(s, pedalDefaults);
                                  if (curr.includes(pid) || curr.length >= MAX_SONG_PEDALS) return s;
                                  const merged = mergeSongPedalSettings(s.pedalSettings, pedalDefaults);
                                  return {
                                    ...s,
                                    selectedPedals: [...curr, pid],
                                    pedalSettings: {
                                      ...merged,
                                      [pid]: { ...merged[pid], active: true }
                                    }
                                  };
                                })
                              );
                              showToast(`Added ${meta?.name || pid} to "${song.title}"`);
                            }}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSong({
                            ...song,
                            tronicalBank: normalizeTronicalBank(song.tronicalBank),
                            tronicalSlot: normalizeTronicalSlot(song.tronicalSlot),
                            videos: normalizeVideos(song.videos),
                            selectedPedals: normalizeSelectedPedals(song, pedalDefaults),
                            pedalSettings: mergeSongPedalSettings(song.pedalSettings, pedalDefaults)
                          })
                        }
                        className="flex-1 rounded-lg border border-slate-700 bg-card py-1.5 text-xs font-medium hover:bg-slate-700"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const idx = songs.findIndex((s) => s.id === song.id);
                          if (idx !== -1) setPracticeIdx(idx);
                          setActiveTab('practice');
                        }}
                        className="rounded-lg bg-sky-600/20 border border-sky-500/40 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-600/30"
                      >
                        Practice
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === 'practice' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar rounded-2xl border border-slate-800 bg-panel px-3 py-2">
              <div className="flex items-center gap-2 min-w-0 shrink-0">
                {practiceSong && (
                  <div className="rounded-lg border border-slate-700/80 bg-surface/70 p-0.5 shrink-0">
                    <GuitarSVG type={practiceSong.guitar} guitars={guitars} className="w-8 h-8" />
                  </div>
                )}
                <h2 className="text-sm sm:text-base font-bold text-white truncate max-w-[180px] sm:max-w-[260px]">
                  {practiceSong ? practiceSong.title : 'Practice Mode'}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={safePracticeIdx <= 0}
                  onClick={() => setPracticeIdx((i) => Math.max(0, i - 1))}
                  className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="font-mono text-[11px] text-slate-300 px-1">
                  {songs.length ? `${safePracticeIdx + 1}/${songs.length}` : '0/0'}
                </span>
                <button
                  type="button"
                  disabled={safePracticeIdx >= songs.length - 1}
                  onClick={() => setPracticeIdx((i) => Math.min(songs.length - 1, i + 1))}
                  className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs disabled:opacity-40"
                >
                  Next
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeAutoScroll((v) => !v)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    practiceAutoScroll ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 bg-card text-slate-200'
                  }`}
                >
                  {practiceAutoScroll ? 'Scrolling' : 'Auto-Scroll'}
                </button>
                <ScrollSpeedControl speed={scrollSpeed} onChange={setScrollSpeed} />
                <MetronomeWidget
                  bpm={practiceSong?.bpm || 120}
                  onChangeBpm={(bpm) => {
                    if (!practiceSong) return;
                    setSongs((prev) => prev.map((s) => (s.id === practiceSong.id ? { ...s, bpm } : s)));
                  }}
                />
                {practiceSong && (
                  <button
                    type="button"
                    onClick={() => setEditingSong(practiceSong)}
                    className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs hover:bg-slate-700"
                  >
                    Edit
                  </button>
                )}
              </div>
            </div>

            {practiceSong ? (
              <div
                ref={practiceScrollRef}
                className="h-[70vh] overflow-y-auto rounded-2xl border border-slate-800 bg-panel p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SongHeaderMeta
                    song={practiceSong}
                    guitars={guitars}
                    pedalDefaults={pedalDefaults}
                    onOpenPedal={(songObj, pid) => setEditingPedal({ songId: songObj.id, pedalId: pid })}
                  />
                  {practiceSong.artist && (
                    <span className="text-xs text-slate-400">{practiceSong.artist}</span>
                  )}
                </div>
                {practiceSong.syncNotes && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                    {practiceSong.syncNotes}
                  </div>
                )}
                {normalizeVideos(practiceSong.videos).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {normalizeVideos(practiceSong.videos).map((v) => (
                      <a
                        key={v.id}
                        href={v.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
                      >
                        ▶ {v.label}
                      </a>
                    ))}
                  </div>
                )}
                <LyricsCommentsSplit
                  lyrics={practiceSong.lyrics || ''}
                  comments={practiceSong.comments || ''}
                  onChangeComments={(val) => {
                    const targetId = practiceSong.id;
                    setSongs((prev) => prev.map((s) => (s.id === targetId ? { ...s, comments: val } : s)));
                  }}
                  commentImages={normalizeCommentImages(practiceSong.commentImages)}
                  onChangeCommentImages={(updater) => {
                    const targetId = practiceSong.id;
                    setSongs((prev) =>
                      prev.map((s) => {
                        if (s.id !== targetId) return s;
                        const curr = normalizeCommentImages(s.commentImages);
                        const next = typeof updater === 'function' ? updater(curr) : updater;
                        return { ...s, commentImages: normalizeCommentImages(next) };
                      })
                    );
                  }}
                  onZoomImage={setZoomImage}
                  fontSize={16}
                  lineHeight={1.5}
                  surfaceClass="border-slate-800 bg-surface text-slate-200"
                  minLines={6}
                />
              </div>
            ) : (
              <p className="text-sm text-slate-400">No songs in library.</p>
            )}
          </div>
        )}

        {activeTab === 'setlists' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateSetlist} className="flex gap-2">
              <input
                type="text"
                value={newSetlistName}
                onChange={(e) => setNewSetlistName(e.target.value)}
                placeholder="New setlist name..."
                className="flex-1 rounded-xl border border-slate-800 bg-panel px-3.5 py-2 text-sm text-white"
              />
              <button type="submit" className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white">
                Create &amp; Pick Songs
              </button>
            </form>

            <div className="grid gap-4 md:grid-cols-2">
              {setlists.map((sl) => (
                <div key={sl.id} className="rounded-2xl border border-slate-800 bg-panel p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-white">{sl.name}</h3>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPickerSetlistId(sl.id)}
                        className="rounded-lg bg-sky-600/20 border border-sky-500/40 px-2.5 py-1 text-xs text-sky-300"
                      >
                        + Songs
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSetlists((prev) =>
                            prev.map((x) =>
                              x.id === sl.id
                                ? { ...x, items: [...(x.items || []), { id: `brk-${Date.now()}`, type: 'break', label: 'Set Break' }] }
                                : x
                            )
                          )
                        }
                        className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs text-slate-300"
                      >
                        + Break
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStageSetlistId(sl.id);
                          setStageIdx(0);
                          setActiveTab('stage');
                        }}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        Stage
                      </button>
                    </div>
                  </div>

                  <ol className="space-y-1.5 text-sm">
                    {(sl.items || []).map((item, idx) => {
                      const song = item.type === 'song' ? songs.find((s) => s.id === item.songId) : null;
                      return (
                        <li key={item.id} className="flex items-center justify-between rounded-lg bg-card px-3 py-2">
                          <span className="text-slate-200">
                            {idx + 1}. {item.type === 'break' ? `☕ ${item.label || 'Break'}` : song?.title || 'Missing song'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSetlists((prev) =>
                                prev.map((x) =>
                                  x.id === sl.id
                                    ? { ...x, items: (x.items || []).filter((it) => it.id !== item.id) }
                                    : x
                                )
                              )
                            }
                            className="text-xs text-rose-400 hover:text-rose-300"
                          >
                            Remove
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'stage' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar rounded-2xl border border-slate-800 bg-panel px-3 py-2">
              <div className="flex items-center gap-2 min-w-0 shrink-0">
                {currentStageSong && (
                  <div className="rounded-lg border border-slate-700/80 bg-slate-950 p-0.5 shrink-0">
                    <GuitarSVG type={currentStageSong.guitar} guitars={guitars} className="w-8 h-8" />
                  </div>
                )}
                <h2 className="text-sm sm:text-base font-bold text-white truncate max-w-[160px] sm:max-w-[240px]">
                  {currentStageItem?.type === 'break'
                    ? `☕ ${currentStageItem.label || 'Set Break'}`
                    : currentStageSong?.title || 'Stage Mode'}
                </h2>
                <select
                  aria-label="Active setlist"
                  value={activeStageSetlist?.id || ''}
                  onChange={(e) => {
                    setStageSetlistId(e.target.value);
                    setStageIdx(0);
                  }}
                  className="max-w-[140px] rounded-lg border border-slate-700 bg-card px-2 py-1 text-xs text-white"
                >
                  {setlists.map((sl) => (
                    <option key={sl.id} value={sl.id}>{sl.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={safeStageIdx <= 0}
                  onClick={() => setStageIdx((i) => Math.max(0, i - 1))}
                  className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="font-mono text-[11px] text-slate-300 px-1">
                  {stageItems.length ? `${safeStageIdx + 1}/${stageItems.length}` : '0/0'}
                </span>
                <button
                  type="button"
                  disabled={safeStageIdx >= stageItems.length - 1}
                  onClick={() => setStageIdx((i) => Math.min(stageItems.length - 1, i + 1))}
                  className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs disabled:opacity-40"
                >
                  Next
                </button>
                <button
                  type="button"
                  onClick={() => setStageFontSize((s) => Math.max(14, s - 2))}
                  className="rounded-lg border border-slate-700 bg-card px-2 py-1 text-xs"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setStageFontSize((s) => Math.min(40, s + 2))}
                  className="rounded-lg border border-slate-700 bg-card px-2 py-1 text-xs"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() => setAutoScroll((v) => !v)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    autoScroll ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 bg-card text-slate-200'
                  }`}
                >
                  {autoScroll ? 'Scrolling' : 'Auto-Scroll'}
                </button>
                <ScrollSpeedControl speed={scrollSpeed} onChange={setScrollSpeed} />
                {currentStageSong && <StageTempoButton bpm={currentStageSong.bpm || 120} />}
              </div>
            </div>

            <div
              ref={stageScrollRef}
              className="h-[70vh] overflow-y-auto rounded-2xl border border-slate-800 bg-black p-4"
            >
              {currentStageItem?.type === 'break' ? (
                <div className="flex h-full items-center justify-center text-2xl font-semibold text-amber-300">
                  ☕ {currentStageItem.label || 'Set Break'}
                </div>
              ) : currentStageSong ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SongHeaderMeta
                      song={currentStageSong}
                      guitars={guitars}
                      pedalDefaults={pedalDefaults}
                      onOpenPedal={(songObj, pid) => setEditingPedal({ songId: songObj.id, pedalId: pid })}
                    />
                    {currentStageSong.artist && (
                      <span className="text-xs text-slate-400">{currentStageSong.artist}</span>
                    )}
                  </div>
                  {currentStageSong.syncNotes && (
                    <p className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-3 text-amber-200">
                      {currentStageSong.syncNotes}
                    </p>
                  )}
                  {normalizeVideos(currentStageSong.videos).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {normalizeVideos(currentStageSong.videos).map((v) => (
                        <a
                          key={v.id}
                          href={v.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-sky-500/40 bg-sky-950/50 px-3 py-1.5 text-xs font-medium text-sky-200"
                        >
                          ▶ {v.label}
                        </a>
                      ))}
                    </div>
                  )}
                  <LyricsCommentsSplit
                    lyrics={currentStageSong.lyrics || ''}
                    comments={currentStageSong.comments || ''}
                    onChangeComments={(val) => {
                      const targetId = currentStageSong.id;
                      setSongs((prev) => prev.map((s) => (s.id === targetId ? { ...s, comments: val } : s)));
                    }}
                    commentImages={normalizeCommentImages(currentStageSong.commentImages)}
                    onChangeCommentImages={(updater) => {
                      const targetId = currentStageSong.id;
                      setSongs((prev) =>
                        prev.map((s) => {
                          if (s.id !== targetId) return s;
                          const curr = normalizeCommentImages(s.commentImages);
                          const next = typeof updater === 'function' ? updater(curr) : updater;
                          return { ...s, commentImages: normalizeCommentImages(next) };
                        })
                      );
                    }}
                    onZoomImage={setZoomImage}
                    fontSize={stageFontSize}
                    lineHeight={1.5}
                    surfaceClass="border-slate-800 bg-slate-950/70 text-slate-100"
                    minLines={6}
                  />
                  {currentStageSong.tabs && (
                    <pre className="whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-sm text-sky-300">
                      {currentStageSong.tabs}
                    </pre>
                  )}
                  {(currentStageSong.tabImages || []).map((img, i) => (
                    <img
                      key={i}
                      src={img}
                      alt={`Tab ${i + 1}`}
                      onClick={() => setZoomImage(img)}
                      className="max-h-72 cursor-zoom-in rounded-xl border border-slate-700"
                    />
                  ))}
                </div>
              ) : (
                <p className="text-slate-400">Select a setlist with songs to start Stage Mode.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'rig' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-800 bg-panel p-4 space-y-3">
              <h2 className="text-base font-semibold text-white">Guitars</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {guitars.map((g) => (
                  <div key={g.name} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-card p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <GuitarSVG type={g.name} guitars={guitars} className="w-12 h-12 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-white truncate">{g.name}</div>
                        <div className="text-xs text-slate-400 truncate">
                          {g.shape} · {GUITAR_COLOR_OPTIONS.find((c) => c.value === g.color)?.label || g.color}
                        </div>
                      </div>
                    </div>
                    {guitars.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setGuitars((prev) => prev.filter((item) => item.name !== g.name))}
                        className="text-xs text-rose-400 hover:text-rose-300 shrink-0"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = normalizeGuitarName(newGuitarName);
                  if (!newGuitarName.trim()) return;
                  if (guitars.some((g) => g.name.toLowerCase() === clean.toLowerCase())) {
                    showToast(`"${clean}" already exists.`, 'error');
                    return;
                  }
                  setGuitars((prev) => [...prev, { name: clean, shape: newGuitarShape, color: newGuitarColor }]);
                  setNewGuitarName('');
                  showToast(`Added guitar "${clean}"`);
                }}
                className="flex flex-wrap gap-2 pt-1"
              >
                <input
                  type="text"
                  value={newGuitarName}
                  onChange={(e) => setNewGuitarName(e.target.value)}
                  placeholder="Add guitar (e.g. Jazzmaster)..."
                  className="flex-1 min-w-[180px] rounded-xl border border-slate-700 bg-surface px-3 py-1.5 text-sm text-white"
                />
                <select
                  aria-label="New guitar shape"
                  value={newGuitarShape}
                  onChange={(e) => setNewGuitarShape(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-surface px-3 py-1.5 text-sm text-white"
                >
                  {GUITAR_SHAPES.map((shape) => (
                    <option key={shape} value={shape}>{shape}</option>
                  ))}
                </select>
                <select
                  aria-label="New guitar color"
                  value={newGuitarColor}
                  onChange={(e) => setNewGuitarColor(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-surface px-3 py-1.5 text-sm text-white"
                >
                  {GUITAR_COLOR_OPTIONS.map((c) => (
                    <option key={c.id} value={c.value}>{c.label}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  + Add Guitar
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-panel p-4 space-y-3">
              <h2 className="text-base font-semibold text-white">Amp Presets</h2>
              <div className="flex flex-wrap gap-2">
                {ampPresets.map((p) => (
                  <span key={p} className="rounded-xl border border-slate-700 bg-card px-3 py-1.5 text-xs text-slate-200">
                    {p}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAmpName}
                  onChange={(e) => setNewAmpName(e.target.value)}
                  placeholder="Add amp preset..."
                  className="rounded-xl border border-slate-700 bg-surface px-3 py-1.5 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newAmpName.trim();
                    if (!clean) return;
                    setAmpPresets((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                    setNewAmpName('');
                  }}
                  className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-panel p-4 space-y-3">
              <h2 className="text-base font-semibold text-white">Pedalboard Defaults</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PEDAL_META.map((meta) => {
                  const cfg = pedalDefaults[meta.id] || DEFAULT_PEDAL_DEFAULTS[meta.id];
                  return (
                    <div key={meta.id} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-card p-3">
                      <PedalSVG meta={meta} active={cfg.active} settings={cfg} className="w-12 h-16 shrink-0" />
                      <div className="flex-1 text-xs space-y-1">
                        <div className="font-semibold text-white">{meta.name}</div>
                        {meta.knobs.map((k) => (
                          <div key={k} className="text-slate-400">
                            {k}: <span className="text-slate-200">{cfg[k]}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>

      {editingSong && (
        <SongEditorModal
          song={editingSong}
          ampPresets={ampPresets}
          guitars={guitars}
          pedalDefaults={pedalDefaults}
          onClose={() => setEditingSong(null)}
          onSave={handleSaveSong}
          onZoomImage={setZoomImage}
          showToast={showToast}
        />
      )}

      {editingPedal && (() => {
        const targetSong = songs.find((s) => s.id === editingPedal.songId);
        if (!targetSong) return null;
        return (
          <PedalSettingsModal
            song={targetSong}
            pedalId={editingPedal.pedalId}
            pedalDefaults={pedalDefaults}
            onClose={() => setEditingPedal(null)}
            onSave={(nextCfg) => {
              const { songId, pedalId } = editingPedal;
              setSongs((prev) =>
                prev.map((s) => {
                  if (s.id !== songId) return s;
                  const nextPedalSettings = {
                    ...mergeSongPedalSettings(s.pedalSettings, pedalDefaults),
                    [pedalId]: nextCfg
                  };
                  const nextSelected = normalizeSelectedPedals(s, pedalDefaults);
                  if (!nextSelected.includes(pedalId) && nextSelected.length < MAX_SONG_PEDALS) {
                    nextSelected.push(pedalId);
                  }
                  return { ...s, pedalSettings: nextPedalSettings, selectedPedals: nextSelected };
                })
              );
              const meta = PEDAL_META.find((m) => m.id === pedalId);
              showToast(`Saved ${meta?.name || pedalId} settings for "${targetSong.title}"`);
              setEditingPedal(null);
            }}
            onRemove={() => {
              const { songId, pedalId } = editingPedal;
              setSongs((prev) =>
                prev.map((s) => {
                  if (s.id !== songId) return s;
                  const nextSelected = normalizeSelectedPedals(s, pedalDefaults).filter((id) => id !== pedalId);
                  const nextPedalSettings = {
                    ...mergeSongPedalSettings(s.pedalSettings, pedalDefaults),
                    [pedalId]: {
                      ...(s.pedalSettings?.[pedalId] || pedalDefaults[pedalId] || DEFAULT_PEDAL_DEFAULTS[pedalId]),
                      active: false
                    }
                  };
                  return { ...s, selectedPedals: nextSelected, pedalSettings: nextPedalSettings };
                })
              );
              showToast(`Removed pedal from "${targetSong.title}"`);
              setEditingPedal(null);
            }}
          />
        );
      })()}

      {pickerSetlistId && (
        <Modal title="Add Songs to Setlist" onClose={() => setPickerSetlistId(null)}>
          <div className="space-y-2">
            {songs.map((song) => (
              <div key={song.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-card px-3 py-2">
                <div>
                  <div className="text-sm font-medium text-white">{song.title}</div>
                  <div className="text-xs text-slate-400">{song.artist}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleAddSongToSetlist(pickerSetlistId, song.id);
                    showToast(`Added "${song.title}"`);
                  }}
                  className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Add
                </button>
              </div>
            ))}
          </div>
        </Modal>
      )}

      {showExportModal && (
        <ExportFileNameModal
          defaultName={
            dataSourceMeta?.sourceType !== 'localStorage'
              ? dataSourceMeta.fileName
              : `fretdeck-backup-${new Date().toISOString().slice(0, 10)}.json`
          }
          lastImportMeta={dataSourceMeta?.sourceType !== 'localStorage' ? dataSourceMeta : null}
          onClose={() => setShowExportModal(false)}
          onExport={async (name) => {
            const savedName = await exportPayloadJson(name);
            if (!savedName) return;
            setDataSourceMeta((prev) => ({
              ...prev,
              sourceType: 'export',
              fileName: savedName,
              pathLabel: prev.pathLabel === 'Browser localStorage' ? 'Saved JSON' : prev.pathLabel
            }));
            setShowExportModal(false);
          }}
        />
      )}

      {showImportModal && (
        <ImportJsonModal
          onClose={() => setShowImportModal(false)}
          onImportText={(text, name, metaOpts) => {
            applyImportedPayload(text, name, metaOpts);
            setShowImportModal(false);
          }}
          onLoadDemo={() => {
            applyImportedPayload(
              JSON.stringify(DEMO_DATA),
              'fretdeck-giglist-april-2026.json',
              { sourceType: 'demo', relativePath: 'Built-in Demo' }
            );
            setShowImportModal(false);
          }}
        />
      )}

      {zoomImage && (
        <Modal title="Tab Preview" onClose={() => setZoomImage(null)} maxWidth="max-w-4xl">
          <img src={zoomImage} alt="Zoomed tab" className="w-full rounded-xl" />
        </Modal>
      )}
    </div>
  );
}

function SongEditorModal({ song, ampPresets, guitars, pedalDefaults, onClose, onSave, onZoomImage, showToast }) {
  const [form, setForm] = useState({
    ...song,
    guitar: normalizeGuitarName(song.guitar),
    capo: Number(song.capo) || 0,
    tronicalBank: normalizeTronicalBank(song.tronicalBank),
    tronicalSlot: normalizeTronicalSlot(song.tronicalSlot),
    comments: normalizeComments(song.comments),
    commentImages: normalizeCommentImages(song.commentImages),
    videos: normalizeVideos(song.videos),
    selectedPedals: normalizeSelectedPedals(song, pedalDefaults),
    pedalSettings: mergeSongPedalSettings(song.pedalSettings, pedalDefaults)
  });
  const [fetchingLyrics, setFetchingLyrics] = useState(false);
  const [lyricsStatus, setLyricsStatus] = useState('');
  const [fetchingBpm, setFetchingBpm] = useState(false);
  const [bpmStatus, setBpmStatus] = useState('');
  const tapTimesRef = useRef([]);

  const handleGetBpmFromWeb = async () => {
    if (!form.title.trim() || fetchingBpm) return;
    setFetchingBpm(true);
    setBpmStatus('');
    try {
      const res = await fetchBpmFromWeb(form.title.trim(), form.artist.trim());
      if (res.bpm) {
        setForm((prev) => ({ ...prev, bpm: res.bpm }));
        setBpmStatus(`Suggested ${res.bpm} BPM from ${res.source}`);
      } else {
        setBpmStatus('No BPM found on Deezer — try Search BPM or Tap.');
      }
    } catch {
      setBpmStatus('BPM lookup failed offline or was blocked.');
    } finally {
      setFetchingBpm(false);
    }
  };

  const handleTapBpm = () => {
    const now = Date.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 3000);
    recent.push(now);
    tapTimesRef.current = recent.slice(-6);
    if (tapTimesRef.current.length >= 2) {
      const diffs = [];
      for (let i = 1; i < tapTimesRef.current.length; i += 1) {
        diffs.push(tapTimesRef.current[i] - tapTimesRef.current[i - 1]);
      }
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      const computed = Math.max(40, Math.min(240, Math.round(60000 / avg)));
      setForm((prev) => ({ ...prev, bpm: computed }));
      setBpmStatus(`Tapped ${computed} BPM (${tapTimesRef.current.length} taps)`);
    } else {
      setBpmStatus('Keep tapping to calculate BPM…');
    }
  };

  const handleAutoFillLyrics = async () => {
    if (!form.title.trim() || fetchingLyrics) return;
    const controller = new AbortController();
    setFetchingLyrics(true);
    setLyricsStatus('');
    try {
      const params = new URLSearchParams({ track_name: form.title.trim() });
      if (form.artist.trim()) params.set('artist_name', form.artist.trim());
      const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, { signal: controller.signal });
      if (!res.ok) {
        setLyricsStatus('No match found — try Search Lyrics or paste manually.');
        return;
      }
      const data = await res.json();
      const text = (data.plainLyrics || '').trim();
      if (!text) {
        setLyricsStatus('Found track, but no plain lyrics were available.');
        return;
      }
      setForm((prev) => ({ ...prev, lyrics: text }));
      setLyricsStatus('Filled from lrclib.net — review before saving.');
    } catch {
      setLyricsStatus('Lookup failed offline or was blocked.');
    } finally {
      setFetchingLyrics(false);
    }
  };

  const handleTabImages = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setForm((prev) => ({ ...prev, tabImages: [...(prev.tabImages || []), reader.result] }));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const searchQuery = `${form.title} ${form.artist} lyrics`.trim();

  return (
    <Modal title={song.title ? `Edit: ${song.title}` : 'New Song'} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="text"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="Song title"
          className="rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
        />
        <input
          type="text"
          value={form.artist}
          onChange={(e) => setForm({ ...form, artist: e.target.value })}
          placeholder="Artist"
          className="rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
        />
        <select
          value={form.guitar}
          onChange={(e) => setForm((prev) => ({ ...prev, guitar: e.target.value }))}
          className="rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
        >
          {!guitars.some((g) => g.name.toLowerCase() === String(form.guitar || '').toLowerCase()) && (
            <option value={form.guitar}>{form.guitar}</option>
          )}
          {guitars.map((g) => <option key={g.name} value={g.name}>{g.name}</option>)}
        </select>
        <select
          value={form.ampPreset}
          onChange={(e) => setForm({ ...form, ampPreset: e.target.value })}
          className="rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
        >
          {ampPresets.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <TuningSelect
          value={form.tuning}
          ariaLabel="Song tuning"
          onSelectTuning={(nextTuning, preset) => {
            setForm((prev) => ({
              ...prev,
              tuning: nextTuning,
              ...(preset ? { tronicalBank: preset.bank, tronicalSlot: preset.slotKey } : {})
            }));
          }}
          className="rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
        />
        <div className="space-y-1">
          <div className="flex gap-2">
            <input
              type="number"
              aria-label="BPM"
              value={form.bpm}
              onChange={(e) => setForm((prev) => ({ ...prev, bpm: Number(e.target.value) || 120 }))}
              placeholder="BPM"
              className="w-1/2 rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
            />
            <input
              type="number"
              min="1"
              max="5"
              aria-label="Confidence"
              value={form.confidence}
              onChange={(e) => setForm((prev) => ({ ...prev, confidence: Number(e.target.value) || 3 }))}
              placeholder="Confidence 1-5"
              className="w-1/2 rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!form.title.trim() || fetchingBpm}
              onClick={handleGetBpmFromWeb}
              className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
            >
              {fetchingBpm ? 'Looking up…' : 'Get BPM'}
            </button>
            <button
              type="button"
              onClick={handleTapBpm}
              className="rounded-lg border border-slate-700 bg-card px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-700"
            >
              Tap
            </button>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${form.title} ${form.artist} bpm`.trim())}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-700 bg-card px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700"
            >
              Search BPM
            </a>
          </div>
          {bpmStatus && <p className="text-[11px] text-sky-300">{bpmStatus}</p>}
        </div>
      </div>

      {/* Tronical Auto-Tune Bank & Slot */}
      <div className="grid gap-3 rounded-xl border border-slate-800 bg-surface/60 p-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-300">Tronical Bank</label>
          <select
            value={form.tronicalBank}
            onChange={(e) => setForm({ ...form, tronicalBank: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-surface px-2.5 py-1.5 text-xs text-white"
          >
            {TRONICAL_BANKS.map((bank) => (
              <option key={bank} value={bank}>{bank}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-300">Slot Preset</label>
          <select
            value={form.tronicalSlot}
            onChange={(e) => setForm((prev) => ({ ...prev, tronicalSlot: e.target.value }))}
            className="w-full rounded-lg border border-slate-700 bg-surface px-2.5 py-1.5 text-xs text-white"
          >
            <option value="">— Select slot —</option>
            {form.tronicalSlot && !TRONICAL_SLOTS.includes(form.tronicalSlot) && (
              <option value={form.tronicalSlot}>{form.tronicalSlot}</option>
            )}
            {TRONICAL_SLOTS.filter(Boolean).map((slot) => (
              <option key={slot} value={slot}>Slot {slot}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-300">Capo Position</label>
          <input
            type="number"
            min="0"
            max="12"
            aria-label="Capo Position"
            value={form.capo}
            onChange={(e) => setForm((prev) => ({ ...prev, capo: Math.max(0, Math.min(12, Number(e.target.value) || 0)) }))}
            placeholder="0 (no capo)"
            className="w-full rounded-lg border border-slate-700 bg-surface px-2.5 py-1.5 text-xs text-white"
          />
        </div>
      </div>

      <VideoLinksSection
        videos={form.videos}
        onChange={(videos) => setForm((prev) => ({ ...prev, videos }))}
      />

      {/* Per-song Pedal Selection (up to 4) */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-surface/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-300">
            Pedals for this Song (up to {MAX_SONG_PEDALS})
          </label>
          <span className="font-mono text-[11px] text-slate-400">
            {(form.selectedPedals || []).length} / {MAX_SONG_PEDALS} selected
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PEDAL_META.map((meta) => {
            const isSelected = (form.selectedPedals || []).includes(meta.id);
            const atLimit = !isSelected && (form.selectedPedals || []).length >= MAX_SONG_PEDALS;
            const cfg = form.pedalSettings?.[meta.id] || pedalDefaults[meta.id] || DEFAULT_PEDAL_DEFAULTS[meta.id];
            return (
              <button
                key={meta.id}
                type="button"
                disabled={atLimit}
                onClick={() => {
                  setForm((prev) => {
                    const current = prev.selectedPedals || [];
                    const has = current.includes(meta.id);
                    const nextSelected = has
                      ? current.filter((id) => id !== meta.id)
                      : current.length < MAX_SONG_PEDALS
                        ? [...current, meta.id]
                        : current;
                    return {
                      ...prev,
                      selectedPedals: nextSelected,
                      pedalSettings: {
                        ...mergeSongPedalSettings(prev.pedalSettings, pedalDefaults),
                        [meta.id]: { ...cfg, active: !has }
                      }
                    };
                  });
                }}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                  isSelected
                    ? 'border-sky-400/70 bg-sky-500/15 text-white'
                    : atLimit
                      ? 'border-slate-800 bg-surface/40 text-slate-500 opacity-45 cursor-not-allowed'
                      : 'border-slate-700 bg-card text-slate-300 hover:border-slate-500'
                }`}
              >
                <PedalSVG meta={meta} active={isSelected} settings={cfg} className="w-7 h-9 shrink-0" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">{meta.name}</div>
                  <div className="text-[10px] text-slate-400">{isSelected ? 'Selected' : 'Tap to add'}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-300">Lyrics &amp; Chords</label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!form.title.trim() || fetchingLyrics}
              onClick={handleAutoFillLyrics}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 disabled:opacity-40"
            >
              {fetchingLyrics ? 'Fetching…' : 'Auto-Fill Lyrics'}
            </button>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs text-slate-200"
            >
              Search Lyrics
            </a>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyToClipboardSafe(searchQuery);
                showToast(ok ? 'Copied search query' : 'Clipboard blocked');
              }}
              className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs text-slate-200"
            >
              Copy Query
            </button>
          </div>
        </div>
        {lyricsStatus && <p className="text-xs text-emerald-300">{lyricsStatus}</p>}
        <div className="grid gap-3 md:grid-cols-2 items-stretch">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-slate-400">
              Lyrics ({getLineCount(form.lyrics)} lines)
            </span>
            <textarea
              rows={Math.max(7, getLineCount(form.lyrics), getLineCount(form.comments))}
              value={form.lyrics}
              onChange={(e) => setForm((prev) => ({ ...prev, lyrics: e.target.value }))}
              placeholder="Paste lyrics or chords..."
              className="w-full flex-1 rounded-xl border border-slate-700 bg-surface p-3 text-base sm:text-sm leading-relaxed text-white"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-slate-400">
              Comments ({getLineCount(form.comments)} lines)
            </span>
            <textarea
              aria-label="Song comments"
              rows={Math.max(7, getLineCount(form.lyrics), getLineCount(form.comments))}
              value={form.comments}
              onChange={(e) => setForm((prev) => ({ ...prev, comments: e.target.value }))}
              placeholder="Line-synced cues, chord reminders, transitions..."
              className="w-full flex-1 rounded-xl border border-slate-700 bg-surface p-3 text-base sm:text-sm leading-relaxed text-white"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-300">Synced Notes</label>
        <input
          type="text"
          value={form.syncNotes}
          onChange={(e) => setForm({ ...form, syncNotes: e.target.value })}
          placeholder="Capo, pedal cues, section notes..."
          className="w-full rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-300">Tab Images</label>
        <input type="file" accept="image/*" multiple onChange={handleTabImages} className="text-xs text-slate-300" />
        <div className="flex flex-wrap gap-2">
          {(form.tabImages || []).map((img, i) => (
            <div key={i} className="relative">
              <img
                src={img}
                alt={`Tab ${i + 1}`}
                onClick={() => onZoomImage(img)}
                className="h-20 w-28 cursor-zoom-in rounded-lg border border-slate-700 object-cover"
              />
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    tabImages: prev.tabImages.filter((_, idx) => idx !== i)
                  }))
                }
                className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onClose} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            if (!form.title.trim()) {
              showToast('Enter a song title first.', 'error');
              return;
            }
            onSave({ ...form, title: form.title.trim(), tuning: normalizeTuning(form.tuning) });
          }}
          className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
        >
          Save Song
        </button>
      </div>
    </Modal>
  );
}

function ExportFileNameModal({ defaultName, lastImportMeta, onClose, onExport }) {
  const [name, setName] = useState(defaultName);
  const supportsPicker = typeof window.showSaveFilePicker === 'function';
  return (
    <Modal title="Export JSON Backup" onClose={onClose} maxWidth="max-w-lg">
      <p className="text-xs text-slate-400">
        {supportsPicker
          ? 'Desktop Chrome/Edge opens a Save-As picker so you can choose any folder (including your Google Drive folder).'
          : 'iPadOS Safari cannot pick a specific folder directly—save the JSON file to your FretDeck folder in Files or Google Drive.'}
      </p>
      {lastImportMeta && (
        <p className="text-xs text-emerald-300">
          Last source: {lastImportMeta.pathLabel ? `${lastImportMeta.pathLabel} / ` : ''}{lastImportMeta.fileName}
        </p>
      )}
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
      />
      <div className="flex flex-wrap gap-2">
        {[
          ['Dated Backup', `fretdeck-backup-${new Date().toISOString().slice(0, 10)}.json`],
          ['Giglist April 2026', 'fretdeck-giglist-april-2026.json']
        ].map(([label, preset]) => (
          <button
            key={label}
            type="button"
            onClick={() => setName(preset)}
            className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs text-slate-200"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-xl border border-slate-700 px-4 py-2 text-xs">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onExport(name)}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          Save to...
        </button>
      </div>
    </Modal>
  );
}

function ImportJsonModal({ onClose, onImportText, onLoadDemo }) {
  const [pasteText, setPasteText] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const readFile = async (file) => {
    if (!file) return;
    setError('');
    try {
      let text = '';
      if (typeof file.text === 'function') {
        text = await file.text();
      } else {
        text = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(reader.error || new Error('Read failed'));
          reader.readAsText(file);
        });
      }
      onImportText(text, file.name || 'imported.json', {
        sourceType: 'import',
        relativePath: file.webkitRelativePath || ''
      });
    } catch (err) {
      setError(err?.message || 'Could not read selected file. Try pasting JSON below.');
    }
  };

  return (
    <Modal title="Import JSON" onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-3">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-600 bg-surface p-5 text-center hover:border-sky-400">
          <span className="text-sm font-semibold text-white">Choose JSON file from Files / Drive</span>
          <span className="mt-1 text-xs text-slate-400">If cloud-only Drive files stall on iPad, download locally or paste below.</span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.txt,application/json,text/plain,*/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              readFile(f);
            }}
          />
        </label>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">Paste JSON Fallback</label>
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder='{"songs":[...],"setlists":[...]}'
            className="w-full rounded-xl border border-slate-700 bg-surface p-3 text-xs text-white font-mono"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onLoadDemo}
            className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200"
          >
            Load Demo Giglist
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-700 px-3 py-2 text-xs">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  onImportText(pasteText, 'pasted-giglist.json', {
                    sourceType: 'paste',
                    relativePath: 'Clipboard / Paste'
                  });
                } catch (err) {
                  setError(err?.message || 'Invalid JSON.');
                }
              }}
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Import Pasted JSON
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
