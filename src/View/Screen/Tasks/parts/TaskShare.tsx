import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mail } from 'lucide-react';
import { SidePanel } from '../../../shared/SidePanel';
import { parseDate } from '../../../shared/dates';
import { showSnackbar } from '../../../../core/functions/Snacpar';
import type { Task } from '../taskUtils';

const pad = (n: number) => String(n).padStart(2, '0');

/** What is sent: its title, its date (and time when it has one) and who it is for */
const oneText = (t: Task) => {
  const lines = [`المهمة: ${t.title}`];
  const d = parseDate(t.due_at) || parseDate(t.alert_at);
  if (d) {
    lines.push(`التاريخ: ${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`);
    if (d.getHours() || d.getMinutes()) lines.push(`الوقت: ${pad(d.getHours())}:${pad(d.getMinutes())}`);
  }
  const people = (t.assignees?.length ? t.assignees : t.assignee ? [t.assignee] : []).map(u => u.name).filter(Boolean);
  if (people.length) lines.push(`${people.length > 1 ? 'المكلّفون' : 'المكلّف'}: ${people.join('، ')}`);
  return lines.join('\n');
};

/** Several: one after the other, a blank line between */
const shareText = (tasks: Task[]) => tasks.map(oneText).join('\n\n');

const PHONE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

// Where the last click was: the computer's little menu opens there (at the ⋮ menu's «إرسال»)
let lastPoint = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
window.addEventListener('pointerdown', e => { lastPoint = { x: e.clientX, y: e.clientY }; }, true);

/** Opened outside the app: another app on the phone (WhatsApp, Telegram, mail…), a new tab on a computer */
const go = (url: string) => {
  if (url.startsWith('mailto:') || url.includes('://') && !url.startsWith('http')) {
    window.location.href = url;
    return;
  }
  const tab = window.open(url, '_blank');
  if (!tab) window.location.href = url;
};

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/* The apps' own marks, simplified */
const WhatsApp = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z" /></svg>
);
const Messenger = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.4 2 2 6.1 2 11.6c0 2.9 1.2 5.4 3.1 7.1v3.3l3-1.7c1.2.3 2.5.5 3.9.5 5.6 0 10-4.1 10-9.6S17.6 2 12 2Zm1 12.9-2.5-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.5 5.8Z" /></svg>
);
const Telegram = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.6 18.9 19c-.2 1-.8 1.2-1.7.8l-4.6-3.4-2.2 2.1c-.2.2-.4.4-.9.4l.3-4.7 8.6-7.8c.4-.3-.1-.5-.6-.2L7.2 12.9l-4.6-1.4c-1-.3-1-1 .2-1.5L20.6 3c.8-.3 1.6.2 1.3 1.6Z" /></svg>
);

/**
 * «إرسال»: a task (its title, date and time, who it is for) sent in WhatsApp, Messenger, Telegram or by email — the
 * receiver picked there. Only where to send it is asked: a small menu where it was clicked on a computer, a bottom
 * sheet on the phone. Messenger takes no text in a link: the text is copied first, to paste there.
 */
export const TaskShareDialog: React.FC<{ tasks: Task[]; mobile: boolean; onClose: () => void }> = ({ tasks, mobile, onClose }) => {
  const text = shareText(tasks);
  const subject = tasks.length === 1 ? tasks[0].title : `${tasks.length} مهام`;
  const enc = encodeURIComponent(text);

  const apps: { key: string; label: string; color: string; icon: React.FC; send: () => void }[] = [
    { key: 'whatsapp', label: 'واتساب', color: '#25D366', icon: WhatsApp, send: () => go(`https://wa.me/?text=${enc}`) },
    {
      key: 'messenger', label: 'ماسنجر', color: '#0084FF', icon: Messenger,
      send: async () => {
        const ok = await copy(text);
        showSnackbar(ok ? 'تم نسخ المهمة' : 'تعذّر النسخ', ok ? 'الصقها في المحادثة على ماسنجر' : '', ok ? '#10b981' : '#f59e0b');
        go(PHONE ? 'fb-messenger://' : 'https://www.messenger.com/');
      },
    },
    { key: 'telegram', label: 'تلغرام', color: '#229ED9', icon: Telegram, send: () => go(`https://t.me/share/url?url=${enc}`) },
    { key: 'email', label: 'البريد', color: '#EA4335', icon: () => <Mail size={20} />, send: () => go(`mailto:?subject=${encodeURIComponent(subject)}&body=${enc}`) },
  ];
  const buttons = apps.map(a => (
    <button key={a.key} type="button" role="menuitem" style={{ '--app': a.color } as React.CSSProperties} onClick={() => { a.send(); onClose(); }}>
      <span><a.icon /></span>
      <strong>{a.label}</strong>
    </button>
  ));

  if (mobile) {
    return (
      <SidePanel mobile sheet title="إرسال إلى" onClose={onClose}>
        <div className="tsk-share-apps" role="menu">{buttons}</div>
      </SidePanel>
    );
  }
  return <SharePop onClose={onClose}>{buttons}</SharePop>;
};

/** The computer's: a small menu where it was clicked, kept on the screen; a click outside or Esc closes it */
const SharePop: React.FC<{ onClose: () => void; children: React.ReactNode }> = ({ onClose, children }) => {
  const box = useRef<HTMLDivElement>(null);
  const [at] = useState(lastPoint);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.min(Math.max(8, at.x - r.width / 2), window.innerWidth - r.width - 8);
    const below = at.y + 8;
    const top = below + r.height > window.innerHeight - 8 ? Math.max(8, at.y - r.height - 8) : below;
    setPos({ left, top });
  }, [at]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="tsk-share-layer" onMouseDown={onClose}>
      <div
        ref={box}
        className="tk-scope tsk-share-pop"
        role="menu"
        aria-label="إرسال إلى"
        style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: -9999 }}
        onMouseDown={e => e.stopPropagation()}
      >
        <p>إرسال إلى</p>
        {children}
      </div>
    </div>,
    document.body,
  );
};
