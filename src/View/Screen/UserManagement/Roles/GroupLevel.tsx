import React from 'react';
import './GroupLevel.css';

/** A group's permissions: none on, some, or all */
export type Level = 'none' | 'part' | 'all';

/** What a group's pages give: all on, none, or some (its pages: each one's actions, «view» among them) */
export const levelOf = (pages: Record<string, boolean>[]): Level => {
  const all = pages.flatMap(p => Object.values(p));
  if (all.length && all.every(Boolean)) return 'all';
  return all.some(Boolean) ? 'part' : 'none';
};

const CHOICES: { key: Level; label: string; title: string }[] = [
  { key: 'none', label: 'لا شيء', title: 'إلغاء كل صلاحيات القسم' },
  { key: 'part', label: 'جزئي', title: 'عرض فقط لكل صفحات القسم، ثم اختر ما تريد' },
  { key: 'all', label: 'الكل', title: 'كل صلاحيات القسم' },
];

/**
 * A group's three states, on its bar: «لا شيء», «جزئي», «الكل». The one it is in shows by itself (from its pages)
 * and a tap sets it: «جزئي» pale green, «الكل» deep green.
 */
export const GroupLevel: React.FC<{ level: Level; onPick: (l: Level) => void; disabled?: boolean; label: string }> = ({ level, onPick, disabled, label }) => (
  <span className={`glv glv-${level}`} role="radiogroup" aria-label={label} onClick={e => e.stopPropagation()}>
    {CHOICES.map(c => (
      <button
        key={c.key}
        type="button"
        role="radio"
        aria-checked={level === c.key}
        className={level === c.key ? 'on' : ''}
        title={c.title}
        disabled={disabled}
        onClick={() => onPick(c.key)}
      >
        {c.label}
      </button>
    ))}
  </span>
);
