import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarClock, ChevronDown, ChevronLeft, ChevronRight, Loader2, Mic, Save } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { SidePanel } from '../../../shared/SidePanel';
import { VoiceInput } from './VoiceInput';
import { recordInWindow } from './voiceNote';
import { spokenTime } from './spokenTime';
import { TaskDetails } from './TaskDetails';
import { warn, warnUnlessServer } from './formWarn';
import { isOpen, shortTitle, sourceMeta, STATUS_META, type Task } from '../taskUtils';
import type { TasksAdmin } from '../useTasks';

const IN_WINDOW = Capacitor.isNativePlatform();
const NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

/** Seven days: from today (0), or that many weeks before or after */
const weekOf = (week: number) => Array.from({ length: 7 }, (_, i) => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + week * 7 + i);
  const away = week * 7 + i;
  const year = d.getFullYear() === now.getFullYear() ? '' : `/${d.getFullYear()}`;
  return {
    iso: isoOf(d), past: away < 0, date: `${d.getDate()}/${d.getMonth() + 1}${year}`,
    name: away === 0 ? 'اليوم' : away === 1 ? 'غداً' : away === -1 ? 'أمس' : NAMES[d.getDay()],
  };
});

/** An appointment's time */
const timeOf = (t: Task) => (t.due_at || '').slice(11, 16);

/** The time said; none: 09:00 (today: the next whole hour). '' when the day has none left */
const whenOf = (day: string, text: string) => {
  const now = new Date();
  const past = isoOf(now) === day ? now.getHours() * 60 + now.getMinutes() : -1;
  const said = spokenTime(text, past);
  if (said !== null) return said > past ? `${day}T${clock(said)}` : '';
  if (past < 0) return `${day}T09:00`;
  const next = (now.getHours() + 1) * 60;
  return next < 1440 ? `${day}T${clock(next)}` : '';
};

/** The recording under its day (a browser): it listens at once and is saved once the speaker pauses */
const DayRecorder: React.FC<{ onSave: (text: string, audio: Blob | null) => Promise<void> }> = ({ onSave }) => {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const said = useRef('');
  const audio = useRef<Blob | null>(null);

  const save = async () => {
    if (busy.current || !said.current.trim()) return;
    busy.current = true;
    setSaving(true);
    // The recording comes just after the last words
    for (let i = 0; i < 10 && !audio.current; i++) await new Promise(r => setTimeout(r, 100));
    await onSave(said.current.trim(), audio.current);
    busy.current = false;
    setSaving(false);
  };

  return (
    <div className="tsk-day-rec">
      {saving
        ? <Loader2 size={30} className="tk-spin" />
        : <VoiceInput value={text} onChange={v => { said.current = v; setText(v); }} onAudio={a => { audio.current = a; }} autoStart once onDone={save} />}
      {/* Typed, or corrected by hand (a browser that cannot write the speech) */}
      {!saving && text.trim() && <button type="button" className="tk-btn primary block" onClick={save}><Save size={17} />حفظ الموعد</button>}
    </div>
  );
};

/**
 * «موعد توقيتي»: always opened on the seven days from today, the arrows going a week back or forward. A tap on a day records the voice, saved at once on that day at the time
 * said; the day's appointments unfold in the same dialog (its count), the new one among them.
 * The voice appointments only; a day gone by is only looked at.
 */
export const VoiceDays: React.FC<{
  c: TasksAdmin;
  me: string;
  mobile: boolean;
  onBack: () => void;
  /** Not saved as it is (its time already past, the server refused): the full form, with what was said */
  onCorrect: (text: string, audio: Blob | null, when: string) => void;
}> = ({ c, me, mobile, onBack, onCorrect }) => {
  const [week, setWeek] = useState(0);
  const days = weekOf(week);
  // The day recording, the one unfolded, and the appointment just added
  const [recording, setRecording] = useState('');
  const [open, setOpen] = useState('');
  const [added, setAdded] = useState(0);
  // The appointment shown over the days
  const [viewing, setViewing] = useState(0);
  const viewed = c.tasks.find(t => t.id === viewing);
  const [openedAt] = useState(() => Date.now());
  // A day low in the list: brought into sight once it is unfolded
  const active = recording || open;
  const days7 = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(() => days7.current?.querySelector('.tsk-day.rec, .tsk-day.open')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 340);
    return () => window.clearTimeout(id);
  }, [active, added]);

  const mine = c.tasks.filter(t => t.appointment && t.status !== 'cancelled' && t.due_at
    && (t.assignees?.length ? t.assignees.some(u => String(u.id) === me) : String(t.assignee?.id ?? '') === me));

  /** Another week (the voice window open: not before it closes) */
  const goTo = (to: number) => {
    if (IN_WINDOW && recording) return;
    setRecording('');
    setOpen('');
    setWeek(to);
  };

  const save = async (day: string, text: string, audio: Blob | null) => {
    const when = whenOf(day, text);
    if (!when) {
      warn('موعد فات وقته');
      return onCorrect(text, audio, '');
    }
    try {
      const saved = await c.save({
        title: text.length > 200 ? `${text.slice(0, 197)}…` : text,
        details: text.length > 200 ? text : null,
        kind: 'voice', nature: 'internal', assignee_id: Number(me), assignee_ids: [Number(me)], is_private: true,
        appointment_at: when.replace('T', ' '), audio,
      }, true);
      setAdded(saved ? saved.id : 0);
      setRecording('');
      setOpen(day);
    } catch (e) {
      warnUnlessServer(e);
      onCorrect(text, audio, when);
    }
  };

  const record = async (day: string) => {
    if (!IN_WINDOW) {
      setOpen('');
      return setRecording(r => (r === day ? '' : day));
    }
    // The Android app: Google's voice window over the dialog
    if (recording) return;
    setRecording(day);
    try {
      const r = await recordInWindow();
      if (r.text) await save(day, r.text, r.audio);
    } catch {
      warn('تعذر التسجيل، أعد المحاولة');
    } finally {
      setRecording('');
    }
  };

  const editable = (t: Task) => !!t.appointment && isOpen(t) && (c.can('edit') || !!t.own) && (t.editable_until == null || t.editable_until > openedAt);

  return (
    <>
    <SidePanel
      mobile={mobile}
      sheet
      layer={2}
      size="sm"
      className="pg-entry-dlg tsk-add-dlg"
      icon={CalendarClock}
      title="موعد توقيتي"
      onClose={viewed ? () => setViewing(0) : c.closeForm}
      footer={<button type="button" className={`btn-cancel tk-dlg-btn tsk-step-back ${mobile ? 'block' : ''}`} onClick={onBack}><ArrowRight size={16} />رجوع</button>}
    >
      <div className="tsk-week">
        <button type="button" className="tsk-week-go" aria-label="الأيام السابقة" onClick={() => goTo(week - 1)}><ChevronRight size={20} /></button>
        <strong><span dir="ltr">{days[0].date}</span> – <span dir="ltr">{days[6].date}</span></strong>
        {week !== 0 && <button type="button" className="tsk-week-now" onClick={() => goTo(0)}>اليوم</button>}
        <button type="button" className="tsk-week-go" aria-label="الأيام القادمة" onClick={() => goTo(week + 1)}><ChevronLeft size={20} /></button>
      </div>
      <div className="tsk-days7" ref={days7} key={week}>
        {days.map(d => {
          const list = mine.filter(t => t.due_at!.slice(0, 10) === d.iso).sort((a, b) => timeOf(a).localeCompare(timeOf(b)));
          const unfolded = open === d.iso && list.length > 0;
          return (
            <section key={d.iso} className={`tsk-day ${recording === d.iso ? 'rec' : ''} ${unfolded ? 'open' : ''} ${d.past ? 'past' : ''}`}>
              <div className="tsk-day-row">
                <button type="button" className="tsk-day-main" disabled={d.past && !list.length} onClick={() => (d.past ? setOpen(unfolded ? '' : d.iso) : record(d.iso))} aria-label={`${d.past ? 'مواعيد' : 'تسجيل موعد'} ${d.name} ${d.date}`}>
                  {!d.past && <span className="tsk-day-mic">{IN_WINDOW && recording === d.iso ? <Loader2 size={19} className="tk-spin" /> : <Mic size={19} />}</span>}
                  <strong>{d.name}</strong>
                  <small dir="ltr">{d.date}</small>
                </button>
                {list.length > 0 && (
                  <button type="button" className="tsk-day-count" aria-expanded={unfolded} aria-label={`مواعيد ${d.name}`} onClick={() => { if (!IN_WINDOW) setRecording(''); setOpen(unfolded ? '' : d.iso); }}>
                    <CalendarClock size={16} />{list.length}<ChevronDown size={16} className="tsk-day-arrow" />
                  </button>
                )}
              </div>
              {!IN_WINDOW && recording === d.iso && <DayRecorder onSave={(text, audio) => save(d.iso, text, audio)} />}
              {list.length > 0 && (
                <div className="tsk-day-fold" aria-hidden={!unfolded}>
                  <ul>
                    {list.map((t, i) => {
                      const Icon = t.status === 'done' ? STATUS_META.done.icon : sourceMeta(t).icon;
                      const inside = <><time dir="ltr">{timeOf(t)}</time><span>{shortTitle(t.title)}</span><Icon size={16} /></>;
                      return (
                        <li key={t.id} className={`${t.id === added ? 'new' : ''} ${t.status === 'done' ? 'done' : ''}`} style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
                          <button type="button" onClick={() => setViewing(t.id)}>{inside}</button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </SidePanel>
    {viewed && (
      <TaskDetails
        task={viewed}
        mobile={mobile}
        layer={3}
        onClose={() => setViewing(0)}
        onEdit={editable(viewed) ? () => c.openForm({ task: viewed }) : undefined}
      />
    )}
    </>
  );
};
