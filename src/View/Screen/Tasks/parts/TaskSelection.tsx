import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCheck, Pencil, Send, Trash2, X } from 'lucide-react';
import type { TaskSelection } from './useTaskSelection';
import { DeleteConfirm } from '../../../shared/DeleteConfirm';
import { editableNow } from '../../../../core/functions/editWindow';

/** What is selected, in the bar and the question: tasks (the home page) or appointments */
const WORDS = {
  tasks: { bar: 'تحديد المهام', one: 'المهمة المحددة', many: 'المهام المحددة' },
  appointments: { bar: 'تحديد المواعيد', one: 'الموعد المحدد', many: 'المواعيد المحددة' },
  sections: { bar: 'تحديد الأقسام', one: 'القسم المحدد', many: 'الأقسام المحددة' },
  honors: { bar: 'تحديد التكريمات', one: 'التكريم المحدد', many: 'التكريمات المحددة' },
  roles: { bar: 'تحديد الأدوار', one: 'الدور المحدد', many: 'الأدوار المحددة' },
};

/** The bar while selecting: cancel, select all shown, edit (one selected only), delete (asked first) */
export const TaskSelectionBar: React.FC<{
  s: TaskSelection;
  tasks: { id: number; editable_until?: number | null }[];
  mobile: boolean;
  /** Deleting them (with the right to delete) */
  onDelete?: (ids: number[]) => Promise<void>;
  /** Editing it, when only one is selected (the same form as its ⋮'s «تعديل») */
  onEdit?: (id: number) => void;
  /** «إرسال»: what is selected, in WhatsApp, Messenger, Telegram or by email */
  onSend?: (ids: number[]) => void;
  of?: keyof typeof WORDS;
}> = ({ s, tasks, mobile, onDelete, onEdit, onSend, of = 'tasks' }) => {
  const words = WORDS[of];
  const [asking, setAsking] = useState(false);
  if (!s.active) return null;
  // Only what is shown (a filter may have hidden some)
  const chosen = tasks.filter(s.picked);
  const all = chosen.length === tasks.length;
  // Anyone but a supervisor: only those added in the last ten minutes are edited or deleted
  const picked = chosen.filter(editableNow).map(t => t.id);

  return createPortal(
    <>
      <div className={`tsk-selbar ${mobile ? 'mobile' : ''}`} role="toolbar" aria-label={words.bar}>
        <button type="button" className="tsk-selbar-x" onClick={s.clear} aria-label="إلغاء التحديد"><X size={18} /></button>
        <button type="button" className="tsk-selbar-all" aria-label={all ? 'إلغاء الكل' : 'تحديد الكل'} title={all ? 'إلغاء الكل' : 'تحديد الكل'} onClick={() => s.set(new Set(all ? [] : tasks.map(t => t.id)))}>
          <CheckCheck size={16} /><span>{all ? 'إلغاء الكل' : 'تحديد الكل'}</span>
        </button>
        {onEdit && chosen.length === 1 && picked.length === 1 && (
          <button type="button" className="tsk-selbar-edit" aria-label="تعديل" title="تعديل" onClick={() => { const id = picked[0]; s.clear(); onEdit(id); }}>
            <Pencil size={16} /><span>تعديل</span>
          </button>
        )}
        {onSend && chosen.length > 0 && (
          <button type="button" className="tsk-selbar-edit tsk-selbar-send" aria-label="إرسال" title="إرسال" onClick={() => { const ids = chosen.map(t => t.id); s.clear(); onSend(ids); }}>
            <Send size={16} /><span>إرسال</span>
          </button>
        )}
        {onDelete && <button type="button" className="tsk-selbar-del" disabled={!picked.length} onClick={() => setAsking(true)}><Trash2 size={16} /><span>حذف</span></button>}
      </div>
      {asking && onDelete && (
        <DeleteConfirm
          title={`حذف ${picked.length === 1 ? words.one : `${words.many} (${picked.length})`}؟`}
          onConfirm={async () => { await onDelete(picked); s.clear(); }}
          onClose={() => setAsking(false)}
        />
      )}
    </>,
    document.body,
  );
};
