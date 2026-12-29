import React, { useState } from 'react';
import { Plus, ClipboardList, RefreshCw, Mic, Archive, CalendarClock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Approutes } from '../../../core/constant/routes';
import { useIsMobile } from '../../../core/functions/useIsMobile';
import { Pagination } from '../../widget/Pagination';
import { CustomDropdown } from '../../widget/CustomDropdown';
import { TopbarSearch } from '../../widget/TopbarSearch';
import { PageLoader } from '../../shared/PageLoader';
import { MobileHomeTasks } from '../../Mobile/MobileTasks/MobileHomeTasks';
import { useNow, useTasksAdmin } from './useTasks';
import { TaskTable } from './parts/TaskTable';
import { useTaskActions } from './parts/useTaskActions';
import { VOICE_NOTES } from './parts/voiceNote';
import { TaskSelectionBar } from './parts/TaskSelection';
import { useTaskSelection } from './parts/useTaskSelection';
import { filterTasks, homeTasks, KIND_FILTERS, kindOf, NATURE_FILTERS, onHome, presentStatusFilters, STATUS_FILTERS } from './taskUtils';
import '../../shared/kit.css';
import '../Travels/Travels.css';
import '../Debts/Debts.css';
import './Tasks.css';
import { StateIcon } from '../../widget/StateIcon';
import { AddedTodayBar, AddedTodayChip } from './parts/AddedToday';
import { useAddedToday } from './parts/useAddedToday';
import { AppointmentTable } from './parts/AppointmentTable';

const ARCHIVE_PAGE = 10;

/**
 * The management's home page, the tasks whose time came in one table — urgent (red, glowing), appointments (orange: birthdays,
 * matches, trips, meetings, training sessions, or periodic), voice notes (green), normal tasks (white) — and the archive's
 * own table apart at the bottom. An appointment's task shows once its alert time is reached. Phones: MobileHomeTasks.
 */
export const HomeTasks: React.FC = () => {
  const c = useTasksAdmin('tasks');
  const isMobile = useIsMobile();
  const now = useNow();
  const [archivePage, setArchivePage] = useState(1);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [nature, setNature] = useState('');
  const { menu, overlays, chat, share } = useTaskActions(c, isMobile, true);
  // Hold a row to select it, then click the others: deleted together
  // Edit (one selected) and delete are in the selection bar, not in ⋮
  const select = useTaskSelection(c.can('delete') || c.can('edit'));
  // «اليوم»: the tasks and appointments added today, then back to the page as it was
  const added = useAddedToday(c.tasks);
  const navigate = useNavigate();

  if (isMobile) return <MobileHomeTasks c={c} added={added} />;

  // Only what the home page shows (an appointment's task from its alert time on), counted and filtered
  const shown = onHome(c.tasks, now);
  const { live, archive } = homeTasks(filterTasks(shown, status, query, nature, kind), now);
  const statusCount = (v: string) => shown.filter(STATUS_FILTERS.find(f => f.value === v)!.test).length;
  const kindCount = (v: string) => shown.filter(t => !v || kindOf(t) === v).length;
  // A filter changed: the archive from its first page
  const pick = (set: (v: string) => void) => (v: string) => { set(v === 'all' ? '' : v); setArchivePage(1); };
  const archiveShown = archive.slice((archivePage - 1) * ARCHIVE_PAGE, archivePage * ARCHIVE_PAGE);

  const content = c.loading && !c.tasks.length ? <PageLoader mobile={false} text="جاري تحميل المهام..." />
    : c.error ? (
      <div className="tk-state">
        <StateIcon failed />
        <button type="button" className="tk-btn ghost sm" onClick={() => c.reload()}><RefreshCw size={15} />إعادة المحاولة</button>
      </div>
    ) : (
      <div className="tsk-sections">
        <section className="tsk-sec">
          <h3 className="tsk-sec-head tone-blue">
            <span className="tsk-sec-icon"><ClipboardList size={16} /></span>المهام<b>{live.length}</b>
          </h3>
          {live.length
            ? <div className="table-pagination-wrapper"><TaskTable tasks={live} onOpen={c.openTask} menu={menu} tint select={select} onChat={chat} /></div>
            : <StateIcon />}
        </section>

        {archive.length > 0 && (
          <section className="tsk-sec archive">
            <h3 className="tsk-sec-head tone-slate">
              <span className="tsk-sec-icon"><Archive size={16} /></span>المنجزة والملغاة<b>{archive.length}</b>
            </h3>
            <div className="table-pagination-wrapper">
              <TaskTable tasks={archiveShown} onOpen={c.openTask} menu={menu} select={select} onChat={chat} />
              {archive.length > ARCHIVE_PAGE && (
                <Pagination totalItems={archive.length} itemsPerPage={ARCHIVE_PAGE} currentPage={archivePage} onPageChange={setArchivePage} onItemsPerPageChange={() => undefined} />
              )}
            </div>
          </section>
        )}
      </div>
    );

  if (added.open) {
    const { tasks: todayTasks, appointments, templates } = added.list;
    return (
      <div className="tk-page tk-scope">
        <div className="tk-actions-row tsk-sticky"><AddedTodayBar a={added} /></div>
        <div className="tsk-sections tsk-today">
          <section className="tsk-sec">
            <h3 className="tsk-sec-head tone-blue">
              <span className="tsk-sec-icon"><ClipboardList size={16} /></span>المهام<b>{todayTasks.length}</b>
            </h3>
            {todayTasks.length
              ? <div className="table-pagination-wrapper"><TaskTable tasks={todayTasks} onOpen={c.openTask} menu={menu} tint onChat={chat} /></div>
              : <StateIcon />}
          </section>
          <section className="tsk-sec">
            <h3 className="tsk-sec-head tone-orange">
              <span className="tsk-sec-icon"><CalendarClock size={16} /></span>المواعيد<b>{appointments.length + templates.length}</b>
            </h3>
            {appointments.length > 0 && <div className="table-pagination-wrapper"><TaskTable tasks={appointments} onOpen={c.openTask} menu={menu} tint onChat={chat} /></div>}
            {templates.length > 0 && <div className="table-pagination-wrapper"><AppointmentTable templates={templates} onView={() => navigate(Approutes.Tasks)} /></div>}
            {!appointments.length && !templates.length && <StateIcon />}
          </section>
        </div>
        {overlays}
      </div>
    );
  }

  return (
    <div className="tk-page tk-scope">
      {/* The buttons and the filters stay on top while the tasks scroll */}
      <div className="tk-actions-row tsk-sticky">
        <AddedTodayChip a={added} />
        <TopbarSearch value={query} onChange={v => { setQuery(v); setArchivePage(1); }} placeholder="بحث بالمهمة، التفاصيل، المكلّف أو التاريخ..." />
        {/* The filters, named as the home page says them: «الإنجاز» (status), «المهمة» (kind), «التنفيذ» (nature) */}
        <CustomDropdown
          options={presentStatusFilters(shown, status).map(f => ({ value: f.value || 'all', label: `${f.value ? f.label : 'الإنجاز: الكل'} (${statusCount(f.value)})` }))}
          value={status || 'all'}
          onChange={pick(setStatus)}
        />
        <CustomDropdown
          options={KIND_FILTERS.map(f => ({ value: f.value || 'all', label: `${f.value ? f.label : 'المهمة: الكل'} (${kindCount(f.value)})` }))}
          value={kind || 'all'}
          onChange={pick(setKind)}
        />
        <CustomDropdown
          options={NATURE_FILTERS.map(f => ({ value: f.value || 'all', label: f.value ? f.label : 'التنفيذ: الكل' }))}
          value={nature || 'all'}
          onChange={pick(setNature)}
        />
        {c.can('voice') && VOICE_NOTES && <button type="button" className="btn-primary tsk-voice-add" onClick={() => c.openForm({ voice: true })}><Mic size={18} />تنبيه صوتي</button>}
        {(c.can('add') || c.canAppointments('add')) && <button type="button" className="btn-primary" onClick={() => c.openForm()}><Plus size={18} />مهمة جديدة</button>}
      </div>

      {content}
      <TaskSelectionBar s={select} tasks={[...live, ...archiveShown]} mobile={false} onSend={share} onEdit={c.can('edit') ? id => { const t = c.tasks.find(x => x.id === id); if (t) c.openForm({ task: t }); } : undefined} onDelete={c.can('delete') ? c.removeMany : undefined} />
      {overlays}
    </div>
  );
};
