import React, { useState } from 'react';
import { ArrowRight, Award, Briefcase, Building2, CalendarDays, Gift, Loader2, Save, UserRound, Users } from 'lucide-react';
import { SidePanel } from '../../../shared/SidePanel';
import { AppSelect, UserPicker } from '../../../shared/FormBits';
import { DateInput } from '../../../shared/DateInput';
import { StepPicker } from '../../Tasks/parts/TaskForm';
import { showSnackbar } from '../../../../core/functions/Snacpar';
import type { HonorsController } from '../useHonors';
import { KIND_META, dayText, type Honor, type HonorKind } from '../honorUtils';

type Step = 'side' | 'who' | 'kind' | 'details';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const warn = (text: string) => showSnackbar('خطأ', text, '#ef4444');

/**
 * A new line, one dialog after the other: from inside the club or outside, who (a member picked, or a name written),
 * loyalty or encouragement, then what they gave, the appreciation and its day (or its meeting). Editing opens on the
 * last one, its two buttons going back to who and to the kind.
 */
export const HonorForm: React.FC<{ c: HonorsController; honor: Honor | null; mobile: boolean }> = ({ c, honor, mobile }) => {
  const [step, setStep] = useState<Step>(honor ? 'details' : 'side');
  const [inside, setInside] = useState(honor?.is_member ?? true);
  const [member, setMember] = useState(honor?.individual_id ? String(honor.individual_id) : '');
  const [name, setName] = useState(honor && !honor.is_member ? honor.name : '');
  const [kind, setKind] = useState<HonorKind | undefined>(honor?.kind);
  const [contribution, setContribution] = useState(honor?.contribution || '');
  const [appreciation, setAppreciation] = useState(honor?.appreciation || '');
  const [when, setWhen] = useState<'date' | 'meeting'>(honor?.meeting ? 'meeting' : 'date');
  const [date, setDate] = useState(honor?.date || today());
  const [meeting, setMeeting] = useState(honor?.meeting ? String(honor.meeting.id) : '');
  const [saving, setSaving] = useState(false);

  const title = honor ? 'تعديل التكريم' : 'تكريم جديد';
  // A member deleted since: the line keeps their name, and can be saved as it is
  const gone = !!honor && honor.is_member && !honor.individual_id && inside && !member;
  const who = inside ? (c.options.members.find(m => String(m.id) === member)?.name || (honor?.is_member ? honor.name : '')) : name.trim();

  if (step === 'side') {
    return (
      <StepPicker
        mobile={mobile} title={title} question="من داخل النادي أو من خارجه؟" icon={Award} step={1} steps={4}
        value={honor ? (inside ? 'in' : 'out') : undefined}
        options={[
          { key: 'in', label: 'من داخل النادي', tone: 'blue', icon: Users },
          { key: 'out', label: 'من خارج النادي', tone: 'orange', icon: Building2 },
        ]}
        onPick={k => { setInside(k === 'in'); setStep('who'); }}
        onBack={honor ? () => setStep('details') : undefined}
        onClose={c.closeForm}
      />
    );
  }

  if (step === 'who') {
    const next = () => {
      if (inside && !member && !gone) return warn('اختر العضو');
      if (!inside && !name.trim()) return warn('اكتب الاسم أو المؤسسة');
      setStep(kind ? 'details' : 'kind');
    };
    return (
      <SidePanel
        mobile={mobile}
        size="sm"
        icon={Award}
        title={title}
        onClose={c.closeForm}
        footer={(
          <>
            <button type="button" className="btn-cancel tk-dlg-btn tsk-step-back" onClick={() => setStep('side')}><ArrowRight size={16} />رجوع</button>
            <button type="button" className="tk-btn primary tk-dlg-btn" onClick={next}>التالي</button>
          </>
        )}
      >
        <div className="tk-form calm hn-form">
          {inside ? (
            <UserPicker mobile={mobile} label="العضو" icon={UserRound} value={member} users={c.options.members} placeholder={gone ? honor.name : ''} onChange={setMember} />
          ) : (
            <label className="tk-field">
              <span className="tk-label"><Building2 size={14} />الاسم أو المؤسسة</span>
              <input className="tk-input" value={name} maxLength={255} autoFocus onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') next(); }} />
            </label>
          )}
        </div>
      </SidePanel>
    );
  }

  if (step === 'kind') {
    return (
      <StepPicker
        mobile={mobile} title={title} question="وفاء أو تحفيز؟" icon={Award} step={3} steps={4}
        value={kind}
        options={(Object.keys(KIND_META) as HonorKind[]).map(k => ({ key: k, ...KIND_META[k] }))}
        onPick={k => { setKind(k as HonorKind); setStep('details'); }}
        onBack={() => setStep(honor ? 'details' : 'who')}
        onClose={c.closeForm}
      />
    );
  }

  const save = async () => {
    if (!contribution.trim()) return warn('اكتب ماذا قدّم');
    if (!appreciation.trim()) return warn('اكتب نوع التقدير');
    if (when === 'date' && !date) return warn('اختر تاريخ التكريم');
    if (when === 'meeting' && !meeting) return warn('اختر الاجتماع');
    setSaving(true);
    try {
      await c.save({
        ...(honor ? { id: honor.id } : {}),
        kind,
        is_member: inside,
        individual_id: inside && member ? Number(member) : null,
        name: inside ? null : name.trim(),
        contribution: contribution.trim(),
        appreciation: appreciation.trim(),
        honored_on: when === 'date' ? date : null,
        meeting_id: when === 'meeting' ? Number(meeting) : null,
      });
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const meta = KIND_META[kind!];
  return (
    <SidePanel
      mobile={mobile}
      icon={Award}
      title={title}
      onClose={c.closeForm}
      footer={(
        <>
          {!mobile && <button type="button" className="btn-cancel tk-dlg-btn" onClick={c.closeForm}>إلغاء</button>}
          <button type="button" className={`tk-btn primary ${mobile ? 'block' : 'tk-dlg-btn'}`} onClick={save} disabled={saving}>
            {saving ? <Loader2 size={17} className="tk-spin" /> : <Save size={17} />}
            {honor ? 'حفظ التعديلات' : 'تأكيد'}
          </button>
        </>
      )}
    >
      <div className="tk-form calm hn-form">
        {/* What was chosen before: a tap goes back to it */}
        <div className="tsk-step-sum">
          <button type="button" onClick={() => setStep('side')}>{inside ? <UserRound size={15} /> : <Building2 size={15} />}{who}</button>
          <button type="button" className={`tone-${meta.tone}`} onClick={() => setStep('kind')}><meta.icon size={15} />{meta.label}</button>
        </div>

        <label className="tk-field">
          <span className="tk-label"><Gift size={14} />ماذا قدّم</span>
          <input className="tk-input" value={contribution} maxLength={5000} onChange={e => setContribution(e.target.value)} />
        </label>

        <label className="tk-field">
          <span className="tk-label"><Award size={14} />نوع التقدير</span>
          <input className="tk-input" value={appreciation} maxLength={255} onChange={e => setAppreciation(e.target.value)} />
        </label>

        {/* Its day, or the meeting it was given in */}
        <div className="tk-seg two">
          <button type="button" className={when === 'date' ? 'on' : ''} onClick={() => setWhen('date')}><CalendarDays size={15} />تاريخ التكريم</button>
          <button type="button" className={when === 'meeting' ? 'on' : ''} onClick={() => setWhen('meeting')}><Briefcase size={15} />اجتماع</button>
        </div>
        {when === 'date' ? (
          <label className="tk-field">
            <span className="tk-label"><CalendarDays size={14} />تاريخ التكريم</span>
            <DateInput className="tk-input" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </label>
        ) : (
          <AppSelect
            mobile={mobile} label="الاجتماع" icon={Briefcase} value={meeting} placeholder=""
            options={c.options.meetings.map(m => ({ value: String(m.id), label: `${m.topic} — ${dayText(m.date)}` }))}
            onChange={setMeeting}
          />
        )}
      </div>
    </SidePanel>
  );
};
