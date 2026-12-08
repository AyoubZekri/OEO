import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import './DateInput.css';

type Kind = 'date' | 'datetime-local' | 'time' | 'month';

/**
 * The browsers draw their own date fields in their own language (Arabic: يوم/شهر/سنة, the day first) whatever the
 * page says. This one is ours, the same everywhere: typed year first, then the month, the day and the hour
 * (aaaa/mm/jj hh:mm, in French), with Western digits; the calendar button still opens the browser's (or the phone's)
 * picker. It takes the same props as <input type="date"> and gives the same value (2026-12-04, 2026-12-04T09:30, 09:30,
 * 2026-12), so it replaces it as it is.
 */
type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  type: Kind;
  value?: string | number | readonly string[] | null;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  /** false: no calendar button (a field that already shows its own icon) */
  picker?: boolean;
};

// Each kind: how many digits, where the separators go, its French hint
const MASKS: Record<Kind, { digits: number; hint: string; seps: Record<number, string> }> = {
  date: { digits: 8, hint: 'aaaa/mm/jj', seps: { 4: '/', 6: '/' } },
  'datetime-local': { digits: 12, hint: 'aaaa/mm/jj hh:mm', seps: { 4: '/', 6: '/', 8: ' ', 10: ':' } },
  time: { digits: 4, hint: 'hh:mm', seps: { 2: ':' } },
  month: { digits: 6, hint: 'aaaa/mm', seps: { 4: '/' } },
};

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;
const westernDigits = (s: string) => s.replace(ARABIC_DIGITS, ch => String((ch.charCodeAt(0) & 0xf) % 10));

/** The value («2026-12-04T09:30») as its digits in order («202612040930») */
const digitsOf = (kind: Kind, value: string) => {
  if (!value) return '';
  if (kind === 'time') return value.slice(0, 5).replace(/\D/g, '');
  if (kind === 'month') return value.slice(0, 7).replace(/\D/g, '');
  const [day, time = ''] = value.split('T');
  return (day.replace(/\D/g, '') + (kind === 'datetime-local' ? time.slice(0, 5).replace(/\D/g, '') : '')).slice(0, MASKS[kind].digits);
};

/** Digits typed so far, with their separators («2026/12/0») */
const format = (kind: Kind, digits: string) => {
  const { seps } = MASKS[kind];
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && seps[i]) out += seps[i];
    out += digits[i];
  }
  return out;
};

/** All the digits typed: the value the browser's field would give, or null when it is not a real date / time */
const valueOf = (kind: Kind, d: string): string | null => {
  const n = (from: number, len: number) => Number(d.slice(from, from + len));
  const okTime = (h: number, m: number) => h <= 23 && m <= 59;
  const okDay = (y: number, m: number, day: number) => y >= 1000 && m >= 1 && m <= 12 && day >= 1 && day <= new Date(y, m, 0).getDate();
  if (kind === 'time') return okTime(n(0, 2), n(2, 2)) ? `${d.slice(0, 2)}:${d.slice(2, 4)}` : null;
  if (kind === 'month') return n(0, 4) >= 1000 && n(4, 2) >= 1 && n(4, 2) <= 12 ? `${d.slice(0, 4)}-${d.slice(4, 6)}` : null;
  if (!okDay(n(0, 4), n(4, 2), n(6, 2))) return null;
  const day = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  if (kind === 'date') return day;
  return okTime(n(8, 2), n(10, 2)) ? `${day}T${d.slice(8, 10)}:${d.slice(10, 12)}` : null;
};

export const DateInput: React.FC<Props> = ({ type, value, onChange, name, id, className, style, disabled, readOnly, required, min, max, placeholder, onBlur, picker = true, ...rest }) => {
  const mask = MASKS[type];
  const current = value == null ? '' : String(value);
  const [text, setText] = useState(() => format(type, digitsOf(type, current)));
  const native = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // The value changed from outside (a form filled, cleared): shown as it is
  useEffect(() => {
    const shownValue = valueOf(type, text.replace(/\D/g, ''));
    if (shownValue !== current && !(current === '' && text.replace(/\D/g, '').length < mask.digits && document.activeElement === field.current)) {
      setText(format(type, digitsOf(type, current)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the value itself changes
  }, [current, type]);

  /** Told as the browser's field tells it: an event whose target carries the name and the value */
  const emit = (v: string) => {
    if (!onChange) return;
    const target = { name: name ?? '', value: v, type, id: id ?? '' } as unknown as HTMLInputElement;
    onChange({ target, currentTarget: target } as React.ChangeEvent<HTMLInputElement>);
  };

  const typed = (raw: string) => {
    const digits = westernDigits(raw).replace(/\D/g, '').slice(0, mask.digits);
    setText(format(type, digits));
    if (!digits) {
      if (current) emit('');
      return;
    }
    if (digits.length === mask.digits) {
      const v = valueOf(type, digits);
      if (v && v !== current) emit(v);
    }
  };

  const openPicker = () => {
    const el = native.current;
    if (!el || disabled || readOnly) return;
    try { el.showPicker(); } catch { el.focus(); el.click(); }
  };

  const Icon = type === 'time' ? Clock : CalendarDays;
  const incomplete = text !== '' && valueOf(type, text.replace(/\D/g, '')) === null;

  return (
    <span className={`di ${incomplete ? 'di-bad' : ''} ${picker ? '' : 'di-plain'}`} style={style}>
      <input
        {...rest}
        ref={field}
        id={id}
        name={name}
        className={className}
        type="text"
        inputMode="numeric"
        dir="ltr"
        lang="fr"
        autoComplete="off"
        placeholder={placeholder && /[a-z]/i.test(placeholder) ? placeholder : mask.hint}
        value={text}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        aria-invalid={incomplete || undefined}
        onChange={e => typed(e.target.value)}
        onBlur={e => {
          // Left half typed: back to its value
          if (incomplete || (text && text.replace(/\D/g, '').length < mask.digits)) setText(format(type, digitsOf(type, current)));
          onBlur?.(e);
        }}
      />
      {picker && <button type="button" className="di-btn" tabIndex={-1} onClick={openPicker} disabled={disabled || readOnly} aria-label={type === 'time' ? 'اختيار الوقت' : 'اختيار التاريخ'}>
        <Icon size={16} />
      </button>}
      {/* The browser's / phone's own picker, opened by the button */}
      <input
        ref={native}
        className="di-native"
        type={type}
        lang="ar-u-nu-latn"
        tabIndex={-1}
        aria-hidden="true"
        value={current}
        min={min}
        max={max}
        onChange={e => { setText(format(type, digitsOf(type, e.target.value))); emit(e.target.value); }}
      />
    </span>
  );
};
