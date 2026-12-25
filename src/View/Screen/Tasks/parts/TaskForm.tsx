import React, { useState } from 'react';
import { Save, Loader2, AlertCircle, ChevronLeft, ArrowRight, FileText, UserRound, Layers, Shapes, CalendarClock, CalendarDays, BellRing, Repeat, Zap, Info, CalendarHeart, CalendarCheck, Lock, Globe } from 'lucide-react';
import { SidePanel } from '../../../shared/SidePanel';
import { MembersPicker } from '../../../shared/MembersPicker';
import { toApiDate, toInputDate } from '../../../shared/dates';
import type { TasksAdmin } from '../useTasks';
import { warn, warnUnlessServer } from './formWarn';
import {
  activityOffsetText, durationText, EVENT_META, EVENTS, eventOffsetText, KIND_META, NATURE_META, ONCE_LABEL, SINGLE_LABEL, isDated, WEEK_DAYS,
  type EventType, type Task, type TaskKind, type TaskNature, type TaskTemplate,
} from '../taskUtils';
import { DateInput } from '../../../shared/DateInput';

const UNITS = [{ value: 60, label: 'ساعة' }, { value: 1440, label: 'يوم' }];

/** Minutes → an amount in the biggest whole unit, and before / after */
const split = (minutes: number) => {
  const m = Math.abs(minutes);
  const unit = m !== 0 && m % 1440 === 0 ? 1440 : 60;
  return { amount: String(Math.round((m / unit) * 100) / 100), unit, before: minutes <= 0 };
};
const pad = (n: number) => String(n).padStart(2, '0');
/** A periodic appointment's time, from the task's day start: «يوم المهمة 08:00», «اليوم السابق 22:00», «بعد يومين 08:00» */
const periodicText = (minutes: number) => {
  const days = Math.floor(minutes / 1440);
  const rest = minutes - days * 1440;
  const time = `${pad(Math.floor(rest / 60))}:${pad(rest % 60)}`;
  const day = days === 0 ? 'يوم المهمة' : days === 1 ? 'اليوم التالي' : days === -1 ? 'اليوم السابق'
    : days > 0 ? `بعد ${durationText(days * 1440)}` : `قبل ${durationText(days * 1440)}`;
  return `${day} ${time}`;
};

/** An appointment's alert or deadline: its name and what it comes to («قبل المباراة بيومين»), then its controls */
export const TimeBox: React.FC<{ label: string; icon: typeof Info; tone: 'orange' | 'blue'; summary?: string; children: React.ReactNode }> = ({ label, icon: Icon, tone, summary, children }) => (
  <div className={`tsk-time tone-${tone}`}>
    <span className="tk-label tsk-time-head"><Icon size={14} />{label}{summary && <em>{summary}</em>}</span>
    {children}
  </div>
);

type Offset = { amount: string; unit: number; before: boolean };

/** An appointment's alert or deadline, in reading order: «قبل / بعد», an amount, hour / day (from the event, or the periodic day's start) */
const EventOffset: React.FC<{ value: Offset; onChange: (v: Offset) => void }> = ({ value, onChange }) => (
  <div className="tsk-time-row three">
    <div className="tk-seg two">
      <button type="button" className={value.before ? 'on' : ''} onClick={() => onChange({ ...value, before: true })}>قبل</button>
      <button type="button" className={!value.before ? 'on' : ''} onClick={() => onChange({ ...value, before: false })}>بعد</button>
    </div>
    <input className="tk-input num" type="number" min={0} step="1" inputMode="numeric" value={value.amount} onChange={e => onChange({ ...value, amount: e.target.value })} aria-label="المدة" />
    <div className="tk-seg two">
      {UNITS.map(u => <button key={u.value} type="button" className={value.unit === u.value ? 'on' : ''} onClick={() => onChange({ ...value, unit: u.value })}>{u.label}</button>)}
    </div>
  </div>
);

export type StepOption = { key: string; label: string; hint?: string; tone: string; icon: typeof Info };

/** Adding: one choice at a time (the task's kind, then its nature), big cards, before its other fields */
export const StepPicker: React.FC<{
  mobile: boolean; title: string; question: string; icon: typeof Info; options: StepOption[]; value?: string;
  onPick: (key: string) => void; onBack?: () => void; onClose: () => void; step: number; steps: number;
  /** The dialog's own look (the program's: «pg-entry-dlg») */
  className?: string;
}> = ({ mobile, title, question, icon, options, value, onPick, onBack, onClose, className }) => (
  <SidePanel
    mobile={mobile}
    sheet
    layer={2}
    size="sm"
    className={className}
    icon={icon}
    title={title}
    onClose={onClose}
    footer={onBack ? (
      <button type="button" className={`btn-cancel tk-dlg-btn tsk-step-back ${mobile ? 'block' : ''}`} onClick={onBack}><ArrowRight size={16} />رجوع</button>
    ) : undefined}
  >
    <div className="tsk-step">
      {/* Its choices alone: no question, no explanation (the question stays for screen readers) */}
      <div className="tsk-step-list" role="radiogroup" aria-label={question}>
        {options.map(o => (
          <button key={o.key} type="button" role="radio" aria-checked={value === o.key} className={`tsk-step-opt tone-${o.tone} ${value === o.key ? 'on' : ''}`} onClick={() => onPick(o.key)}>
            <span className="tsk-step-icon"><o.icon size={22} /></span>
            <span className="tsk-step-text"><strong>{o.label}</strong></span>
            <ChevronLeft size={18} className="tsk-step-go" />
          </button>
        ))}
      </div>
    </div>
  </SidePanel>
);

/**
 * A new task, all its fields in one block, in the order it is thought of: what it is, who does it, its kind, then its nature.
 * Kinds: normal (an optional deadline); urgent (given at once, no deadline: only what to do, who, and its nature);
 * appointment (here or on the appointments page): with every new event or periodic, with its alert and deadline.
 * The voice note has its own form. Editing shows the same form with the task's data: a normal task can become urgent
 * and back; an appointment's task keeps its kind, its own alert and deadline can be changed.
 */
/** What the form needs: the management's controller, or the personal space's (for myself only) */
type FormHost = Pick<TasksAdmin, 'users' | 'can' | 'canAppointments' | 'save' | 'closeForm'>;

/** Today, yyyy/mm/dd */
const todayText = () => {
  const d = new Date();
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
};

export const TaskForm: React.FC<{ c: FormHost; task?: Task; template?: TaskTemplate; appointment?: boolean; mobile: boolean; selfOnly?: boolean }> = ({ c, task, template, appointment, mobile: phone, selfOnly }) => {
  // Every step a bottom sheet on the phone (a dialog on the computer), the form itself too
  const mobile = phone;
  const editing = Boolean(task || template);
  const [title, setTitle] = useState(task?.title || template?.title || '');
  // No details field: a task or an appointment edited keeps the details it already has
  const details = task?.details || template?.details || '';
  // Its members: one task for several at once; editing: its members, others can be added or removed
  const own = String(task?.assignee?.id ?? template?.assignee?.id ?? '');
  const given = (task || template)?.assignees?.map(u => String(u.id));
  const [assignees, setAssignees] = useState<string[]>(selfOnly ? c.users.map(u => String(u.id)) : given?.length ? given : own ? [own] : []);
  const [kind, setKind] = useState<TaskKind>(template || appointment || (!task && !c.can('add')) ? 'scheduled' : task?.kind || 'normal');
  const [nature, setNature] = useState<TaskNature | ''>(task?.nature || template?.nature || '');
  const [dueAt, setDueAt] = useState(toInputDate(task?.due_at));
  // A task an appointment created: its own alert and deadline (this task only)
  const generated = task?.kind === 'scheduled';
  const [alertAt, setAlertAt] = useState(toInputDate(task?.alert_at));

  // The appointment
  const [schedule, setSchedule] = useState<'event' | 'periodic' | 'once' | 'single'>(template?.schedule || 'event');
  // «مهمة خاصة»: its members, who gave it and the supervisors only
  const [isPrivate, setIsPrivate] = useState(!!task?.is_private);
  const [eventType, setEventType] = useState<EventType>(template?.event_type || 'match');
  const [alertOff, setAlertOff] = useState(split(template?.schedule === 'event' ? template.alert_offset : -2880));
  const [dueOff, setDueOff] = useState(split(template?.schedule === 'event' ? template.due_offset : -1440));
  const [repeat, setRepeat] = useState<'daily' | 'weekly' | 'monthly'>(template?.repeat || 'weekly');
  const [weekDay, setWeekDay] = useState(template?.repeat === 'weekly' ? template.repeat_day || 7 : 7);
  const [monthDay, setMonthDay] = useState(template?.repeat === 'monthly' ? template.repeat_day || 1 : 1);
  const periodic = template?.schedule === 'periodic' ? template : null;
  // From the periodic day's start: by default the alert at 08:00 and the deadline at 18:00 that day
  const [pAlertOff, setPAlertOff] = useState(split(periodic ? periodic.alert_offset : 480));
  const [pDueOff, setPDueOff] = useState(split(periodic ? periodic.due_offset : 1080));
  // A programme or a one-time appointment: its date and time; by default the alert a week before and the deadline at it
  const activity = isDated(template?.schedule) ? template : null;
  const [onceAt, setOnceAt] = useState(toInputDate(activity?.once_at));
  const [oAlertOff, setOAlertOff] = useState(split(activity ? activity.alert_offset : -10080));
  const [oDueOff, setODueOff] = useState(split(activity ? activity.due_offset : 0));

  // A field to type left empty: its message under it (a choice not made: a snackbar)
  const [missing, setMissing] = useState<{ title?: boolean; onceAt?: boolean }>({});
  const [saving, setSaving] = useState(false);

  const eventMinutes = (v: typeof alertOff) => Math.round((Number(v.amount) || 0) * v.unit) * (v.before ? -1 : 1);
  const alertMinutes = eventMinutes(schedule === 'event' ? alertOff : isDated(schedule) ? oAlertOff : pAlertOff);
  const dueMinutes = eventMinutes(schedule === 'event' ? dueOff : isDated(schedule) ? oDueOff : pDueOff);
  // An appointment's schedule (a task an appointment created keeps its dates)
  const scheduled = kind === 'scheduled' && !task;
  // Only a normal task has a deadline of its own
  const withDeadline = kind === 'normal';

  const save = async () => {
    const empty = { title: !title.trim(), onceAt: scheduled && isDated(schedule) && !onceAt };
    setMissing(empty);
    if (empty.title || empty.onceAt) return;
    // One task for all of them: its first member stays first while still chosen
    const members = assignees.includes(own) ? [own, ...assignees.filter(a => a !== own)] : assignees;
    if (!members.length) return warn('اختر المكلّف بالمهمة');
    if (scheduled && dueMinutes < alertMinutes) return warn('آخر أجل يكون بعد التنبيه');
    if (generated && alertAt && dueAt && dueAt < alertAt) return warn('آخر أجل يكون بعد التنبيه');
    if (!nature) return warn('اختر طبيعة المهمة: داخلية، خارجية أو اتصال');
    setSaving(true);
    try {
      await c.save({
        ...(task ? { id: task.id } : template ? { id: template.id } : {}),
        title: title.trim(),
        details: kind === 'urgent' ? null : details.trim() || null,
        kind,
        nature,
        assignee_id: Number(members[0]),
        assignee_ids: members.map(Number),
        ...(kind !== 'scheduled' ? { is_private: isPrivate } : {}),
        ...(scheduled
          ? {
            schedule,
            event_type: schedule === 'event' ? eventType : null,
            repeat: schedule === 'periodic' ? repeat : null,
            repeat_day: schedule === 'periodic' && repeat !== 'daily' ? (repeat === 'weekly' ? weekDay : monthDay) : null,
            once_at: isDated(schedule) ? toApiDate(onceAt) : null,
            alert_offset: alertMinutes,
            due_offset: dueMinutes,
          }
          : generated ? { alert_at: toApiDate(alertAt), due_at: toApiDate(dueAt) }
            : withDeadline ? { due_at: toApiDate(dueAt) } : {}),
      });
    } catch (e) {
      warnUnlessServer(e);
    } finally {
      setSaving(false);
    }
  };

  const heading = template ? 'تعديل الموعد' : appointment ? 'موعد جديد' : task ? 'تعديل المهمة' : 'مهمة جديدة';
  const kinds: TaskKind[] = ['normal', 'urgent', 'scheduled'];
  // Editing: a normal task can become urgent and back; an appointment's task stays one
  // A new one: only the kinds this role may give (a task: «إسناد مهمة»; an appointment: the appointments' «إضافة»)
  const kindLocked = (k: TaskKind) => (task
    ? (generated ? k !== 'scheduled' : k === 'scheduled')
    : !(k === 'scheduled' ? c.canAppointments('add') : c.can('add')));

  // Adding: its kind first (one dialog), then its nature (another), then its other fields; an appointment starts at its nature
  // (The voice note has its own button)
  const kindOptions: StepOption[] = kinds.filter(k => !kindLocked(k)).map(k => ({ key: k, label: KIND_META[k].label, tone: KIND_META[k].tone, icon: KIND_META[k].icon }));
  const askKind = !editing && !appointment && kindOptions.length > 1;
  const [step, setStep] = useState<'kind' | 'nature' | 'private' | 'form'>(editing ? 'form' : askKind ? 'kind' : 'nature');
  // A task (not an appointment): is it private? asked last
  const asksPrivate = kind !== 'scheduled';
  const steps = (askKind ? 2 : 1) + (asksPrivate ? 1 : 0);

  if (step === 'kind') {
    return (
      <StepPicker
        className="pg-entry-dlg tsk-add-dlg" mobile={mobile} title={heading} question="ما نوع المهمة؟" icon={Layers} options={kindOptions} value={kind} step={1} steps={steps}
        onClose={c.closeForm}
        onPick={k => { setKind(k as TaskKind); setStep('nature'); }}
      />
    );
  }
  if (step === 'nature') {
    return (
      <StepPicker
        className="pg-entry-dlg tsk-add-dlg" mobile={mobile} title={heading} question="ما طبيعة المهمة؟" icon={Shapes} step={askKind ? 2 : 1} steps={steps} value={nature || undefined}
        options={(Object.keys(NATURE_META) as TaskNature[]).map(n => ({ key: n, label: NATURE_META[n].label, tone: 'nature', icon: NATURE_META[n].icon }))}
        onClose={c.closeForm}
        onBack={askKind ? () => setStep('kind') : undefined}
        onPick={n => { setNature(n as TaskNature); setStep(asksPrivate ? 'private' : 'form'); }}
      />
    );
  }
  if (step === 'private') {
    return (
      <StepPicker
        className="pg-entry-dlg tsk-add-dlg" mobile={mobile} title={heading} question="هل المهمة خاصة؟" icon={Lock} step={steps} steps={steps} value={isPrivate ? 'private' : 'public'}
        options={[
          { key: 'public', label: 'مهمة عادية', tone: 'green', icon: Globe },
          { key: 'private', label: 'مهمة خاصة', tone: 'red', icon: Lock },
        ]}
        onClose={c.closeForm}
        onBack={() => setStep('nature')}
        onPick={p => { setIsPrivate(p === 'private'); setStep('form'); }}
      />
    );
  }

  return (
    <SidePanel
      className="pg-entry-dlg tsk-add-dlg"
      mobile={phone}
      sheet
      layer={2}
      icon={KIND_META[kind].icon}
      title={heading}
      onClose={c.closeForm}
      footer={(
        <>
          {!phone && <button type="button" className="btn-cancel tk-dlg-btn" onClick={c.closeForm}>إلغاء</button>}
          <button type="button" className={`tk-btn primary ${phone ? 'block' : 'tk-dlg-btn'}`} onClick={save} disabled={saving}>
            {saving ? <Loader2 size={17} className="tk-spin" /> : <Save size={17} />}
            {editing ? 'حفظ التعديلات' : scheduled ? 'حفظ الموعد' : 'تأكيد'}
          </button>
        </>
      )}
    >
      <div className={`tk-form calm tsk-form ${phone ? 'phone' : ''}`}>
        <section className="tk-sec tv-sec">
          <div className="tk-sec-body">
            <label className={`tk-field ${missing.title ? 'tk-missing' : ''}`}>
              <span className="tk-label"><FileText size={14} />المهمة</span>
              <textarea className="tk-input tsk-title-big" rows={5} value={title} maxLength={1000} onChange={e => { setTitle(e.target.value); setMissing(m => ({ ...m, title: false })); }} />
              {missing.title && <small className="tk-field-error"><AlertCircle size={13} />اكتب المهمة</small>}
            </label>

            {/* For myself only: no one to choose */}
            {!selfOnly && <MembersPicker label="المكلّفون" icon={UserRound} value={assignees} users={c.users} onChange={setAssignees} placeholder="اختر عضواً أو أكثر" />}

            {!editing && (
              <div className="tsk-step-sum">
                {askKind && (
                  <button type="button" className={`tone-${KIND_META[kind].tone}`} onClick={() => setStep('kind')} title="تغيير النوع">
                    {React.createElement(KIND_META[kind].icon, { size: 15 })}<span>{KIND_META[kind].label}</span><em>تغيير</em>
                  </button>
                )}
                {nature && (
                  <button type="button" className="tone-nature" onClick={() => setStep('nature')} title="تغيير الطبيعة">
                    {React.createElement(NATURE_META[nature].icon, { size: 15 })}<span>{NATURE_META[nature].label}</span><em>تغيير</em>
                  </button>
                )}
                {asksPrivate && (
                  <button type="button" className={isPrivate ? 'tone-red' : 'tone-green'} onClick={() => setStep('private')} title="خاصة أو عادية">
                    {isPrivate ? <Lock size={15} /> : <Globe size={15} />}<span>{isPrivate ? 'مهمة خاصة' : 'مهمة عادية'}</span><em>تغيير</em>
                  </button>
                )}
              </div>
            )}
            {editing && !appointment && !template && (
              <div className="tk-field">
                <span className="tk-label"><Layers size={14} />النوع</span>
                <div className="tk-kind n3" role="radiogroup" aria-label="نوع المهمة">
                  {kinds.map(k => {
                    const meta = KIND_META[k];
                    return (
                      <button key={k} type="button" role="radio" aria-checked={kind === k} className={`tone-${meta.tone} ${kind === k ? 'on' : ''}`} disabled={kindLocked(k)} onClick={() => setKind(k)}>
                        <span className="tsk-kind-icon"><meta.icon size={18} /></span><strong>{meta.label}</strong>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {generated && (
              <>
                <TimeBox label="التنبيه" icon={BellRing} tone="orange" summary={task?.event_label || undefined}>
                  <div className="tsk-time-row">
                    <DateInput className="tk-input" type="datetime-local" value={alertAt} onChange={e => setAlertAt(e.target.value)} aria-label="التنبيه" />
                  </div>
                </TimeBox>
                <TimeBox label="آخر أجل" icon={CalendarClock} tone="blue">
                  <div className="tsk-time-row">
                    <DateInput className="tk-input" type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} aria-label="آخر أجل" />
                  </div>
                </TimeBox>
              </>
            )}

            {withDeadline && (
              <label className="tk-field">
                <span className="tk-label"><CalendarClock size={14} />آخر أجل <em>اختياري</em></span>
                <DateInput className="tk-input" type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} />
              </label>
            )}

            {scheduled && (
              <>
                <span className="tk-label"><CalendarClock size={14} />الموعد</span>
                <div className="tk-seg four">
                  <button type="button" className={schedule === 'event' ? 'on' : ''} onClick={() => setSchedule('event')}><Zap size={15} />مرتبطة بحدث</button>
                  <button type="button" className={schedule === 'periodic' ? 'on' : ''} onClick={() => setSchedule('periodic')}><Repeat size={15} />دورية</button>
                  <button type="button" className={schedule === 'once' ? 'on' : ''} onClick={() => setSchedule('once')}><CalendarHeart size={15} />{ONCE_LABEL}</button>
                  <button type="button" className={schedule === 'single' ? 'on' : ''} onClick={() => setSchedule('single')}><CalendarCheck size={15} />{SINGLE_LABEL}</button>
                </div>

                {isDated(schedule) ? (
                  <>
                    {/* Done once: its task is made on saving, and shows on the home page when its alert comes */}
                    <div className="tk-date-pair">
                      {/* The day it is added: today, not changed; beside its date, above it when there is no room */}
                      <div className="tk-field tk-fixed-field">
                        <span className="tk-label"><CalendarDays size={14} />تاريخ اليوم</span>
                        <span className="tk-input tk-fixed-date" dir="ltr" aria-readonly="true" title="لا يمكن تعديله"><Lock size={13} />{todayText()}</span>
                      </div>
                      <label className={`tk-field ${missing.onceAt ? 'tk-missing' : ''}`}>
                        <span className="tk-label"><CalendarDays size={14} />{schedule === 'single' ? 'تاريخ الموعد' : 'تاريخ البرنامج'}</span>
                        <DateInput className="tk-input" type="datetime-local" value={onceAt} onChange={e => { setOnceAt(e.target.value); setMissing(m => ({ ...m, onceAt: false })); }} />
                        {missing.onceAt && <small className="tk-field-error"><AlertCircle size={13} />{schedule === 'single' ? 'حدد تاريخ الموعد' : 'حدد تاريخ البرنامج'}</small>}
                      </label>
                    </div>
                    <TimeBox label="التنبيه" icon={BellRing} tone="orange" summary={activityOffsetText(alertMinutes, schedule)}>
                      <EventOffset value={oAlertOff} onChange={setOAlertOff} />
                    </TimeBox>
                    <TimeBox label="آخر أجل" icon={CalendarClock} tone="blue" summary={activityOffsetText(dueMinutes, schedule)}>
                      <EventOffset value={oDueOff} onChange={setODueOff} />
                    </TimeBox>
                  </>
                ) : schedule === 'event' ? (
                  <>
                    <div className="tk-choice-list tsk-events">
                      {EVENTS.filter(e => e !== 'birthday' || template?.event_type === 'birthday').map(e => {
                        const meta = EVENT_META[e];
                        return (
                          <button key={e} type="button" className={eventType === e ? 'on' : ''} onClick={() => setEventType(e)}>
                            <meta.icon size={16} />{meta.every}
                          </button>
                        );
                      })}
                    </div>
                    <TimeBox label="التنبيه" icon={BellRing} tone="orange" summary={eventOffsetText(alertMinutes, eventType)}>
                      <EventOffset value={alertOff} onChange={setAlertOff} />
                    </TimeBox>
                    <TimeBox label="آخر أجل" icon={CalendarClock} tone="blue" summary={eventOffsetText(dueMinutes, eventType)}>
                      <EventOffset value={dueOff} onChange={setDueOff} />
                    </TimeBox>
                  </>
                ) : (
                  <>
                    <div className="tk-field">
                      <span className="tk-label"><Repeat size={14} />التكرار</span>
                      <div className="tk-seg three">
                        <button type="button" className={repeat === 'daily' ? 'on' : ''} onClick={() => setRepeat('daily')}>كل يوم</button>
                        <button type="button" className={repeat === 'weekly' ? 'on' : ''} onClick={() => setRepeat('weekly')}>كل أسبوع</button>
                        <button type="button" className={repeat === 'monthly' ? 'on' : ''} onClick={() => setRepeat('monthly')}>كل شهر</button>
                      </div>
                    </div>
                    {repeat === 'daily' ? null : repeat === 'weekly' ? (
                      <div className="tk-field">
                        <span className="tk-label"><CalendarDays size={14} />يوم المهمة</span>
                        <div className="tk-days tsk-week">
                          {WEEK_DAYS.map(d => <button key={d.value} type="button" className={weekDay === d.value ? 'on' : ''} onClick={() => setWeekDay(d.value)}>{d.label}</button>)}
                        </div>
                      </div>
                    ) : (
                      <label className="tk-field">
                        <span className="tk-label"><CalendarDays size={14} />يوم الشهر</span>
                        <input className="tk-input tsk-month-day" type="number" min={1} max={31} inputMode="numeric" value={monthDay} onChange={e => setMonthDay(Math.min(31, Math.max(1, Number(e.target.value) || 1)))} />
                      </label>
                    )}
                    <TimeBox label="التنبيه" icon={BellRing} tone="orange" summary={periodicText(alertMinutes)}>
                      <EventOffset value={pAlertOff} onChange={setPAlertOff} />
                    </TimeBox>
                    <TimeBox label="آخر أجل" icon={CalendarClock} tone="blue" summary={periodicText(dueMinutes)}>
                      <EventOffset value={pDueOff} onChange={setPDueOff} />
                    </TimeBox>
                  </>
                )}
              </>
            )}

            {editing && <div className="tk-field">
              <span className="tk-label"><Shapes size={14} />طبيعة المهمة</span>
              <div className="tk-seg three tsk-nature">
                {(Object.keys(NATURE_META) as TaskNature[]).map(n => {
                  const meta = NATURE_META[n];
                  return <button key={n} type="button" className={nature === n ? 'on' : ''} onClick={() => setNature(n)}><meta.icon size={15} />{meta.label}</button>;
                })}
              </div>
            </div>}

            {editing && !template && kind !== 'scheduled' && <div className="tk-field">
              <span className="tk-label"><Lock size={14} />هل المهمة خاصة؟</span>
              <div className="tk-seg two">
                <button type="button" className={!isPrivate ? 'on' : ''} onClick={() => setIsPrivate(false)}><Globe size={15} />مهمة عادية</button>
                <button type="button" className={isPrivate ? 'on' : ''} onClick={() => setIsPrivate(true)}><Lock size={15} />مهمة خاصة</button>
              </div>
            </div>}
          </div>
        </section>

      </div>
    </SidePanel>
  );
};
