import React, { useState } from 'react';
import { ClipboardList, RefreshCw, Archive, Plus } from 'lucide-react';
import { MobileAppBar } from '../widgets/MobileAppBar';
import { PageLoader } from '../../shared/PageLoader';
import type { MobileRowMenuItem } from '../widgets/MobileRowMenu';
import type { useMyTasks } from '../../Screen/Tasks/useTasks';
import { filterTasks, homeTasks, onHome, presentStatusFilters, type Task } from '../../Screen/Tasks/taskUtils';
import { MobileHomeTaskCard } from './MobileTaskRow';
import { MobileTaskFilters, type TaskFilterState } from './MobileTaskFilters';
import '../../shared/kit.css';
import '../../Screen/Travels/Travels.css';
import '../../Screen/Debts/Debts.css';
import '../../Screen/Tasks/Tasks.css';
import './MobileTasks.css';
import { StateIcon } from '../../widget/StateIcon';

const ARCHIVE_PAGE = 10;

// Phone version of the personal space's home page, like the management's but only mine: the search and filters on
// top, the tasks given to me whose time came as whole cards in their kind's colour (who gave each), the archive's own
// list under it. Each opens its details or its conversation — nothing to add here.
export const MobileMyHome: React.FC<{
  c: ReturnType<typeof useMyTasks>;
  now: number;
  menu: (t: Task) => MobileRowMenuItem[];
  overlays: React.ReactNode;
  /** The conversation, from its own button on each card */
  onChat: (t: Task) => void;
  /** A new task for myself */
  onAdd: () => void;
}> = ({ c, now, menu, overlays, onChat, onAdd }) => {
  const [archiveShownCount, setArchiveShownCount] = useState(ARCHIVE_PAGE);
  const [filters, setFilters] = useState<TaskFilterState>({ query: '', status: '', kind: '', nature: '' });

  const shown = onHome(c.tasks, now);
  const { live, archive } = homeTasks(filterTasks(shown, filters.status, filters.query, filters.nature, filters.kind), now);
  const archiveShown = archive.slice(0, archiveShownCount);

  return (
    <div className="tk-mpage tk-scope">
      <MobileAppBar title="الرئيسية" />

      <MobileTaskFilters tasks={shown} value={filters} onChange={setFilters} statuses={presentStatusFilters(shown, filters.status)} />

      {c.loading && !c.tasks.length ? <PageLoader mobile text="جاري تحميل مهامي..." />
        : c.error ? (
          <div className="tk-state">
            <StateIcon failed />
            <button type="button" className="tk-btn ghost sm" onClick={() => c.reload()}><RefreshCw size={15} />إعادة المحاولة</button>
          </div>
        ) : (
          <div className="tsk-sections">
            <section className="tsk-sec">
              <h3 className="tsk-sec-head">
                <span className="tsk-sec-icon"><ClipboardList size={16} /></span>مهامي<b>{live.length}</b>
              </h3>
              {live.length
                ? <div className="tsk-hcards">{live.map(t => <MobileHomeTaskCard key={t.id} task={t} onOpen={c.openTask} menu={menu(t)} mine onChat={onChat} />)}</div>
                : <StateIcon />}
            </section>

            {archive.length > 0 && (
              <section className="tsk-sec archive">
                <h3 className="tsk-sec-head">
                  <span className="tsk-sec-icon"><Archive size={16} /></span>المنجزة والملغاة<b>{archive.length}</b>
                </h3>
                <div className="tsk-hcards">{archiveShown.map(t => <MobileHomeTaskCard key={t.id} task={t} onOpen={c.openTask} menu={menu(t)} mine onChat={onChat} />)}</div>
                {archive.length > archiveShown.length && (
                  <button type="button" className="tk-more" onClick={() => setArchiveShownCount(n => n + ARCHIVE_PAGE)}>عرض المزيد ({archive.length - archiveShown.length})</button>
                )}
              </section>
            )}
          </div>
        )}

      <button type="button" className="tk-fab" onClick={onAdd} aria-label="مهمة جديدة">
        <Plus size={22} strokeWidth={2.5} />
      </button>

      {overlays}
    </div>
  );
};
