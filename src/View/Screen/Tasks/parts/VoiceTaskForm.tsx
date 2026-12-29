import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Save, Loader2, Mic, UserRound, Shapes, ArrowLeft, RotateCcw, Lock, Globe, AlarmClock, ClipboardList, CalendarClock } from 'lucide-react';
import { SidePanel } from '../../../shared/SidePanel';
import { VoicePlayer } from './VoicePlayer';
import { MembersPicker } from '../../../shared/MembersPicker';
import { VoiceInput } from './VoiceInput';
import { recordInWindow, VOICE_NOTES } from './voiceNote';
import type { TasksAdmin } from '../useTasks';
import { warn, warnUnlessServer } from './formWarn';
import { NATURE_META, type Task, type TaskNature } from '../taskUtils';
import { StepPicker } from './TaskForm';
import { VoiceDays } from './VoiceDays';
import { useAuth } from '../../../../core/context/AuthContext';
import { DateInput } from '../../../shared/DateInput';
import { parseDate, toApiDate, toInputDate } from '../../../shared/dates';

/** The Android app: the voice note in Google's voice window (the phone shares its microphone with no one) */
const IN_WINDOW = Capacitor.isNativePlatform();

/**
 * A voice note, one step at a time (bottom sheets on the phone, dialogs on the computer): first a reminder, a task or an
 * appointment («موعد»: the voice, then its date and time, for me alone — reminded 24 hours and one hour before).
 * A reminder: for me alone (private, no member, no nature to choose): the voice, then its words and its recording.
 * An appointment: its day among the next seven, then the voice, saved at once (VoiceDays).
 * A task: its nature, then is it private, then the voice — the listening one (it records as soon as it opens, the
 * words written as they are said, and stops by itself once the speaker pauses, like Google's voice window), then its
 * words (corrected by typing), its recording and who it is for. Given at once, with no deadline.
 * In the Android app: Google's voice window instead of the listening one.
 * Editing starts on the last one (the recording can be done again from there, its nature and privacy changed).
 */
export const VoiceTaskForm: React.FC<{ c: TasksAdmin; task?: Task; mobile: boolean }> = ({ c, task, mobile }) => {
  const me = String(useAuth().user?.id ?? '');
  // A reminder: for me alone; editing: one given to me alone, private
  const [reminder, setReminder] = useState(() => !!task && !task.appointment && (task.is_reminder ?? (!!task.is_private && String(task.assignee?.id ?? '') === me && (task.assignees?.length ?? 1) <= 1)));
  // An appointment: its date and time
  const [appointment, setAppointment] = useState(!!task?.appointment);
  const [when, setWhen] = useState(task?.appointment ? toInputDate(task.due_at) : '');
  const [step, setStep] = useState<'what' | 'days' | 'nature' | 'private' | 'listen' | 'details'>(task ? 'details' : 'what');
  // The last dialog reached once: a choice changed from there goes back to it
  const [reached, setReached] = useState(!!task);
  // Google's voice window open (the Android app)
  const [capturing, setCapturing] = useState(false);
  const [text, setText] = useState(task ? task.details || task.title : '');
  // The voice itself (recorded with its words); editing: the one kept until it is recorded again
  const [audio, setAudio] = useState<Blob | null>(null);
  const [heard, setHeard] = useState(task?.audio_url || '');
  // Its members: one task for several at once; editing: its members, others can be added or removed
  const own = String(task?.assignee?.id ?? '');
  const given = task?.assignees?.map(u => String(u.id));
  const [assignees, setAssignees] = useState<string[]>(given?.length ? given : own ? [own] : []);
  const [nature, setNature] = useState<TaskNature | ''>(task?.nature || '');
  // «مهمة خاصة»: its members, who gave it and the supervisors only
  const [isPrivate, setIsPrivate] = useState(!!task?.is_private);
  const [saving, setSaving] = useState(false);
  const spoken = text.trim();

  // The new recording, to listen to before sending
  useEffect(() => {
    if (!audio) return;
    const url = URL.createObjectURL(audio);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the recording's own link, while it is shown
    setHeard(url);
    return () => URL.revokeObjectURL(url);
  }, [audio]);

  // The Android app: Google's voice window; what it heard replaces the words and the recording (nothing heard: as it was)
  const capture = async () => {
    setCapturing(true);
    try {
      const r = await recordInWindow();
      if (r.text) {
        setText(r.text);
        setAudio(r.audio);
        if (!r.audio) setHeard('');
      } else if (!spoken) c.closeForm();
    } catch {
      warn('تعذر التسجيل، أعد المحاولة');
    } finally {
      setCapturing(false);
    }
  };

  // After the choices: the voice (Google's window in the Android app), or back to the last dialog
  const toVoice = () => {
    if (reached) return setStep('details');
    if (IN_WINDOW) {
      setReached(true);
      setStep('details');
      capture();
    } else setStep('listen');
  };

  const save = async () => {
    // Choices: their message in a snackbar
    // One task for all of them: its first member stays first while still chosen
    // A reminder: me alone
    const members = reminder || appointment ? [me] : assignees.includes(own) ? [own, ...assignees.filter(a => a !== own)] : assignees;
    if (!members.length || !members[0]) return warn('اختر المكلّف');
    if (!reminder && !appointment && !nature) return warn('اختر طبيعة التنبيه');
    if (appointment && !when) return warn('حدد تاريخ الموعد ووقته');
    if (appointment && toInputDate(task?.due_at) !== when && (parseDate(when)?.getTime() ?? 0) <= Date.now()) return warn('موعد فات وقته');
    setSaving(true);
    try {
      await c.save({
        ...(task ? { id: task.id } : {}),
        // A long note: its start as the title, all of it in the details
        title: spoken.length > 200 ? `${spoken.slice(0, 197)}…` : spoken,
        details: spoken.length > 200 ? spoken : null,
        kind: 'voice',
        nature: (nature || 'internal') as TaskNature,
        assignee_id: Number(members[0]),
        assignee_ids: members.map(Number),
        // A reminder or a timed appointment: mine alone, private
        is_private: reminder || appointment || isPrivate,
        ...(appointment ? { appointment_at: toApiDate(when) } : {}),
        audio,
      });
    } catch (e) {
      warnUnlessServer(e);
    } finally {
      setSaving(false);
    }
  };

  if (step === 'what') {
    return (
      <StepPicker
        className="pg-entry-dlg tsk-add-dlg" mobile={mobile} title="تنبيه صوتي" question="تذكير، مهمة أم موعد؟" icon={Mic} step={1} steps={reminder || appointment ? 1 : 3} value={reminder ? 'reminder' : appointment ? 'appointment' : undefined}
        options={[
          { key: 'reminder', label: 'تذكير', tone: 'orange', icon: AlarmClock },
          { key: 'task', label: 'مهمة', tone: 'nature', icon: ClipboardList },
          { key: 'appointment', label: 'موعد توقيتي', tone: 'blue', icon: CalendarClock },
        ]}
        onClose={c.closeForm}
        onPick={k => {
          setReminder(k === 'reminder');
          setAppointment(k === 'appointment');
          if (k === 'task') return setStep('nature');
          if (k === 'appointment') return setStep('days');
          toVoice();
        }}
      />
    );
  }
  // An appointment: its day, then the voice, saved at once (see VoiceDays); this form only when it could not be
  if (step === 'days') {
    return (
      <VoiceDays
        c={c} me={me} mobile={mobile}
        onBack={() => { setAppointment(false); setStep('what'); }}
        onCorrect={(said, voice, at) => { setText(said); setAudio(voice); setWhen(at); setReached(true); setStep('details'); }}
      />
    );
  }
  if (step === 'nature') {
    return (
      <StepPicker
        className="pg-entry-dlg tsk-add-dlg" mobile={mobile} title="تنبيه صوتي" question="ما طبيعة التنبيه؟" icon={Shapes} step={2} steps={3} value={nature || undefined}
        options={(Object.keys(NATURE_META) as TaskNature[]).map(n => ({ key: n, label: NATURE_META[n].label, tone: 'nature', icon: NATURE_META[n].icon }))}
        onClose={reached ? () => setStep('details') : c.closeForm}
        onBack={reached ? undefined : () => setStep('what')}
        onPick={n => { setNature(n as TaskNature); setStep(reached ? 'details' : 'private'); }}
      />
    );
  }
  if (step === 'private') {
    return (
      <StepPicker
        className="pg-entry-dlg tsk-add-dlg" mobile={mobile} title="تنبيه صوتي" question="هل المهمة خاصة؟" icon={Lock} step={3} steps={3} value={isPrivate ? 'private' : 'public'}
        options={[
          { key: 'public', label: 'مهمة عادية', tone: 'green', icon: Globe },
          { key: 'private', label: 'مهمة خاصة', tone: 'red', icon: Lock },
        ]}
        onClose={reached ? () => setStep('details') : c.closeForm}
        onBack={reached ? undefined : () => setStep('nature')}
        onPick={p => { setIsPrivate(p === 'private'); toVoice(); }}
      />
    );
  }

  if (step === 'listen') {
    return (
      <SidePanel
        mobile={mobile}
        sheet
        layer={2}
        size="sm"
        icon={Mic}
        title={reminder ? 'تذكير صوتي' : appointment ? 'موعد توقيتي' : 'تنبيه صوتي'}
        onClose={c.closeForm}
        footer={(
          <>
            {!mobile && <button type="button" className="btn-cancel tk-dlg-btn" onClick={c.closeForm}>إلغاء</button>}
            <button type="button" className={`tk-btn primary ${mobile ? 'block' : 'tk-dlg-btn'}`} onClick={() => { setReached(true); setStep('details'); }} disabled={!spoken}>
              التالي<ArrowLeft size={17} />
            </button>
          </>
        )}
      >
        <div className="tk-form calm">
          <VoiceInput value={text} onChange={setText} onAudio={setAudio} autoStart once onDone={() => { if (text.trim()) { setReached(true); setStep('details'); } }} />
        </div>
      </SidePanel>
    );
  }

  return (
    <SidePanel
      mobile={mobile}
      sheet
      layer={2}
      size="sm"
      icon={reminder ? AlarmClock : appointment ? CalendarClock : Mic}
      title={task ? (reminder ? 'تعديل التذكير' : appointment ? 'تعديل الموعد التوقيتي' : 'تعديل التنبيه الصوتي') : reminder ? 'تذكير صوتي' : appointment ? 'موعد توقيتي' : 'تنبيه صوتي'}
      onClose={c.closeForm}
      footer={(
        <>
          {!mobile && <button type="button" className="btn-cancel tk-dlg-btn" onClick={c.closeForm}>إلغاء</button>}
          <button type="button" className={`tk-btn primary ${mobile ? 'block' : 'tk-dlg-btn'}`} onClick={save} disabled={saving || capturing || !spoken}>
            {saving ? <Loader2 size={17} className="tk-spin" /> : <Save size={17} />}
            {task ? 'حفظ التعديلات' : reminder ? 'حفظ التذكير' : appointment ? 'حفظ الموعد' : 'إرسال التنبيه'}
          </button>
        </>
      )}
    >
      <div className="tk-form calm">
        <div className="tk-field">
          <span className="tk-label"><Mic size={14} />{reminder ? 'التذكير' : appointment ? 'الموعد' : 'التنبيه'}</span>
          {/* What was heard, corrected by typing */}
          {capturing && !spoken
            ? <p className="tsk-voice-quote"><Loader2 size={18} className="tk-spin" /></p>
            : <textarea className="tk-input tsk-voice-edit" value={text} onChange={e => setText(e.target.value)} rows={3} placeholder="نص التنبيه" aria-label="نص التنبيه" />}
          {heard && <VoicePlayer src={heard} />}
          {VOICE_NOTES && <button
            type="button"
            className="tk-btn ghost sm"
            disabled={capturing}
            onClick={() => {
              if (IN_WINDOW) return capture();
              setText('');
              setAudio(null);
              setHeard('');
              setStep('listen');
            }}
          >
            {capturing ? <Loader2 size={15} className="tk-spin" /> : <RotateCcw size={15} />}إعادة التسجيل
          </button>}
        </div>

        {/* An appointment: its date and time */}
        {appointment && (
          <label className="tk-field">
            <span className="tk-label"><CalendarClock size={14} />تاريخ الموعد ووقته</span>
            <DateInput className="tk-input" type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} aria-label="تاريخ الموعد ووقته" />
          </label>
        )}

        {!reminder && !appointment && <MembersPicker label="المكلّفون" icon={UserRound} value={assignees} users={c.users} onChange={setAssignees} placeholder="اختر عضواً أو أكثر" />}

        {/* Its two choices, as a new task's: a tap goes back to change one (a reminder: none) */}
        {!reminder && !appointment && <div className="tsk-step-sum">
          {nature ? (
            <button type="button" className="tone-nature" onClick={() => setStep('nature')} title="تغيير الطبيعة">
              {React.createElement(NATURE_META[nature].icon, { size: 15 })}<span>{NATURE_META[nature].label}</span><em>تغيير</em>
            </button>
          ) : (
            <button type="button" className="tone-nature" onClick={() => setStep('nature')}><Shapes size={15} /><span>اختر الطبيعة</span></button>
          )}
          <button type="button" className={isPrivate ? 'tone-red' : 'tone-green'} onClick={() => setStep('private')} title="خاصة أو عادية">
            {isPrivate ? <Lock size={15} /> : <Globe size={15} />}<span>{isPrivate ? 'مهمة خاصة' : 'مهمة عادية'}</span><em>تغيير</em>
          </button>
        </div>}

      </div>
    </SidePanel>
  );
};
