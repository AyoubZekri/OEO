import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

/** Bars of a voice message's waveform (one per part of it) */
export const WAVE_BARS = 36;
const BARS = WAVE_BARS;

const clock = (s: number) => {
  const t = Number.isFinite(s) ? Math.max(0, Math.floor(s)) : 0;
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

/** A recording's own shape, when it can be read: the loudest of each part, 0..1 (null: not readable) */
const waveOf = async (src: string): Promise<{ peaks: number[]; length: number } | null> => {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  try {
    const data = await (await fetch(src)).arrayBuffer();
    const buf = await ctx.decodeAudioData(data);
    const ch = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(ch.length / BARS));
    const peaks = Array.from({ length: BARS }, (_, i) => {
      let max = 0;
      for (let j = i * step; j < Math.min((i + 1) * step, ch.length); j++) max = Math.max(max, Math.abs(ch[j]));
      return max;
    });
    const top = Math.max(...peaks, 0.01);
    return { peaks: peaks.map(p => p / top), length: buf.duration };
  } catch {
    return null;
  } finally {
    ctx.close().catch(() => undefined);
  }
};

/** A saved waveform in BARS bars (more: the loudest of each part; fewer: stretched) */
const fit = (w: number[]) => Array.from({ length: BARS }, (_, i) => {
  const from = Math.floor((i * w.length) / BARS);
  const to = Math.max(from + 1, Math.floor(((i + 1) * w.length) / BARS));
  return Math.max(...w.slice(from, to), 0);
});

/** A shape that looks like speech when the real one cannot be read (the same for the same recording) */
const fallbackWave = (src: string) => {
  let h = 0;
  for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
  return Array.from({ length: BARS }, (_, i) => {
    h = (h * 1103515245 + 12345) | 0;
    return 0.25 + (((h >>> 8) % 1000) / 1000) * 0.75 * (0.6 + 0.4 * Math.sin(i / 3));
  });
};

/**
 * A voice message, as in Telegram: a round play / pause button, the recording's own waveform (the played part
 * filled; a tap on it goes there) and its time under it — what is left while it plays, its length otherwise
 */
export const ChatVoice: React.FC<{ src: string; wave?: number[] | null }> = ({ src, wave: saved }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(0);
  const [peaks, setPeaks] = useState<number[] | null>(null);
  const fallback = useMemo(() => fallbackWave(src), [src]);

  // Its waveform: the one saved when it was recorded, otherwise read from the recording itself
  const kept = useMemo(() => (saved?.length ? fit(saved) : null), [saved]);
  useEffect(() => {
    let live = true;
    waveOf(src).then(w => {
      if (!live || !w) return;
      if (!kept) setPeaks(w.peaks);
      if (Number.isFinite(w.length) && w.length > 0) setLength(w.length);
    });
    return () => { live = false; };
  }, [src, kept]);

  // Its progress drawn smoothly while it plays
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      if (audio.current) setAt(audio.current.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      // One voice message at a time
      document.querySelectorAll('audio').forEach(x => { if (x !== a) x.pause(); });
      a.play().catch(() => setPlaying(false));
    } else a.pause();
  };

  const onMeta = () => {
    const a = audio.current;
    if (a && Number.isFinite(a.duration) && a.duration > 0) setLength(a.duration);
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const a = audio.current;
    if (!a || !length) return;
    const box = e.currentTarget.getBoundingClientRect();
    const part = (box.right - e.clientX) / box.width;
    a.currentTime = Math.min(Math.max(part, 0), 1) * length;
    setAt(a.currentTime);
  };

  const done = length ? Math.min(at / length, 1) : 0;
  const wave = kept || peaks || fallback;

  return (
    <div className={`tg-voice ${playing ? 'playing' : ''}`}>
      <button type="button" className="tg-voice-btn" onClick={toggle} aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل الرسالة الصوتية'}>
        {playing ? <Pause size={20} fill="currentColor" strokeWidth={0} /> : <Play size={20} fill="currentColor" strokeWidth={0} />}
      </button>
      <div className="tg-voice-body">
        <div className="tg-voice-wave" onClick={seek} role="slider" aria-label="موضع التسجيل" aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(at)}>
          {wave.map((p, i) => (
            <span key={i} className={(i + 0.5) / BARS <= done ? 'on' : ''} style={{ height: `${Math.max(12, Math.round(p * 100))}%` }} />
          ))}
        </div>
        <span className="tg-voice-time" dir="ltr">{clock(playing || at ? Math.max(length - at, 0) : length)}</span>
      </div>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={onMeta}
        onDurationChange={onMeta}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setAt(0); }}
      />
    </div>
  );
};
