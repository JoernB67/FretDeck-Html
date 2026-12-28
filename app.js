const { useState, useEffect, useMemo, useRef, useCallback, useId } = React;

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

const normalizeTuning = (t) => (t && String(t).trim()) || 'Standard';

const normalizeComments = (c) => (typeof c === 'string' ? c : c === null || c === undefined ? '' : String(c));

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
  const gradId = `sunburst-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const meta = resolveGuitarMeta(type, guitars);
  const shape = GUITAR_SHAPES.includes(shapeProp) ? shapeProp : meta.shape;
  const color = colorProp || meta.color || '#38bdf8';
  const fill = color === 'sunburst' ? `url(#${gradId})` : color;
  const stroke = color === '#18181b' || color.toLowerCase() === '#000000' ? '#94a3b8' : '#0f172a';

  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      {color === 'sunburst' && (
        <defs>
          <radialGradient id={gradId} cx="42%" cy="62%" r="55%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="48%" stopColor="#f97316" />
            <stop offset="82%" stopColor="#7c2d12" />
            <stop offset="100%" stopColor="#1c1917" />
          </radialGradient>
        </defs>
      )}
      {shape === 'Les Paul' && (
        <>
          <path d="M45 6l10 10-7 7-10-10 7-7z" fill="#18181b" stroke="#94a3b8" strokeWidth="1.2" />
          <path d="M41 15l6 6-17 17-6-6 17-17z" fill="#cbd5e1" />
          <path
            d="M31 27c4-2 9 0 11 5 2 5 0 11-5 15-5 4-9 10-16 10-8 0-13-6-12-14 1-6 6-9 10-12 3-2 7-3 12-4z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
          />
          <circle cx="24" cy="44" r="3" fill="#e2e8f0" opacity="0.85" />
          <path d="M29 36l4 4-3 3-4-4z" fill="#e2e8f0" opacity="0.9" />
          <path d="M18 48l7-7" stroke="#f8fafc" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {shape === 'Gretsch' && (
        <>
          <path d="M46 6l10 10-6 6-10-10 6-6z" fill="#064e3b" stroke="#a7f3d0" strokeWidth="1.2" />
          <path d="M42 15l6 6-16 16-6-6 16-16z" fill="#e2e8f0" />
          <path
            d="M27 25c6-3 14 0 16 7 2 7-1 14-6 19-5 5-11 9-18 8-7-1-12-7-11-15 1-6 4-11 9-14 3-2 6-3 10-5z"
            fill={fill}
            stroke="#bbf7d0"
            strokeWidth="1.8"
          />
          <path d="M18 41c-1 3-1 6 1 8" stroke="#052e16" strokeWidth="2" strokeLinecap="round" />
          <path d="M32 39c1 3 1 6-1 8" stroke="#052e16" strokeWidth="2" strokeLinecap="round" />
          <rect x="20" y="45" width="9" height="3" rx="1" transform="rotate(-45 20 45)" fill="#e2e8f0" />
          <path d="M15 51l5-5" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {shape === 'Telecaster' && (
        <>
          <path d="M47 7l8 8-5 5-8-8 5-5z" fill="#fde68a" stroke="#92400e" strokeWidth="1.2" />
          <path d="M42 15l5 5-17 17-5-5 17-17z" fill="#f5deb3" />
          <path
            d="M29 28c4-1 8 1 11 4 2 3 3 7 1 10-2 4-5 7-8 10-4 4-10 6-16 3-6-3-9-9-7-15 2-5 6-8 10-10 3-1 6-2 9-2z"
            fill={fill}
            stroke="#451a03"
            strokeWidth="1.8"
          />
          <path d="M27 33l5 5-4 4-5-5 4-4z" fill="#f8fafc" opacity="0.8" />
          <rect x="19" y="46" width="10" height="3" rx="1" transform="rotate(-45 19 46)" fill="#cbd5e1" />
        </>
      )}
      {shape === 'Acoustic' && (
        <>
          <path d="M46 6l10 10-6 6-10-10 6-6z" fill="#78350f" />
          <path d="M42 15l5 5-16 16-5-5 16-16z" fill="#92400e" />
          <path
            d="M29 26c5-2 11 0 13 5 2 4 0 9-3 12-1 1-1 2 0 3 2 3 1 8-3 11-5 4-13 5-19 0-6-5-7-13-2-18 2-2 4-3 5-5 1-3 4-6 9-8z"
            fill={fill}
            stroke="#78350f"
            strokeWidth="1.8"
          />
          <circle cx="28" cy="40" r="5" fill="#451a03" stroke="#fef08a" strokeWidth="1.4" />
          <rect x="17" y="49" width="10" height="3" rx="1" transform="rotate(-45 17 49)" fill="#451a03" />
        </>
      )}
      {shape === 'Stratocaster' && (
        <>
          <path d="M46 7l10 10-7 7-10-10 7-7z" fill="#e2e8f0" />
          <path d="M42 16l6 6-18 18-6-6 18-18z" fill="#cbd5e1" />
          <path
            d="M28 29c5-2 11 1 13 6 2 5 0 11-4 14-4 3-7 8-12 9-6 1-12-3-13-9-1-6 3-11 7-14 3-2 6-5 9-6z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
          />
          <path d="M25 36l6 6-5 5-6-6 5-5z" fill="#f8fafc" opacity="0.85" />
          <circle cx="21" cy="46" r="2.6" fill="#0f172a" />
        </>
      )}
    </svg>
  );
}

function PedalSVG({ meta, active }) {
  return (
    <svg viewBox="0 0 72 96" className="w-12 h-16 shrink-0" aria-hidden="true">
      <rect
        x="4" y="4" width="64" height="88" rx="10"
        fill={meta.color}
        stroke={active ? '#ffffff' : '#1e293b'}
        strokeWidth={active ? '3' : '2'}
      />
      <circle cx="21" cy="24" r="6" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
      <circle cx="36" cy="24" r="6" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
      <circle cx="51" cy="24" r="6" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
      <rect x="24" y="58" width="24" height="22" rx="4" fill="#cbd5e1" />
      <circle cx="36" cy="45" r="4" fill={active ? '#4ade80' : '#475569'} />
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

function LyricsCommentsSplit({
  lyrics = '',
  comments = '',
  onChangeComments,
  fontSize = 16,
  lineHeight = 1.5,
  surfaceClass = 'border-slate-800 bg-surface text-slate-100',
  minLines = 6,
  commentsPlaceholder = 'Line-synced cues, chord reminders, transitions...'
}) {
  const commentsRef = useRef(null);
  const lyricsRef = useRef(null);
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
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          <span>Comments</span>
          <span className="font-mono normal-case text-slate-500">{getLineCount(comments)} lines</span>
        </div>
        <textarea
          ref={commentsRef}
          aria-label="Song comments"
          rows={lineCount}
          value={comments}
          onChange={(e) => onChangeComments(e.target.value)}
          placeholder={commentsPlaceholder}
          style={sharedBoxStyle}
          className={`w-full resize-none overflow-hidden rounded-xl border p-4 font-sans placeholder:text-slate-600 focus:border-sky-500/70 focus:outline-none ${surfaceClass}`}
        />
      </div>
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
      videos: normalizeVideos(s.videos)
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
  const [stageSetlistId, setStageSetlistId] = useState(() => setlists[0]?.id || '');
  const [stageIdx, setStageIdx] = useState(0);
  const [stageFontSize, setStageFontSize] = useState(20);
  const [autoScroll, setAutoScroll] = useState(false);
  const stageScrollRef = useRef(null);

  useEffect(() => {
    if (!practiceAutoScroll) return;
    const id = setInterval(() => {
      const el = practiceScrollRef.current;
      if (el) el.scrollTop += 1;
    }, 60);
    return () => clearInterval(id);
  }, [practiceAutoScroll]);

  useEffect(() => {
    if (!autoScroll) return;
    const id = setInterval(() => {
      const el = stageScrollRef.current;
      if (el) el.scrollTop += 1;
    }, 60);
    return () => clearInterval(id);
  }, [autoScroll]);

  const [editingSong, setEditingSong] = useState(null);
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
          syncNotes: s.syncNotes || '',
          tabs: s.tabs || '',
          tabImages: Array.isArray(s.tabImages) ? s.tabImages : [],
          videos: normalizeVideos(s.videos),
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
    (filename) => {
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
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = finalName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      showToast(`Exported ${finalName} (${songs.length} songs, ${setlists.length} setlists)`);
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
      videos: normalizeVideos(songData.videos)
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
              <h1 className="text-lg font-bold tracking-tight text-white">FretDeck</h1>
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
                  syncNotes: '',
                  tabs: '',
                  tabImages: [],
                  videos: [],
                  pedalSettings: { ...pedalDefaults }
                })
              }
              className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
            >
              + Add Song
            </button>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="rounded-xl border border-slate-700 bg-card px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              Import JSON
            </button>
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
            >
              Export JSON
            </button>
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
                      <GuitarSVG type={song.guitar} guitars={guitars} className="w-12 h-12 shrink-0" />
                      <div className="min-w-0">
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
                          {song.capo > 0 && <span className="rounded bg-card px-2 py-0.5">Capo {song.capo}</span>}
                          <span className="rounded bg-card px-2 py-0.5">{song.bpm} BPM</span>
                          <span className="rounded bg-card px-2 py-0.5">{'★'.repeat(song.confidence || 0)}</span>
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
                            pedalSettings: { ...pedalDefaults, ...(song.pedalSettings || {}) }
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
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-panel p-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePracticeIdx <= 0}
                  onClick={() => setPracticeIdx((i) => Math.max(0, i - 1))}
                  className="rounded-lg border border-slate-700 bg-card px-3 py-1.5 text-xs disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="text-xs text-slate-300">
                  {songs.length ? `${safePracticeIdx + 1} / ${songs.length}` : '0 / 0'}
                </span>
                <button
                  type="button"
                  disabled={safePracticeIdx >= songs.length - 1}
                  onClick={() => setPracticeIdx((i) => Math.min(songs.length - 1, i + 1))}
                  className="rounded-lg border border-slate-700 bg-card px-3 py-1.5 text-xs disabled:opacity-40"
                >
                  Next
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPracticeAutoScroll((v) => !v)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    practiceAutoScroll ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 bg-card text-slate-200'
                  }`}
                >
                  {practiceAutoScroll ? 'Scrolling' : 'Auto-Scroll'}
                </button>
                <MetronomeWidget
                  bpm={practiceSong?.bpm || 120}
                  onChangeBpm={(bpm) => {
                    if (!practiceSong) return;
                    setSongs((prev) => prev.map((s) => (s.id === practiceSong.id ? { ...s, bpm } : s)));
                  }}
                />
              </div>
            </div>

            {practiceSong ? (
              <div
                ref={practiceScrollRef}
                className="h-[62vh] overflow-y-auto rounded-2xl border border-slate-800 bg-panel p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <GuitarSVG type={practiceSong.guitar} guitars={guitars} className="w-11 h-11 shrink-0" />
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold text-white truncate">{practiceSong.title}</h2>
                      <p className="text-sm text-slate-400">
                        {practiceSong.artist} · {normalizeGuitarName(practiceSong.guitar)} · {practiceSong.ampPreset} · {practiceSong.tuning}
                        {practiceSong.capo > 0 ? ` · Capo ${practiceSong.capo}` : ''}
                        {formatTronicalBadge(practiceSong) ? ` · ${formatTronicalBadge(practiceSong)}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingSong(practiceSong)}
                    className="rounded-lg border border-slate-700 bg-card px-3 py-1.5 text-xs shrink-0"
                  >
                    Edit Song
                  </button>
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
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-panel p-3">
              <select
                value={activeStageSetlist?.id || ''}
                onChange={(e) => {
                  setStageSetlistId(e.target.value);
                  setStageIdx(0);
                }}
                className="rounded-lg border border-slate-700 bg-card px-3 py-1.5 text-sm text-white"
              >
                {setlists.map((sl) => (
                  <option key={sl.id} value={sl.id}>{sl.name}</option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeStageIdx <= 0}
                  onClick={() => setStageIdx((i) => Math.max(0, i - 1))}
                  className="rounded-lg border border-slate-700 bg-card px-3 py-1.5 text-xs disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="text-xs text-slate-300">
                  {stageItems.length ? `${safeStageIdx + 1} / ${stageItems.length}` : '0 / 0'}
                </span>
                <button
                  type="button"
                  disabled={safeStageIdx >= stageItems.length - 1}
                  onClick={() => setStageIdx((i) => Math.min(stageItems.length - 1, i + 1))}
                  className="rounded-lg border border-slate-700 bg-card px-3 py-1.5 text-xs disabled:opacity-40"
                >
                  Next
                </button>
                <button
                  type="button"
                  onClick={() => setStageFontSize((s) => Math.max(14, s - 2))}
                  className="rounded-lg border border-slate-700 bg-card px-2.5 py-1.5 text-xs"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setStageFontSize((s) => Math.min(40, s + 2))}
                  className="rounded-lg border border-slate-700 bg-card px-2.5 py-1.5 text-xs"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() => setAutoScroll((v) => !v)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    autoScroll ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 bg-card text-slate-200'
                  }`}
                >
                  {autoScroll ? 'Scrolling' : 'Auto-Scroll'}
                </button>
              </div>
            </div>

            <div
              ref={stageScrollRef}
              className="h-[62vh] overflow-y-auto rounded-2xl border border-slate-800 bg-black p-6"
            >
              {currentStageItem?.type === 'break' ? (
                <div className="flex h-full items-center justify-center text-2xl font-semibold text-amber-300">
                  ☕ {currentStageItem.label || 'Set Break'}
                </div>
              ) : currentStageSong ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <GuitarSVG type={currentStageSong.guitar} guitars={guitars} className="w-12 h-12 shrink-0" />
                    <h2 className="text-3xl font-bold text-white">{currentStageSong.title}</h2>
                    {currentStageSong.capo > 0 && (
                      <span className="rounded-lg border border-slate-700 bg-card px-2.5 py-1 text-xs font-semibold text-slate-200">
                        Capo {currentStageSong.capo}
                      </span>
                    )}
                    {formatTronicalBadge(currentStageSong) && (
                      <span
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          normalizeTronicalBank(currentStageSong.tronicalBank) === 'Red'
                            ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                            : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {formatTronicalBadge(currentStageSong)}
                      </span>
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
                      <PedalSVG meta={meta} active={cfg.active} />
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
          onClose={() => setEditingSong(null)}
          onSave={handleSaveSong}
          onZoomImage={setZoomImage}
          showToast={showToast}
        />
      )}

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
          onExport={(name) => {
            exportPayloadJson(name);
            setDataSourceMeta((prev) => ({
              ...prev,
              sourceType: 'export',
              fileName: sanitizeJsonFilename(name),
              pathLabel: prev.pathLabel === 'Browser localStorage' ? 'Downloads / Files' : prev.pathLabel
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

function SongEditorModal({ song, ampPresets, guitars, onClose, onSave, onZoomImage, showToast }) {
  const [form, setForm] = useState({
    ...song,
    guitar: normalizeGuitarName(song.guitar),
    capo: Number(song.capo) || 0,
    tronicalBank: normalizeTronicalBank(song.tronicalBank),
    tronicalSlot: normalizeTronicalSlot(song.tronicalSlot),
    comments: normalizeComments(song.comments),
    videos: normalizeVideos(song.videos)
  });
  const [fetchingLyrics, setFetchingLyrics] = useState(false);
  const [lyricsStatus, setLyricsStatus] = useState('');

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
        <div className="flex gap-2">
          <input
            type="number"
            value={form.bpm}
            onChange={(e) => setForm({ ...form, bpm: Number(e.target.value) || 120 })}
            placeholder="BPM"
            className="w-1/2 rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            min="1"
            max="5"
            value={form.confidence}
            onChange={(e) => setForm({ ...form, confidence: Number(e.target.value) || 3 })}
            placeholder="Confidence 1-5"
            className="w-1/2 rounded-xl border border-slate-700 bg-surface px-3 py-2 text-sm text-white"
          />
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
  return (
    <Modal title="Export JSON Backup" onClose={onClose} maxWidth="max-w-lg">
      <p className="text-xs text-slate-400">
        Browsers and iPadOS Safari cannot overwrite a picked file in place or restore its original folder path—save to your FretDeck folder in Files or Drive.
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
          Download JSON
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
