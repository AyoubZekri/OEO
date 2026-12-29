import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock, ClipboardList, MessagesSquare, Send, Loader2, AlertCircle, CheckCircle2, UserRound, FileText, ArrowLeftRight, Clock, ExternalLink, Mic, Check, CheckCheck, RotateCcw,
  Pencil, Trash2, X, Copy, Lock, ChevronUp, ChevronLeft,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { ChatVoice, WAVE_BARS } from './ChatVoice';
import { confirmDelete } from '../../../shared/confirmDelete';
import { showAlert } from '../../../shared/appDialog';
import { SidePanel } from '../../../shared/SidePanel';
import { VoicePlayer } from './VoicePlayer';
import { initials, parseDate } from '../../../shared/dates';
import { useTaskChat } from '../useTasks';
import {
  dateText, dueText, EVENT_LINK, eventLink, isOpen, KIND_META, kindOf, NATURE_META, SET_STATUSES, shownStatus, sourceMeta, STATUS_META, STATUSES, type Task, type TaskMessage, type TaskStatus,
} from '../taskUtils';

/**
 * A task, to read only (its actions are in the ⋮ menu of its row): a head in its kind's colour (urgent red, appointment
 * orange, normal white) with its kind, title, status and nature; the deadline and what is left (only
 * when it has one); who does it and who gave it; then its recording and details — one block.
 * withEvent (management): an appointment's task opens its event («عرض المباراة»…).
 * onChat: its conversation in a box of its own (the last message; new ones glow and say how many), opened from it.
 */
export const TaskDetails: React.FC<{ task: Task; mobile: boolean; onClose: () => void; withEvent?: boolean; /** No longer shown inside (the chat has its own button on the row) */ onChat?: () => void; /** «تعديل» beside «إغلاق» */ onEdit?: () => void; layer?: 1 | 2 | 3 }> = ({
  task: t, mobile, onClose, withEvent, onEdit, layer,
}) => {
  const navigate = useNavigate();
  // Its status: none for a new one (on time)
  const s = shownStatus(t);
  const src = sourceMeta(t);
  const kind = kindOf(t);
  const meta = KIND_META[kind];
  const nature = NATURE_META[t.nature];
  const late = t.overdue && isOpen(t);
  const live = t.kind === 'urgent' && isOpen(t);

  const mineAlone = !!t.appointment && !!t.own;

  const people = [
    { label: 'المكلّف', name: t.assignee?.name || '—' },
    { label: 'أسندها', name: t.created_by || 'النظام' },
  ];

  return (
    <SidePanel
      mobile={mobile}
      // A «موعد توقيتي», or one opened over another window: a dialog on phones too
      sheet={!!t.appointment || !!layer}
      layer={layer}
      icon={t.appointment ? CalendarClock : ClipboardList}
      title={t.appointment ? 'موعد توقيتي' : 'تفاصيل المهمة'}
      onClose={onClose}
      footer={mobile && !onEdit ? undefined : (
        <div className="tk-actions">
          {onEdit && <button type="button" className={`tk-btn primary ${mobile ? 'block' : ''}`} onClick={onEdit}><Pencil size={16} />تعديل</button>}
          {!mobile && <button type="button" className="btn-cancel tk-dlg-btn tk-actions-side" onClick={onClose}>إغلاق</button>}
        </div>
      )}
    >
      <div className="tsk-d">
        <section className={`tsk-d-hero kind-${kind} ${live ? 'live' : ''}`}>
          <div className="tsk-d-hero-top">
            <span className="tsk-d-pill">{live && <span className="tsk-live" aria-hidden="true" />}<meta.icon size={13} />{meta.label}</span>
            {s && <span className={`tsk-d-pill status tone-${s.tone}`}><s.icon size={13} />{s.label}</span>}
          </div>
          <h2 className={t.title.length > 150 ? 'long' : ''}>{t.title}</h2>
          <div className="tsk-d-hero-foot">
            <span><nature.icon size={14} />{nature.label}</span>
            {t.event_label && <span><src.icon size={14} />{t.event_label}</span>}
          </div>
          {withEvent && t.event && (
            <button type="button" className="tsk-d-event" onClick={() => navigate(eventLink(t.event!))}>
              <ExternalLink size={14} />{EVENT_LINK[t.event.type].open}
            </button>
          )}
          <span className="tsk-d-hero-mark" aria-hidden="true"><meta.icon size={88} strokeWidth={1.4} /></span>
        </section>

        {/* One block: the deadline with its date beside the assignee, who gave it, then the recording and the details */}
        <section className="tsk-d-block">
          <div className="tsk-d-pair">
            <div className={`tsk-d-cell ${late ? 'late' : ''}`}>
              <span className="tsk-d-cell-icon">{late ? <AlertCircle size={18} /> : <Clock size={18} />}</span>
              <span>
                <small>{t.appointment ? 'الموعد' : 'آخر أجل'}</small>
                <strong>{t.due_at ? dueText(t) : 'بلا أجل'}</strong>
                {t.due_at && <em dir="ltr">{dateText(t.due_at)}</em>}
              </span>
            </div>
            {/* My own «موعد توقيتي»: no one else is in it */}
            {!mineAlone && (
              <div className="tsk-d-cell">
                <span className="tsk-d-avatar">{people[0].name === '—' ? <UserRound size={18} /> : initials(people[0].name)}</span>
                <span>
                  <small>{people[0].label}</small>
                  <strong>{people[0].name}</strong>
                </span>
              </div>
            )}
          </div>
          {!mineAlone && (
            <div className="tsk-d-row">
              <small>{people[1].label}</small>
              <strong>{people[1].name}</strong>
            </div>
          )}
          {t.audio_url && (
            <div className="tsk-d-part">
              <h4><Mic size={15} />التسجيل</h4>
              <VoicePlayer src={t.audio_url} />
            </div>
          )}
          {t.details && (
            <div className="tsk-d-part">
              <h4><FileText size={15} />التفاصيل</h4>
              <p className="tsk-d-text">{t.details}</p>
            </div>
          )}
        </section>

      </div>
    </SidePanel>
  );
};

/** The management changes a task's status (⋮ menu): done or cancelled, no reason asked («late» comes on its own) */
export const TaskStatusDialog: React.FC<{ task: Task; mobile: boolean; onSave: (s: TaskStatus, note: string) => Promise<void>; onClose: () => void }> = ({ task, mobile, onSave, onClose }) => {
  const [picked, setPicked] = useState<TaskStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    if (!picked) return setError('اختر الحالة');
    setBusy(true);
    setError('');
    try {
      await onSave(picked, '');
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <SidePanel
      mobile={mobile}
      sheet
      size="sm"
      layer={2}
      icon={ArrowLeftRight}
      title="تغيير الحالة"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="tk-btn ghost" onClick={onClose} disabled={busy}>إلغاء</button>
          <button type="button" className="tk-btn primary" onClick={confirm} disabled={busy || !picked}>
            {busy ? <Loader2 size={16} className="tk-spin" /> : <CheckCircle2 size={16} />}حفظ
          </button>
        </>
      )}
    >
      <div className="tsk-status-list">
        {/* Only done or cancelled (and its current one, when it is another but «new») */}
        {STATUSES.filter(st => SET_STATUSES.includes(st) || (st === task.status && st !== 'new')).map(st => {
          const meta = STATUS_META[st];
          const current = task.status === st;
          return (
            <button
              key={st}
              type="button"
              className={`tone-${meta.tone} st-${st} ${picked === st ? 'on' : ''}`}
              disabled={current || busy}
              onClick={() => { setPicked(st); setError(''); }}
            >
              <span className="tsk-status-icon"><meta.icon size={17} /></span>
              <strong>{meta.label}</strong>
              {current && <em>الحالية</em>}
            </button>
          );
        })}
      </div>
      {error && <p className="tk-error"><AlertCircle size={15} />{error}</p>}
    </SidePanel>
  );
};

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date | null) => (d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : '');
/** «اليوم», «أمس», or «الخميس 22 أكتوبر» */
const dayLabel = (d: Date) => {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return 'اليوم';
  if (dayKey(d) === dayKey(yesterday)) return 'أمس';
  return new Intl.DateTimeFormat('ar-DZ', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
};
const timeText = (d: Date | null) => (d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '');


/** m:ss */
const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * A voice message from the microphone: start, its seconds and its loudness (0..1, for the pulsing button) while it
 * records, then stop (its recording) or cancel
 */
const useVoiceRecorder = () => {
  const supported = typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef(0);
  const meter = useRef<{ ctx: AudioContext; frame: number } | null>(null);
  // Every loudness measured (about 20 a second): its waveform; the latest ones are the live wave
  const levels = useRef<number[]>([]);
  const [live, setLive] = useState<number[]>([]);

  const stopMeter = () => {
    if (!meter.current) return;
    cancelAnimationFrame(meter.current.frame);
    meter.current.ctx.close().catch(() => undefined);
    meter.current = null;
  };
  const end = () => {
    window.clearInterval(timer.current);
    stopMeter();
    setRecording(false);
    setSeconds(0);
    setLevel(0);
    setLive([]);
  };
  // Closed while recording: the microphone let go
  useEffect(() => () => {
    window.clearInterval(timer.current);
    stopMeter();
    const r = rec.current;
    if (r && r.state !== 'inactive') { r.ondataavailable = null; r.onstop = null; r.stop(); }
    r?.stream.getTracks().forEach(t => t.stop());
  }, []);

  // Each start / stop / cancel: a start whose microphone answers after it was stopped or cancelled lets it go
  const gen = useRef(0);

  const start = async () => {
    const mine = ++gen.current;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    if (mine !== gen.current) {
      stream.getTracks().forEach(t => t.stop());
      return;
    }
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(x => MediaRecorder.isTypeSupported(x));
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    chunks.current = [];
    levels.current = [];
    r.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data); };
    r.start();
    rec.current = r;
    setRecording(true);
    setSeconds(0);
    timer.current = window.setInterval(() => setSeconds(n => n + 1), 1000);
    // How loud it is now: the button's ring grows with the voice
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let last = 0;
      const tick = (now: number) => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += ((v - 128) / 128) ** 2;
        const lvl = Math.min(1, Math.sqrt(sum / data.length) * 4);
        setLevel(lvl);
        if (now - last >= 50) {
          last = now;
          levels.current.push(lvl);
          setLive(levels.current.slice(-LIVE_BARS));
        }
        if (meter.current) meter.current.frame = requestAnimationFrame(tick);
      };
      meter.current = { ctx, frame: requestAnimationFrame(tick) };
    } catch {
      // No meter: the ring just breathes
    }
  };

  /** Stopped: its recording and its waveform (nothing heard: none) */
  const stop = () => new Promise<{ audio: Blob; wave: number[] } | null>(resolve => {
    gen.current++;
    const r = rec.current;
    const wave = waveFrom(levels.current);
    end();
    if (!r || r.state === 'inactive') return resolve(null);
    r.onstop = () => {
      r.stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' });
      rec.current = null;
      resolve(blob.size ? { audio: blob, wave } : null);
    };
    r.stop();
  });

  const cancel = () => {
    gen.current++;
    const r = rec.current;
    end();
    rec.current = null;
    if (r && r.state !== 'inactive') { r.ondataavailable = null; r.onstop = () => r.stream.getTracks().forEach(t => t.stop()); r.stop(); }
  };

  return { supported, recording, seconds, level, live, start, stop, cancel };
};

/** Bars of the live wave while recording */
const LIVE_BARS = 44;

/** All the loudness measured, in WAVE_BARS parts (the loudest of each), scaled so the loudest is 1 */
const waveFrom = (levels: number[]) => {
  if (!levels.length) return [];
  const peaks = Array.from({ length: WAVE_BARS }, (_, i) => {
    const from = Math.floor((i * levels.length) / WAVE_BARS);
    const to = Math.max(from + 1, Math.floor(((i + 1) * levels.length) / WAVE_BARS));
    return Math.max(...levels.slice(from, to), 0);
  });
  const top = Math.max(...peaks, 0.01);
  return peaks.map(p => Math.round((p / top) * 100) / 100);
};

/** A message's menu, as in Telegram: a card by the message (above or under it, as there is room) over a dim screen */
type MessageMenu = {
  m: TaskMessage;
  x: number;
  y: number;
  up: boolean;
  /** The message as it is on screen, drawn sharp over the blurred chat; and its row's classes (its side, its tail) */
  clone: HTMLElement;
  row: string;
  rect: { top: number; left: number; width: number };
  /** When it opened: the finger lifted from a long press does not close it */
  opened: number;
};
/** A long press (a finger): how long */
const LONG_PRESS = 420;

/**
 * A task's conversation, its messages only (no status changes): by day — mine in orange, the others' in white cards
 * (one name and avatar for a run of messages) — and the message box. As in Telegram: a tap on a message opens its menu
 * (copy; one's own: edit, delete), editing shows a bar over the box with the message being changed, and with nothing
 * written the microphone records a voice message (its time, a blinking dot, cancel, and a send button that pulses with
 * the voice); a voice message plays with its waveform.
 */
export const TaskChatDialog: React.FC<{ task: Task; mobile: boolean; onTask: (t: Task) => void; onClose: () => void }> = ({ task, mobile, onTask, onClose }) => {
  const { messages, loading, send, sendVoice, editMessage, deleteMessage, retry, seenTs } = useTaskChat(task.id, onTask);
  const [menu, setMenu] = useState<MessageMenu | null>(null);
  const [editing, setEditing] = useState<TaskMessage | null>(null);
  // A short note at the bottom (copied; hold the microphone…)
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef(0);
  const note = (t: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  };
  // A finger held on a message: its menu once it is held long enough (moved: a scroll, not a press)
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const clearPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };
  // The microphone held, as in Telegram: slid towards the start it cancels, slid up it locks (recording on alone)
  const [hold, setHold] = useState<{ dx: number; dy: number; locked: boolean } | null>(null);
  const holdRef = useRef<{ x: number; y: number; at: number; rtl: boolean; locked: boolean; done: boolean; sendOnUp?: boolean } | null>(null);
  const voice = useVoiceRecorder();
  // Only the messages: the status changes are not shown here
  const talk = messages.filter(m => !m.status);
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [talk.length]);

  // The box grows with the text, up to a few lines
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    // scrollHeight leaves out the border: without it the box is short and shows a scrollbar
    const full = el.scrollHeight + el.offsetHeight - el.clientHeight;
    el.style.height = `${Math.min(full, 140)}px`;
    el.style.overflowY = full > 140 ? 'auto' : 'hidden';
  }, [text]);

  // The menu closes with Escape, or when the conversation scrolls
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (!(e instanceof KeyboardEvent) || e.key === 'Escape') setMenu(null); };
    window.addEventListener('keydown', close);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('keydown', close);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', close, true);
    };
  }, [menu]);

  // Sent at once (it shows with a clock, then its ticks): the box is free for the next one; editing: its new text
  const submit = () => {
    if (!text.trim()) return;
    if (editing) {
      if (text.trim() !== editing.body) editMessage(editing, text.trim());
      setEditing(null);
    } else send(text.trim());
    setText('');
    box.current?.focus();
  };
  const openMenu = (el: HTMLElement, m: TaskMessage) => {
    clearPress();
    const r = el.getBoundingClientRect();
    // Under the message when there is room, above it otherwise; on its own side
    const up = window.innerHeight - r.bottom < 190;
    const width = 200;
    const x = Math.min(Math.max(m.mine ? r.left : r.right - width, 8), window.innerWidth - width - 8);
    const clone = el.cloneNode(true) as HTMLElement;
    clone.classList.remove('picked', 'actionable');
    clone.querySelectorAll('audio').forEach(a => a.remove());
    setMenu({
      m, x, y: up ? r.top - 8 : r.bottom + 8, up, clone,
      row: el.parentElement?.className || 'tsk-msg', rect: { top: r.top, left: r.left, width: r.width }, opened: Date.now(),
    });
    navigator.vibrate?.(12);
  };
  const closeMenu = () => {
    if (menu && Date.now() - menu.opened < 450) return;
    setMenu(null);
  };
  const startEdit = (m: TaskMessage) => {
    setMenu(null);
    setEditing(m);
    setText(m.body || '');
    requestAnimationFrame(() => {
      const el = box.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };
  const cancelEdit = () => { setEditing(null); setText(''); };
  const copy = (m: TaskMessage) => {
    setMenu(null);
    navigator.clipboard?.writeText(m.body || '').then(() => note('تم نسخ النص')).catch(() => undefined);
  };
  const remove = async (m: TaskMessage) => {
    setMenu(null);
    if (await confirmDelete('حذف الرسالة؟')) deleteMessage(m);
  };
  // The voice message: recorded, then sent at once
  const sendRecorded = async () => {
    const done = await voice.stop();
    if (done) sendVoice(done.audio, done.wave);
  };

  // The microphone, as in Telegram: pressed it records, let go it sends; slid towards the start it cancels, slid up it
  // locks (then the button sends); a short tap only says to hold it
  const endHold = () => { holdRef.current = null; setHold(null); };
  const micDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const h = holdRef.current;
    // Locked: this press sends, once it is let go
    if (h?.locked) { h.sendOnUp = true; return; }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* no such pointer (a synthetic one): it still works without */ }
    holdRef.current = { x: e.clientX, y: e.clientY, at: Date.now(), rtl: getComputedStyle(e.currentTarget).direction === 'rtl', locked: false, done: false };
    setHold({ dx: 0, dy: 0, locked: false });
    navigator.vibrate?.(10);
    voice.start().catch(() => {
      endHold();
      showAlert('تعذر الوصول إلى الميكروفون');
    });
  };
  const micMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const h = holdRef.current;
    if (!h || h.locked || h.done) return;
    const dx = e.clientX - h.x;
    const dy = e.clientY - h.y;
    // Towards the start of the line: the right in Arabic
    const toCancel = h.rtl ? dx : -dx;
    if (toCancel > 120) {
      h.done = true;
      voice.cancel();
      endHold();
      navigator.vibrate?.(20);
      return;
    }
    if (dy < -80) {
      h.locked = true;
      setHold({ dx: 0, dy: 0, locked: true });
      navigator.vibrate?.(10);
      return;
    }
    setHold({ dx: h.rtl ? Math.max(0, dx) : Math.min(0, dx), dy: Math.min(0, dy), locked: false });
  };
  const micUp = () => {
    const h = holdRef.current;
    if (!h || h.done) return;
    if (h.locked) {
      if (!h.sendOnUp) return;
      endHold();
      sendRecorded();
      return;
    }
    h.done = true;
    endHold();
    if (Date.now() - h.at < 350) {
      voice.cancel();
      note('اضغط مع الاستمرار لتسجيل رسالة صوتية');
      return;
    }
    sendRecorded();
  };
  const micCancel = () => {
    if (holdRef.current?.locked) return;
    voice.cancel();
    endHold();
  };
  const recordingNow = Boolean(hold) || voice.recording;

  return (
    <SidePanel
      mobile={mobile}
      layer={2}
      icon={MessagesSquare}
      title="المحادثة"
      className="tg-chat-panel"
      onClose={onClose}
      footer={(
        <div className={`tsk-chat-input-wrap tg-footer ${recordingNow ? 'recording' : ''}`}>
          {editing && !recordingNow && (
            /* Editing, as in Telegram: the pencil, a line, «تعديل» and the message as it was, and ✕ */
            <div className="tg-edit-bar">
              <Pencil size={18} className="tg-edit-icon" />
              <div className="tg-edit-text">
                <b>تعديل</b>
                <span>{editing.body}</span>
              </div>
              <button type="button" onClick={cancelEdit} aria-label="إلغاء التعديل"><X size={18} /></button>
            </div>
          )}
          <div className="tsk-chat-input">
            {recordingNow ? (
              /* Recording: a blinking dot and its time; held: «اسحب للإلغاء» following the finger; locked: its live wave and «إلغاء» */
              <div className="tg-rec-bar">
                <span className="tg-rec-time" dir="ltr"><i aria-hidden="true" />{clockText(voice.seconds)}</span>
                {hold?.locked ? (
                  <>
                    <div className="tg-rec-wave" aria-hidden="true">
                      {Array.from({ length: LIVE_BARS }, (_, i) => {
                        const v = voice.live[voice.live.length - 1 - i];
                        return <span key={i} style={{ height: `${v === undefined ? 8 : Math.max(10, Math.round(v * 100))}%` }} className={v === undefined ? 'idle' : ''} />;
                      })}
                    </div>
                    <button type="button" className="tg-rec-cancel" onClick={() => { voice.cancel(); endHold(); }}>إلغاء</button>
                  </>
                ) : (
                  <span
                    className="tg-slide"
                    style={{ transform: `translateX(${(hold?.dx ?? 0) * 0.6}px)`, opacity: Math.max(0.15, 1 - Math.abs(hold?.dx ?? 0) / 130) }}
                  >
                    <ChevronLeft size={18} />اسحب للإلغاء
                  </span>
                )}
              </div>
            ) : (
              <textarea
                ref={box}
                rows={1}
                value={text}
                maxLength={3000}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } if (e.key === 'Escape' && editing) cancelEdit(); }}
                placeholder="رسالة"
              />
            )}
            {/* Nothing written: the microphone, held to record; otherwise send (editing: save) */}
            {!text.trim() && !editing && voice.supported ? (
              <span className="tg-mic-wrap">
                {hold && !hold.locked && (
                  <span className="tg-lock" style={{ transform: `translateY(${Math.max(hold.dy, -60)}px)` }} aria-hidden="true">
                    <Lock size={16} /><ChevronUp size={14} />
                  </span>
                )}
                <button
                  type="button"
                  className={`tg-mic ${hold ? 'holding' : ''} ${hold?.locked ? 'locked' : ''}`}
                  onPointerDown={micDown}
                  onPointerMove={micMove}
                  onPointerUp={micUp}
                  onPointerCancel={micCancel}
                  onContextMenu={e => e.preventDefault()}
                  aria-label={hold?.locked ? 'إرسال الرسالة الصوتية' : 'اضغط مع الاستمرار لتسجيل رسالة صوتية'}
                  style={{
                    '--lvl': voice.level,
                    transform: hold && !hold.locked ? `translate(${hold.dx}px, ${hold.dy}px)` : undefined,
                  } as React.CSSProperties}
                >
                  {hold && <span className="tg-rec-ring" aria-hidden="true" />}
                  {hold?.locked ? <Send size={22} /> : <Mic size={hold ? 26 : 22} />}
                </button>
              </span>
            ) : (
              <button type="button" className="tg-send" onClick={submit} disabled={!text.trim()} aria-label={editing ? 'حفظ التعديل' : 'إرسال'}>
                {editing ? <Check size={22} strokeWidth={2.6} /> : <Send size={22} />}
              </button>
            )}
          </div>
        </div>
      )}
    >
      <div className="tsk-chat">
        {loading && !talk.length ? (
          <p className="tsk-chat-empty"><Loader2 size={22} className="tk-spin" />جاري التحميل...</p>
        ) : talk.length === 0 ? (
          <div className="tsk-chat-empty">
            <span><MessagesSquare size={28} /></span>
            <strong>لا توجد رسائل بعد</strong>
            <small>اكتب أول رسالة لبدء المحادثة</small>
          </div>
        ) : talk.map((m, i) => {
          const at = parseDate(m.at);
          const prev = talk[i - 1];
          const prevAt = prev ? parseDate(prev.at) : null;
          const newDay = at && dayKey(at) !== dayKey(prevAt);
          // A run of messages from the same person: the name and avatar on the first one only
          const first = newDay || !prev || prev.by !== m.by || prev.mine !== m.mine;
          // The run's last message: Telegram's tail, at its bottom
          const next = talk[i + 1];
          const nextAt = next ? parseDate(next.at) : null;
          const last = !next || next.by !== m.by || next.mine !== m.mine || dayKey(nextAt) !== dayKey(at);
          // Saved: a tap (or a right click) opens its menu — a voice message of another's has nothing to do
          const actionable = m.id > 0 && !m.pending && !m.failed && (m.mine || !m.audio_url);
          return (
            <React.Fragment key={m.id}>
              {newDay && <div className="tsk-chat-day"><span>{dayLabel(at)}</span></div>}
              <div className={`tsk-msg ${m.mine ? 'mine' : ''} ${first ? 'first' : ''} ${last ? 'last' : ''}`}>
                {!m.mine && (first ? <span className="tsk-msg-avatar" aria-hidden="true">{initials(m.by)}</span> : <span className="tsk-msg-avatar ghost" aria-hidden="true" />)}
                <div
                  className={`tsk-bubble ${m.audio_url ? 'voice' : ''} ${m.edited ? 'edited' : ''} ${actionable ? 'actionable' : ''} ${menu?.m.id === m.id || editing?.id === m.id ? 'picked' : ''}`}
                  onPointerDown={actionable ? e => {
                    if (e.pointerType === 'mouse') return;
                    const el = e.currentTarget;
                    clearPress();
                    press.current = { x: e.clientX, y: e.clientY, timer: window.setTimeout(() => openMenu(el, m), LONG_PRESS) };
                  } : undefined}
                  onPointerMove={e => {
                    const p = press.current;
                    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) clearPress();
                  }}
                  onPointerUp={clearPress}
                  onPointerCancel={clearPress}
                  onContextMenu={actionable ? e => {
                    e.preventDefault();
                    if (!menu) openMenu(e.currentTarget, m);
                  } : undefined}
                >
                  {!m.mine && first && <b>{m.by}{m.from_assignee && <em>المكلّف</em>}</b>}
                  {/* A voice message: its waveform player; otherwise its text, room at the end of its last line for the time and ticks */}
                  {m.audio_url
                    ? <ChatVoice src={m.audio_url} wave={m.wave} />
                    : <p>{m.body}<span className="tsk-msg-pad" aria-hidden="true" /></p>}
                  <small>
                    {m.edited && <span className="tsk-msg-edited">معدّلة</span>}
                    {timeText(at)}
                    {/* Mine: a clock on its way, ✓ saved, ✓✓ read by the other side; not sent: tap to send again */}
                    {m.mine && (m.failed
                      ? <button type="button" className="tsk-msg-retry" onClick={e => { e.stopPropagation(); retry(m); }} aria-label="إعادة الإرسال"><AlertCircle size={13} /><RotateCcw size={12} /></button>
                      : m.pending ? <Clock size={12} className="tsk-tick" aria-label="جاري الإرسال" />
                        : seenTs !== null && (m.ts ?? 0) <= seenTs ? <CheckCheck size={14} className="tsk-tick read" aria-label="قُرئت" />
                          : <Check size={14} className="tsk-tick" aria-label="أُرسلت" />)}
                  </small>
                </div>
              </div>
            </React.Fragment>
          );
        })}
        <div ref={end} />
      </div>
      {menu && createPortal(
        <div className="tg-menu-layer" onClick={closeMenu} onContextMenu={e => { e.preventDefault(); closeMenu(); }}>
          {/* The message itself, sharp over the blurred chat */}
          <div className={`tk-scope tg-menu-msg ${menu.row}`} style={{ top: menu.rect.top, left: menu.rect.left, width: menu.rect.width }} aria-hidden="true">
            <div ref={el => { if (el && !el.firstChild) el.appendChild(menu.clone); }} style={{ width: '100%' }} />
          </div>
          <div
            className={`tg-menu ${menu.up ? 'up' : ''} ${menu.m.mine ? 'mine' : ''}`}
            style={{ top: menu.y, left: menu.x }}
            onClick={e => e.stopPropagation()}
            role="menu"
          >
            {menu.m.body && <button type="button" role="menuitem" onClick={() => copy(menu.m)}><Copy size={18} />نسخ</button>}
            {menu.m.mine && !menu.m.audio_url && <button type="button" role="menuitem" onClick={() => startEdit(menu.m)}><Pencil size={18} />تعديل</button>}
            {menu.m.mine && <button type="button" role="menuitem" className="danger" onClick={() => remove(menu.m)}><Trash2 size={18} />حذف</button>}
          </div>
        </div>,
        document.body,
      )}
      {toast && createPortal(<div className="tg-toast">{toast}</div>, document.body)}
    </SidePanel>
  );
};
