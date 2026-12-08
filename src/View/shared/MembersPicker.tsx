import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X, type LucideIcon } from 'lucide-react';
import type { PickUser } from './FormBits';
import './MembersPicker.css';

/**
 * Several members at once (a new task given to each): a dropdown whose members sit side by side, each tapped on or
 * off; the ones chosen show in the field as chips. A search when there are many, and «الكل».
 */
export const MembersPicker: React.FC<{
  label: string;
  icon: LucideIcon;
  value: string[];
  users: PickUser[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
}> = ({ label, icon: Icon, value, users, onChange, placeholder = 'اختر الأعضاء' }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);

  // Closed by a tap outside, or Escape
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', key); };
  }, [open]);

  const chosen = users.filter(u => value.includes(String(u.id)));
  const shown = users.filter(u => !q.trim() || u.name.toLowerCase().includes(q.trim().toLowerCase()));
  const all = users.length > 0 && chosen.length === users.length;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter(v => v !== id) : [...value, id]);
  const initial = (name: string) => name.trim().charAt(0) || '؟';

  return (
    <div className="tk-field mp" ref={box}>
      <span className="tk-label"><Icon size={14} />{label}{chosen.length > 1 && <em>({chosen.length})</em>}</span>
      <div
        className={`mp-field ${open ? 'open' : ''}`}
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(o => !o); } }}
      >
        {chosen.length === 0
          ? <span className="mp-placeholder">{users.length ? placeholder : 'جاري التحميل...'}</span>
          : (
            <span className="mp-chips">
              {chosen.map(u => (
                <span key={u.id} className="mp-chip">
                  {u.name}
                  <button type="button" aria-label={`إزالة ${u.name}`} onClick={e => { e.stopPropagation(); toggle(String(u.id)); }}><X size={12} /></button>
                </span>
              ))}
            </span>
          )}
        <ChevronDown size={18} className="mp-caret" />
      </div>

      {open && (
        <div className="mp-panel" role="listbox" aria-multiselectable="true" aria-label={label}>
          <div className="mp-tools">
            {users.length > 6 && (
              <label className="mp-search">
                <Search size={15} />
                <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث عن عضو..." />
              </label>
            )}
            <button type="button" className={`mp-all ${all ? 'on' : ''}`} onClick={() => onChange(all ? [] : users.map(u => String(u.id)))}>
              {all ? 'إلغاء الكل' : 'الكل'}
            </button>
          </div>
          <div className="mp-grid">
            {shown.map(u => {
              const on = value.includes(String(u.id));
              return (
                <button key={u.id} type="button" role="option" aria-selected={on} className={`mp-member ${on ? 'on' : ''}`} onClick={() => toggle(String(u.id))}>
                  <span className="mp-avatar">{on ? <Check size={14} strokeWidth={3} /> : initial(u.name)}</span>
                  <span className="mp-name">{u.name}</span>
                </button>
              );
            })}
            {shown.length === 0 && <p className="mp-none">لا يوجد عضو بهذا الاسم.</p>}
          </div>
          <button type="button" className="mp-done" onClick={() => setOpen(false)}>تم{chosen.length > 0 && ` (${chosen.length})`}</button>
        </div>
      )}
    </div>
  );
};
