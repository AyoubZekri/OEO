import React, { useState } from 'react';
import { Plus, ClipboardList, RefreshCw, Mic, Archive, CalendarClock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Approutes } from '../../../core/constant/routes';
import { MobileAppBar } from '../widgets/MobileAppBar';
import { PageLoader } from '../../shared/PageLoader';
import { useNow, type TasksAdmin } from '../../Screen/Tasks/useTasks';
import { useTaskActions } from '../../Screen/Tasks/parts/useTaskActions';
import { VOICE_NOTES } from '../../Screen/Tasks/parts/voiceNote';
import { TaskSelectionBar } from '../../Screen/Tasks/parts/TaskSelection';
import { useTaskSelection } from '../../Screen/Tasks/parts/useTaskSelection';
import { filterTasks, homeTasks, onHome, presentStatusFilters } from '../../Screen/Tasks/taskUtils';
import { MobileHomeTaskCard } from './MobileTaskRow';
import { MobileTaskFilters, type TaskFilterState } from './MobileTaskFilters';
import '../../shared/kit.css';
import '../../Screen/Travels/Travels.css';
import '../../Screen/Debts/Debts.css';
import '../../Screen/Tasks/Tasks.css';
import './MobileTasks.css';
import { StateIcon } from '../../widget/StateIcon';
import { AddedTodayBar, AddedTodayChip } from '../../Screen/Tasks/parts/AddedToday';
import type { AddedToday } from '../../Screen/Tasks/parts/useAddedToday';
import { AppointmentCard } from '../../Screen/Tasks/parts/AppointmentCard';
import { useBackCloses } from '../widgets/useBackCloses';

const ARCHIVE_PAGE = 10;

// Phone version of the home page: the search and filters on top (status, kind, nature), the tasks whose time came as
// whole cards in their kind's colour (urgent red, appointments orange, voice notes pale blue, normal white), the
// archive's own list under it, and the two floating buttons (voice note, new task)
export const MobileHomeTasks: React.FC<{ c: TasksAdmin; added: AddedToday }> = ({ c, added }) => {
  const [archiveShownCount, setArchiveShownCount] = useState(ARCHIVE_PAGE);
  const { menu, overlays, chat, share } = useTaskActions(c, true, true);

  const [filters, setFilters] = useState<TaskFilterState>({ query: '', status: '', kind: '', nature: '' });

  const now = useNow();
  // Only what the home page shows (an appointment's task from its alert time on), counted and filtered
  const shown = onHome(c.tasks, now);
  const { live, archive } = homeTasks(filterTasks(shown, filters.status, filters.query, filters.nature, filters.kind), now);
  const archiveShown = archive.slice(0, archiveShownCount);
  // Hold a card to select it, then tap the others: deleted together
  // Edit (one selected) and delete are in the selection bar, not in ⋮
  const select = useTaskSelection(c.can('delete') || c.can('edit'));
  const navigate = useNavigate();
  // «اليوم» open: the phone's back button closes it
  useBackCloses(added.close, !added.open);

  if (added.open) {
    const { tasks: todayTasks, appointments, templates } = added.list;
    return (
      <div className="tk-mpage tk-scope">
        <MobileAppBar title="الرئيسية" />
        <AddedTodayBar a={added} />
        <div className="tsk-sections tsk-today">
          <section className="tsk-sec">
            <h3 className="tsk-sec-head"><span className="tsk-sec-icon"><ClipboardList size={16} /></span>المهام<b>{todayTasks.length}</b></h3>
            {todayTasks.length
              ? <div className="tsk-hcards">{todayTasks.map(t => <MobileHomeTaskCard key={t.id} task={t} onOpen={c.openTask} menu={menu(t)} onChat={chat} />)}</div>
              : <StateIcon />}
          </section>
          <section className="tsk-sec">
            <h3 className="tsk-sec-head"><span className="tsk-sec-icon"><CalendarClock size={16} /></span>المواعيد<b>{appointments.length + templates.length}</b></h3>
            {appointments.length > 0 && <div className="tsk-hcards">{appointments.map(t => <MobileHomeTaskCard key={t.id} task={t} onOpen={c.openTask} menu={menu(t)} onChat={chat} />)}</div>}
            {templates.length > 0 && <div className="tk-list">{templates.map(t => <AppointmentCard key={t.id} t={t} onView={() => navigate(Approutes.Tasks)} />)}</div>}
            {!appointments.length && !templates.length && <StateIcon />}
          </section>
        </div>
        {overlays}
      </div>
    );
  }

  return (
    <div className="tk-mpage tk-scope">
      <MobileAppBar title="الرئيسية" />

      <MobileTaskFilters aside={<AddedTodayChip a={added} mobile />} tasks={shown} value={filters} onChange={setFilters} statuses={presentStatusFilters(shown, filters.status)} />

      {c.loading && !c.tasks.length ? <PageLoader mobile text="جاري تحميل المهام..." />
        : c.error ? (
          <div className="tk-state">
            <StateIcon failed />
            <button type="button" className="tk-btn ghost sm" onClick={() => c.reload()}><RefreshCw size={15} />إعادة المحاولة</button>
          </div>
        ) : (
          <div className="tsk-sections">
            <section className="tsk-sec">
              <h3 className="tsk-sec-head">
                <span className="tsk-sec-icon"><ClipboardList size={16} /></span>المهام<b>{live.length}</b>
              </h3>
              {live.length
                ? <div className="tsk-hcards">{live.map(t => <MobileHomeTaskCard key={t.id} task={t} onOpen={c.openTask} menu={menu(t)} select={select} onChat={chat} />)}</div>
                : <StateIcon />}
            </section>

            {archive.length > 0 && (
              <section className="tsk-sec archive">
                <h3 className="tsk-sec-head">
                  <span className="tsk-sec-icon"><Archive size={16} /></span>المنجزة والملغاة<b>{archive.length}</b>
                </h3>
                <div className="tsk-hcards">{archiveShown.map(t => <MobileHomeTaskCard key={t.id} task={t} onOpen={c.openTask} menu={menu(t)} select={select} onChat={chat} />)}</div>
                {archive.length > archiveShown.length && (
                  <button type="button" className="tk-more" onClick={() => setArchiveShownCount(n => n + ARCHIVE_PAGE)}>عرض المزيد ({archive.length - archiveShown.length})</button>
                )}
              </section>
            )}
          </div>
        )}

      <TaskSelectionBar s={select} tasks={[...live, ...archiveShown]} mobile onSend={share} onEdit={c.can('edit') ? id => { const t = c.tasks.find(x => x.id === id); if (t) c.openForm({ task: t }); } : undefined} onDelete={c.can('delete') ? c.removeMany : undefined} />

      {!select.active && c.can('voice') && VOICE_NOTES && (
        <button type="button" className={`tk-fab ${c.can('add') || c.canAppointments('add') ? 'tsk-fab-voice' : ''}`} onClick={() => c.openForm({ voice: true })} aria-label="تنبيه صوتي">
          <Mic size={22} strokeWidth={2.5} />
        </button>
      )}
      {!select.active && (c.can('add') || c.canAppointments('add')) && (
        <button type="button" className="tk-fab" onClick={() => c.openForm()} aria-label="مهمة جديدة">
          <Plus size={22} strokeWidth={2.5} />
        </button>
      )}

      {overlays}
    </div>
  );
};
