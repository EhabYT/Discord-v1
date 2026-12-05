import React, { useState, useEffect, useCallback } from 'react';
import {
  Play, Pause, SkipForward, Square, Shuffle, Repeat, Volume2, Search,
  Loader2, Music2, Trash2, Repeat1, Mic2, ScrollText, Sparkles, X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import api from '../api.js';

const FILTERS = ['bassboost', 'nightcore', 'vaporwave', 'lofi', '8d', 'treble'];
const LOOP_MODES = [
  { mode: 0, label: 'Off', icon: Repeat },
  { mode: 1, label: 'Track', icon: Repeat1 },
  { mode: 2, label: 'Queue', icon: Repeat },
];

export default function MusicController({ guild }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [volume, setVolume] = useState(50);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [actionPending, setActionPending] = useState('');
  const [voiceChannels, setVoiceChannels] = useState([]);
  const [voiceId, setVoiceId] = useState('');
  const [lyrics, setLyrics] = useState(null);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  const load = useCallback(async () => {
    if (!guild?.id) return;
    try {
      const d = await api.get(`/api/music/${guild.id}`);
      setData(d);
      if (d?.volume !== undefined) setVolume(d.volume);
    } catch {
      // Keep the last known state on transient poll failures (or a track
      // transition with no current track yet). Clearing here flickers a
      // playing session back to "Nothing is playing". Explicit idle states
      // (stop/track end) still arrive as successful empty payloads.
    }
    setLoading(false);
  }, [guild?.id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!guild?.id) return;
    api.get(`/api/music/${guild.id}/channels`).then((list) => {
      setVoiceChannels(list || []);
      const busy = (list || []).find((c) => c.members > 0);
      if (busy) setVoiceId((cur) => cur || busy.id);
    }).catch(() => {});
  }, [guild?.id]);
  // Poll continuously, not just while playing: otherwise playback started
  // from Discord (or another session) never appears and the page sits on
  // "Nothing is playing" forever. Idle polls are slower to save traffic.
  useEffect(() => {
    const t = setInterval(() => { load(); }, data?.current ? 3000 : 5000);
    return () => clearInterval(t);
  }, [data?.current, load]);

  const action = async (endpoint, body = {}, okMsg) => {
    setActionPending(endpoint);
    try {
      const res = await api.post(`/api/music/${guild.id}/${endpoint}`, body);
      if (okMsg) toast.success(okMsg);
      await load();
      return res;
    } catch (e) {
      toast.error(e.message || `Failed: ${endpoint}`);
    } finally {
      setActionPending('');
    }
    return null;
  };

  const doSearch = async () => {
    if (!search.trim()) return;
    setSearching(true);
    try {
      const r = await api.post(`/api/music/${guild.id}/search`, { query: search });
      setSearchResults(r.tracks || []);
      if (!(r.tracks || []).length) toast.info('No tracks found');
    } catch (e) {
      toast.error(e.message || 'Search failed');
    }
    setSearching(false);
  };

  const playTrack = async (url) => {
    const res = await action('play-remote', { url, channelId: voiceId || undefined }, 'Queued');
    if (res) { setSearchResults([]); setSearch(''); }
  };

  const loadLyrics = async () => {
    const q = data?.current ? `${data.current.title} ${data.current.author || ''}` : '';
    if (!q.trim()) return;
    setLyricsLoading(true);
    setLyricsOpen(true);
    try {
      const r = await api.get(`/api/music/${guild.id}/lyrics?query=${encodeURIComponent(q)}`);
      setLyrics(r);
    } catch (e) {
      setLyrics(null);
      toast.error(e.message || 'No lyrics found');
    }
    setLyricsLoading(false);
  };

  const removeAt = (index) => action('queue/remove', { index }, 'Removed from queue');

  if (!guild) return <div className="p-6 text-slate-600 dark:text-zinc-400 text-sm">Select a server first.</div>;

  const hasTrack = !!data?.current;
  const paused = !!data?.paused;
  const nextLoop = ((data?.repeatMode || 0) + 1) % 3;
  const LoopIcon = LOOP_MODES[data?.repeatMode || 0]?.icon || Repeat;

  return (
    <div className="page-shell-sm">
      <PageHeader
        icon={Music2}
        title="Music"
        crumb={guild.name}
        subtitle={data?.voiceChannel?.name ? `Playing in #${data.voiceChannel.name}` : `Playback and queue for ${guild.name}`}
        badge={hasTrack ? (paused ? 'Paused' : 'Playing') : 'Idle'}
        badgeColor={hasTrack ? (paused ? 'yellow' : 'green') : 'cyan'}
      />

      <div className="grid gap-4 items-start lg:grid-cols-5">
        <div className="lg:col-span-3 glass-panel mesh-glow p-5 min-w-0 relative overflow-hidden">
          {loading ? (
            <div className="flex items-center gap-3 h-20">
              <Loader2 size={18} className="animate-spin text-cyan-700 dark:text-cyan-200" />
              <span className="text-sm text-slate-600 dark:text-zinc-400">Loading player…</span>
            </div>
          ) : !hasTrack ? (
            <EmptyState
              icon={Music2}
              title="Nothing is playing"
              subtitle="Search below or use /play in Discord to start a track."
            />
          ) : (
            <>
              <div className="flex gap-4 mb-4">
                {data.current?.thumbnail && (
                  <span className="relative flex-shrink-0">
                    <span className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-cyan-400/30 to-indigo-400/20 blur-md opacity-70 pointer-events-none" aria-hidden="true" />
                    <img src={data.current.thumbnail} alt="" className="relative w-16 h-16 rounded-xl object-cover ring-1 ring-slate-300 dark:ring-white/15" />
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate tracking-tight">{data.current?.title}</p>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5 truncate">{data.current?.author}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${data.current?.source === 'spotify' ? 'bg-green-500/20 text-emerald-700 dark:text-green-400' : 'bg-red-500/20 text-red-700 dark:text-red-400'}`}>
                      {data.current?.source?.toUpperCase()}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-zinc-400 tabular-nums">{data.current?.position} / {data.current?.duration}</span>
                    {data.voiceChannel && (
                      <span className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center gap-1"><Mic2 size={10} aria-hidden="true" />{data.voiceChannel.name}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 mb-5 overflow-hidden">
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(data.current?.progress || 0)}
                  className={`h-full rounded-full bg-gradient-to-r from-cyan-400 via-cyan-500 to-blue-500 transition-[width] duration-1000 ease-linear ${paused ? 'opacity-50' : 'animate-pulse-cyan'}`}
                  style={{ width: `${data.current?.progress || 0}%` }}
                />
              </div>

              <div className="flex items-center justify-center gap-2 sm:gap-3">
                <button onClick={() => action('shuffle', {}, 'Queue shuffled')} title="Shuffle" aria-label="Shuffle queue"
                  className={`min-w-[40px] min-h-[40px] p-2 rounded-lg transition-all flex items-center justify-center ${actionPending === 'shuffle' ? 'text-cyan-700 dark:text-cyan-300' : 'text-slate-600 dark:text-zinc-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-500/10'}`}>
                  <Shuffle size={16} aria-hidden="true" />
                </button>
                <button onClick={() => action('skip', {}, 'Skipped')} title="Skip" aria-label="Skip track"
                  className={`min-w-[44px] min-h-[44px] p-2.5 rounded-xl transition-all flex items-center justify-center ${actionPending === 'skip' ? 'text-cyan-700 dark:text-cyan-300 bg-cyan-500/20' : 'text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/10'}`}>
                  <SkipForward size={18} aria-hidden="true" />
                </button>
                <button
                  onClick={() => action('pause', {}, paused ? 'Resumed' : 'Paused')}
                  title={paused ? 'Resume' : 'Pause'}
                  aria-label={paused ? 'Resume playback' : 'Pause playback'}
                  className="min-w-[52px] min-h-[52px] p-3.5 rounded-full bg-gradient-to-br from-cyan-200 via-cyan-300 to-sky-400 hover:from-cyan-100 hover:to-sky-300 text-black flex items-center justify-center transition-all shadow-[0_0_32px_rgba(34,211,238,0.4)] hover:shadow-[0_0_44px_rgba(34,211,238,0.55)] active:scale-95"
                >
                  {actionPending === 'pause' ? <Loader2 size={20} className="animate-spin" aria-hidden="true" /> : paused ? <Play size={20} aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}
                </button>
                <button onClick={() => action('stop', {}, 'Stopped')} title="Stop" aria-label="Stop playback"
                  className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-500/10 transition-all flex items-center justify-center">
                  <Square size={18} aria-hidden="true" />
                </button>
                <button
                  onClick={() => action('loop', { mode: nextLoop }, `Loop: ${LOOP_MODES[nextLoop].label}`)}
                  title={`Loop: ${LOOP_MODES[data?.repeatMode || 0]?.label || 'Off'}`}
                  aria-label={`Loop mode: ${LOOP_MODES[data?.repeatMode || 0]?.label || 'Off'}. Activate to switch.`}
                  aria-pressed={(data?.repeatMode || 0) > 0}
                  className={`min-w-[40px] min-h-[40px] p-2 rounded-lg transition-all flex items-center justify-center ${(data?.repeatMode || 0) > 0 ? 'text-cyan-700 dark:text-cyan-300 bg-cyan-500/10' : 'text-slate-600 dark:text-zinc-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-500/10'}`}
                >
                  <LoopIcon size={16} aria-hidden="true" />
                </button>
                <button
                  onClick={() => action('autoplay', { enabled: data?.repeatMode !== 3 }, data?.repeatMode === 3 ? 'Autoplay off' : 'Autoplay on')}
                  title="Autoplay similar tracks"
                  aria-label={data?.repeatMode === 3 ? 'Turn autoplay off' : 'Turn autoplay on'}
                  aria-pressed={data?.repeatMode === 3}
                  className={`min-w-[40px] min-h-[40px] p-2 rounded-lg transition-all flex items-center justify-center ${data?.repeatMode === 3 ? 'text-cyan-700 dark:text-cyan-300 bg-cyan-500/10' : 'text-slate-600 dark:text-zinc-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-500/10'}`}
                >
                  <Sparkles size={16} aria-hidden="true" />
                </button>
                <button
                  onClick={loadLyrics}
                  title="Lyrics"
                  aria-label="Show lyrics"
                  className="min-w-[40px] min-h-[40px] p-2 rounded-lg text-slate-600 dark:text-zinc-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-500/10 transition-all flex items-center justify-center"
                >
                  <ScrollText size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-3 mt-4">
                <Volume2 size={14} className="text-slate-500 dark:text-zinc-400 flex-shrink-0" aria-hidden="true" />
                <input
                  type="range" min="0" max="100" value={volume} aria-label={`Volume, ${volume} percent`}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  onMouseUp={() => action('volume', { volume })}
                  onTouchEnd={() => action('volume', { volume })}
                  onBlur={() => action('volume', { volume })}
                  onKeyUp={(e) => { if (e.key.startsWith('Arrow')) action('volume', { volume }); }}
                  className="eb-range flex-1"
                />
                <span className="text-xs text-slate-700 dark:text-zinc-300 w-10 text-right tabular-nums" aria-hidden="true">{volume}%</span>
              </div>
            </>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4 lg:sticky lg:top-4 self-start w-full min-w-0">
          <div className="cyber-card p-4">
            <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300 uppercase tracking-wide mb-3">Audio Filters</p>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => action('filters', { filter: f })}
                  aria-pressed={!!data?.filters?.includes(f)}
                  className={`text-xs px-3 py-2 min-h-[36px] rounded-full border transition-all capitalize ${
                    data?.filters?.includes(f)
                      ? 'bg-cyan-500/15 dark:bg-cyan-500/20 border-cyan-500/45 dark:border-cyan-500/50 text-cyan-700 dark:text-cyan-300 shadow-[0_0_8px_rgba(0,255,255,0.2)]'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:border-cyan-500/35 hover:text-slate-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="cyber-card p-4 flex-1">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300 uppercase tracking-wide">
                Queue {data?.queue?.length ? `(${data.queue.length})` : ''}
              </p>
              {data?.queue?.length > 0 && (
                <button onClick={() => action('clear', {}, 'Queue cleared')} className="min-h-[32px] px-2 text-[11px] font-medium text-red-600 dark:text-red-300 hover:text-red-700 dark:hover:text-red-200 flex items-center gap-1">
                  <Trash2 size={11} aria-hidden="true" /> Clear
                </button>
              )}
            </div>
            {!data?.queue?.length ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400 text-center py-4">Queue is empty</p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {data.queue.map((t, i) => (
                  <div key={`${t.title}-${i}`} className="flex items-center gap-2 py-1.5 group">
                    <span className="text-[10px] text-slate-500 dark:text-zinc-500 w-5 text-right flex-shrink-0 tabular-nums" aria-hidden="true">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-800 dark:text-zinc-200 truncate">{t.title}</p>
                      <p className="text-[10px] text-slate-500 dark:text-zinc-500 truncate">{t.author}</p>
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-zinc-500 flex-shrink-0 tabular-nums">{t.duration}</span>
                    <button
                      onClick={() => removeAt(t.index ?? i)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-500/10 transition-all flex-shrink-0 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 lg:focus-within:opacity-100"
                      title={`Remove ${t.title}`}
                      aria-label={`Remove ${t.title} from queue`}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="cyber-card p-4 mt-4">
        <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300 uppercase tracking-wide mb-3">Search & Play</p>
        <div className="flex gap-2 flex-wrap">
          <select value={voiceId} onChange={(e) => setVoiceId(e.target.value)} aria-label="Voice channel for playback" className="cyber-select text-xs w-full sm:w-52">
            <option value="">— Auto voice channel —</option>
            {voiceChannels.map((c) => (
              <option key={c.id} value={c.id}>#{c.name}{c.members ? ` · ${c.members}` : ''}</option>
            ))}
          </select>
          <input
            type="text" placeholder="Search YouTube, Spotify..." aria-label="Search YouTube or Spotify for music"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && doSearch()}
            className="cyber-input flex-1 min-w-[12rem]"
          />
          <button onClick={doSearch} disabled={searching} className="cyber-button-solid flex-shrink-0 flex items-center gap-1.5">
            {searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            Search
          </button>
        </div>
        {searchResults.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {searchResults.map((t, i) => (
              <button
                key={i}
                onClick={() => playTrack(t.url)}
                aria-label={`Play ${t.title} by ${t.author}`}
                className="w-full flex items-center gap-3 px-3 py-2.5 min-h-[52px] rounded-lg bg-slate-900/[0.04] dark:bg-white/5 hover:bg-cyan-500/10 hover:border-cyan-500/30 border border-transparent text-left transition-all group"
              >
                {t.thumbnail && <img src={t.thumbnail} alt="" className="w-8 h-8 rounded object-cover flex-shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-800 dark:text-zinc-200 truncate group-hover:text-slate-900 dark:group-hover:text-white">{t.title}</p>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-500 truncate">{t.author} · {t.duration}</p>
                </div>
                <Play size={12} className="text-cyan-700 dark:text-cyan-300 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100 flex-shrink-0 transition-opacity" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>

      {lyricsOpen && (
        <div className="cyber-card p-4 mt-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300 uppercase tracking-wide">
              Lyrics {lyrics?.title ? `· ${lyrics.title}` : ''}
            </p>
            <button onClick={() => setLyricsOpen(false)} className="cyber-icon-button" aria-label="Close lyrics">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          {lyricsLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-400 py-6 justify-center" role="status" aria-label="Fetching lyrics">
              <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Fetching lyrics…
            </div>
          ) : lyrics?.lyrics ? (
            <pre className="text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed font-sans" aria-label={lyrics?.title ? `Lyrics for ${lyrics.title}` : 'Lyrics'}>
              {lyrics.lyrics}
            </pre>
          ) : (
            <p className="text-xs text-slate-500 dark:text-zinc-500 text-center py-6">No lyrics found for this track.</p>
          )}
        </div>
      )}
    </div>
  );
}
