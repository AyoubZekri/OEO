import React, { useState } from 'react';
import { RefreshCw, Search, X, Plus, CalendarClock } from 'lucide-react';
import { useIsMobile } from '../../../core/functions/useIsMobile';
import { TopbarSearch } from '../../widget/TopbarSearch';
import { PageLoader } from '../../shared/PageLoader';
import { MobileAppBar } from '../../Mobile/widgets/MobileAppBar';
import { useMyTasks, useNow } from './useTasks';
import { UpcomingTable } from './parts/TaskTable';
import { UpcomingTaskCard } from './parts/UpcomingTaskCard';
import { TaskChatDialog, TaskDetails } from './parts/TaskDetails';
import { taskMenu } from './parts/taskMenu';
import { TaskForm } from './parts/TaskForm';
import { AppointmentTable } from './parts/AppointmentTable';
import { AppointmentCard } from './parts/AppointmentCard';
import { AppointmentDetails } from './parts/AppointmentDetails';
import { confirmDelete } from '../../shared/confirmDelete';
import { filterUpcoming, hasArrived, isOpen, NO_UPCOMING_FILTER, shortTitle, type Task, type TaskTemplate, type UpcomingFilters } from './taskUtils';
import { UpcomingFilterBar } from './parts/UpcomingFilterBar';
import { parseDate } from '../../shared/dates';
import '../../shared/kit.css';
import '../Travels/Travels.css';
import '../Debts/Debts.css';
import './Tasks.css';
import '../../Mobile/MobileTasks/MobileTasks.css';
import { StateIcon } from '../../widget/StateIcon';

/**
 * Personal space: my appointments — the appointments' tasks given to me that are not on my home page yet (their alert
 * still to come), the soonest first, and when each will show there. A search and the filters (kind, nature, status);
 * each opens its details or its conversation. A table on the computer, cards on phones. «موعد جديد»: an appointment
 * for myself alone; those I added are listed on top, mine to edit or delete in the ten minutes after.
 */
export const MyAppointments: React.FC = () => {
  const c = useMyTasks();
  const isMobile = useIsMobile();
  const now = useNow();
  const [filters, setFilters] = useState<UpcomingFilters>(NO_UPCOMING_FILTER);
  const [chatId, setChatId] = useState<number | null>(null);
  const chatTask = chatId ? c.tasks.find(t => t.id === chatId) : undefined;
  const menu = (t: Task) => taskMenu(t, { open: c.openTask, chat: x => setChatId(x.id) });
  const [viewing, setViewing] = useState<TaskTemplate | null>(null);
  const add = () => c.openForm({ appointment: true });
  // My own appointments: their details, edit and delete (ten minutes)
  const own = {
    onView: (t: TaskTemplate) => setViewing(t),
    onEdit: (t: TaskTemplate) => c.openForm({ template: t }),
    onDelete: async (t: TaskTemplate) => { if (await confirmDelete('حذف الموعد؟', shortTitle(t.title))) c.remove(t.id, true); },
  };
  const mine = c.templates.length > 0 && (
    <section className="tsk-sec">
      <h3 className="tsk-sec-head"><span className="tsk-sec-icon"><CalendarClock size={16} /></span>مواعيدي<b>{c.templates.length}</b></h3>
      {isMobile
        ? <div className="tk-list">{c.templates.map(t => <AppointmentCard key={t.id} t={t} {...own} />)}</div>
        : <div className="table-pagination-wrapper"><AppointmentTable templates={c.templates} {...own} /></div>}
    </section>
  );

  const upcoming = c.tasks
    .filter(t => t.kind === 'scheduled' && isOpen(t) && !hasArrived(t, now))
    .sort((a, b) => (parseDate(a.alert_at)?.getTime() ?? 0) - (parseDate(b.alert_at)?.getTime() ?? 0));
  const visible = filterUpcoming(upcoming, filters);

  const list = c.loading && !c.tasks.length ? <PageLoader mobile={isMobile} text="جاري تحميل المواعيد..." />
    : c.error ? (
      <div className="tk-state">
        <StateIcon failed />
        <button type="button" className="tk-btn ghost sm" onClick={() => c.reload()}><RefreshCw size={15} />إعادة المحاولة</button>
      </div>
    ) : visible.length === 0 ? (
      <StateIcon />
    ) : isMobile ? (
      <div className="tsk-hcards tsk-ucards">{visible.map(t => <UpcomingTaskCard key={t.id} task={t} onOpen={c.openTask} menu={menu(t)} />)}</div>
    ) : (
      <div className="table-pagination-wrapper"><UpcomingTable tasks={visible} onOpen={c.openTask} menu={menu} mine /></div>
    );

  const overlays = (
    <>
      {c.opened && <TaskDetails task={c.opened} mobile={isMobile} onClose={c.closeTask} onChat={() => setChatId(c.opened!.id)} />}
      {chatTask && <TaskChatDialog task={chatTask} mobile={isMobile} onTask={c.replace} onClose={() => setChatId(null)} />}
      {viewing && <AppointmentDetails t={viewing} mobile={isMobile} onClose={() => setViewing(null)} />}
      {c.form && <TaskForm c={c} task={c.form.task} template={c.form.template} appointment={c.form.appointment} mobile={isMobile} selfOnly />}
    </>
  );

  if (isMobile) {
    return (
      <div className="tk-mpage tk-scope">
        <MobileAppBar title="مواعيد" />
        <div className="tk-toolbar">
          <label className="tk-search">
            <Search size={17} />
            <input type="search" value={filters.query} onChange={e => setFilters({ ...filters, query: e.target.value })} placeholder="ابحث بالموعد أو التاريخ..." />
            {filters.query && <button type="button" onClick={() => setFilters({ ...filters, query: '' })} aria-label="مسح البحث"><X size={15} /></button>}
          </label>
          <UpcomingFilterBar tasks={upcoming} value={filters} onChange={setFilters} keys={['source', 'nature', 'status']} mobile />
        </div>
        {mine}
        {list}
        <button type="button" className="tk-fab" onClick={add} aria-label="موعد جديد">
          <Plus size={22} strokeWidth={2.5} />
        </button>
        {overlays}
      </div>
    );
  }

  return (
    <div className="tk-page tk-scope">
      <div className="tk-actions-row">
        <TopbarSearch value={filters.query} onChange={v => setFilters({ ...filters, query: v })} placeholder="ابحث بالموعد أو التاريخ..." />
        <UpcomingFilterBar tasks={upcoming} value={filters} onChange={setFilters} keys={['source', 'nature', 'status']} mobile={false} />
        <button type="button" className="btn-primary" onClick={add}><Plus size={18} />موعد جديد</button>
      </div>
      {mine}
      {list}
      {overlays}
    </div>
  );
};
