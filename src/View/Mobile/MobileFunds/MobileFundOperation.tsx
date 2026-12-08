import React, { useState } from 'react';
import { Save, Loader2, Calendar, FileText, AlertCircle, ChevronDown, ArrowDown, Tag, Wallet } from 'lucide-react';
import { MobileScreen } from '../widgets/MobileScreen';
import { MobileSelect } from '../widgets/MobileSelect';
import { CurrencyInput } from '../../widget/CurrencyInput';
import type { Fund, FundTransaction, TransactionType } from '../../Screen/Funds/fund_model';
import { moneyText } from '../MobileContracts/contractUtils';
import { isoDay } from '../MobileTrainingSessions/sessionUtils';
import { OPERATIONS, fundIcon, balanceOf } from './fundUtils';
import type { DebtPrefill } from '../../Screen/Debts/parts/DebtForm';
import '../MobileEvaluations/MobileEvaluations.css';
import { showSnackbar } from '../../../core/functions/Snacpar';
import { DateInput } from '../../shared/DateInput';

interface MobileFundOperationProps {
  fund: Fund;
  funds: Fund[];
  initialType: TransactionType;
  onSave: (transaction: Omit<FundTransaction, 'id'>) => Promise<void>;
  /** Present when the user may add debts: a deposit that is a loan opens the debt form instead */
  onLoan?: (values: DebtPrefill) => void;
  onClose: () => void;
}

// Phone version of the "new operation" dialog: deposit, withdrawal or transfer (same payload)
export const MobileFundOperation: React.FC<MobileFundOperationProps> = ({ fund, funds, initialType, onSave, onLoan, onClose }) => {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [toFundId, setToFundId] = useState('');
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  // A deposit: is the money a loan (a debt to pay back)?
  const [isLoan, setIsLoan] = useState(false);
  const loan = type === 'إيداع' && isLoan && Boolean(onLoan);

  const meta = fundIcon(fund.icon);
  const others = funds.filter(f => f.id !== fund.id);
  const target = others.find(f => String(f.id) === toFundId);
  const value = parseFloat(amount) || 0;
  const after = balanceOf(fund) + (type === 'إيداع' ? value : -value);

  const errors = {
    to: type === 'تحويل' && !toFundId ? 'اختر الصندوق المحول إليه' : null,
    amount: !(value >= 1) ? 'أدخل المبلغ' : null,
    date: !date ? 'حدد التاريخ' : null,
    description: !description.trim() ? 'اكتب البيان' : null,
  };
  const show = (text: string | null) => (checked && text ? <p className="mfd-form-error"><AlertCircle size={14} /> {text}</p> : null);

  const save = async () => {
    setChecked(true);
    // The fund to transfer to, a choice: a snackbar (the fields to type: their message under them)
    if (errors.to) return showSnackbar('خطأ', errors.to, '#ef4444');
    if (Object.values(errors).some(Boolean)) return;
    // A loan: no deposit of its own, the debt form puts the money into the fund
    if (loan) {
      onLoan!({ amount: value, fundId: String(fund.id), fundName: fund.name, debtDate: date, title: description });
      return;
    }
    setSaving(true);
    await onSave({
      fundId: fund.id,
      type,
      amount: value,
      date,
      description,
      toFundId: type === 'تحويل' ? toFundId : undefined,
    });
    setSaving(false);
  };

  return (
    <MobileScreen
      title="عملية جديدة"
      onBack={onClose}
      layer={2}
      footer={(
        <button type="button" className="me-btn primary" onClick={save} disabled={saving}>
          {saving ? <Loader2 size={18} className="mfd-spin" /> : <Save size={18} />}
          {saving ? 'جاري الحفظ...' : loan ? 'متابعة لتسجيل الدين' : 'تأكيد'}
        </button>
      )}
    >
      {/* The fund and its balance after the operation */}
      <section className={`mfd-mini ic-${meta.value}`}>
        <span className="mfd-card-icon"><meta.icon size={19} /></span>
        <span className="mfd-mini-text">
          <strong>{fund.name}</strong>
          <small>الرصيد الحالي <b dir="ltr">{moneyText(balanceOf(fund))}</b></small>
        </span>
      </section>

      <section className="me-card">
        <h3 className="me-section-title"><span><Tag size={16} /></span>نوع العملية</h3>
        <div className="mfd-types">
          {OPERATIONS.map(op => (
            <button
              key={op.value}
              type="button"
              className={`tone-${op.tone} ${type === op.value ? 'on' : ''}`}
              onClick={() => setType(op.value)}
              disabled={op.value === 'تحويل' && others.length === 0}
            >
              <span><op.icon size={19} /></span>
              <strong>{op.label}</strong>
            </button>
          ))}
        </div>

        {type === 'إيداع' && onLoan && (
          <div className="me-field mfd-loan">
            <span className="me-label">هل هذا المال دين؟</span>
            <div className="mfd-loan-toggle" role="radiogroup">
              <button type="button" role="radio" aria-checked={!isLoan} className={!isLoan ? 'on' : ''} onClick={() => setIsLoan(false)}>لا، مال للنادي</button>
              <button type="button" role="radio" aria-checked={isLoan} className={isLoan ? 'on loan' : ''} onClick={() => setIsLoan(true)}>نعم، دين</button>
            </div>
          </div>
        )}

        {type === 'تحويل' && (
          <>
            <div className="mfd-transfer">
              <div><small>من</small><strong>{fund.name}</strong></div>
              <ArrowDown size={18} />
              <MobileSelect
                label="تحويل إلى"
                icon={Wallet}
                value={toFundId}
                options={others.map(f => ({ value: String(f.id), label: f.name }))}
                onChange={setToFundId}
                renderTrigger={open => (
                  <button type="button" className={`mfd-to ${target ? '' : 'empty'}`} onClick={open}>
                    <span><small>إلى</small><strong>{target?.name || '—'}</strong></span>
                    <ChevronDown size={17} />
                  </button>
                )}
              />
            </div>
          </>
        )}
      </section>

      <section className="me-card">
        <label className="me-field">
          <span className="me-label">المبلغ (د.ج)</span>
          <CurrencyInput className="me-input mfd-big-input" value={amount} onChangeValue={setAmount} inputMode="numeric" />
        </label>
        {show(errors.amount)}
        {value > 0 && (
          <p className={`mfd-after ${after < 0 ? 'neg' : ''}`}>
            الرصيد بعد العملية <b dir="ltr">{moneyText(after)}</b>
          </p>
        )}

        <label className="me-field">
          <span className="me-label"><Calendar size={14} /> التاريخ</span>
          <DateInput className="me-input" type="date" dir="ltr" value={date} onChange={e => setDate(e.target.value)} />
        </label>
        <div className="mfd-quick">
          {([['اليوم', 0], ['أمس', -1]] as const).map(([l, d]) => (
            <button key={l} type="button" className={date === isoDay(d) ? 'active' : ''} onClick={() => setDate(isoDay(d))}>{l}</button>
          ))}
        </div>
        {show(errors.date)}

        <label className="me-field">
          <span className="me-label"><FileText size={14} /> التفاصيل / البيان</span>
          <input className="me-input" type="text" value={description} onChange={e => setDescription(e.target.value)} />
        </label>
        {show(errors.description)}
      </section>
    </MobileScreen>
  );
};
