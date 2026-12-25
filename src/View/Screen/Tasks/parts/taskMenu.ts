import { Eye, MessagesSquare, ArrowLeftRight, Pencil, Trash2, ExternalLink, Send } from 'lucide-react';
import type { ActionsMenuItem } from '../../../widget/ActionsMenu';
import { EVENT_LINK, type Task } from '../taskUtils';
import { editableNow } from '../../../../core/functions/editWindow';

/**
 * A task's ⋮ menu (computer table and phone list): its details, its event (an appointment's task), the conversation
 * (with its new messages), and for the management: its status, edit, delete.
 */
export const taskMenu = (t: Task, h: {
  open: (t: Task) => void;
  event?: (t: Task) => void;
  chat?: (t: Task) => void;
  status?: (t: Task) => void;
  edit?: (t: Task) => void;
  remove?: (t: Task) => void;
  /** «إرسال»: its title, date and who it is for, in WhatsApp, Messenger, Telegram or by email */
  share?: (t: Task) => void;
}): ActionsMenuItem[] => [
  { key: 'open', label: 'تفاصيل', icon: Eye, color: '#3b82f6', onClick: () => h.open(t) },
  ...(h.event && t.event ? [{ key: 'event', label: EVENT_LINK[t.event.type].open, icon: ExternalLink, color: '#f97316', onClick: () => h.event!(t) }] : []),
  ...(h.chat ? [{ key: 'chat', label: t.unread > 0 ? `المحادثة (${t.unread} جديدة)` : 'المحادثة', icon: MessagesSquare, color: '#f97316', onClick: () => h.chat!(t) }] : []),
  ...(h.status ? [{ key: 'status', label: 'الإنجاز', icon: ArrowLeftRight, color: '#f59e0b', onClick: () => h.status!(t) }] : []),
  ...(h.share ? [{ key: 'share', label: 'إرسال', icon: Send, color: '#0ea5e9', onClick: () => h.share!(t) }] : []),
  ...(h.edit && editableNow(t) ? [{ key: 'edit', label: 'تعديل', icon: Pencil, color: '#10b981', onClick: () => h.edit!(t) }] : []),
  ...(h.remove && editableNow(t) ? [{ key: 'delete', label: 'حذف', icon: Trash2, danger: true, onClick: () => h.remove!(t) }] : []),
];
