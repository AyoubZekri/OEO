import React, { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { useIsMobile } from '../../../core/functions/useIsMobile';
import { CustomDropdown } from '../../widget/CustomDropdown';
import { TopbarSearch } from '../../widget/TopbarSearch';
import { PageLoader } from '../../shared/PageLoader';
import { MobileAppointments } from '../../Mobile/MobileTasks/MobileAppointments';
import { useTasksAdmin } from './useTasks';
import { AppointmentTable } from './parts/AppointmentTable';
import { TemplateOverlays } from './parts/TemplateOverlays';
import { TaskSelectionBar } from './parts/TaskSelection';
import { useTaskSelection } from './parts/useTaskSelection';
import { APPOINTMENT_FILTERS, filterAppointments, NO_APPOINTMENT_FILTER, type AppointmentFilter, type TaskTemplate } from './taskUtils';
import '../../shared/kit.css';
import '../Travels/Travels.css';
import '../Debts/Debts.css';
import './Tasks.css';
import { StateIcon } from '../../widget/StateIcon';

/**
 * The appointments page (the tasks themselves are on the home page): each one creates its task with every new match /
 * training session / trip / meeting, or every week / month. Like the other pages: the search, the filters (type,
 * nature, state) and «موعد جديد» on one line, then the appointments in a table. Phones: MobileAppointments (cards).
 */
export const Appointments: React.FC<{ tabs?: React.ReactNode }> = ({ tabs }) => {
  const c = useTasksAdmin('templates');
  const isMobile = useIsMobile();
  const [filters, setFilters] = useState<AppointmentFilter>(NO_APPOINTMENT_FILTER);
  const [toDelete, setToDelete] = useState<TaskTemplate | null>(null);
  const [viewingId, setViewingId] = useState<number | null>(null);
  // Hold a row to select it, then click the others: deleted together (as on the home page)
  // Edit (one selected) and delete are in the selection bar, not in ⋮
  const select = useTaskSelection(c.can('delete') || c.can('edit'));

  if (isMobile) return <MobileAppointments c={c} tabs={tabs} />;

  const visible = filterAppointments(c.templates, filters);
  const toggle = c.can('toggle') ? c.toggleTemplate : undefined;
  // Its details: the current one from the list (a change made meanwhile shows)
  const viewing = c.templates.find(t => t.id === viewingId) ?? null;
  const view = (t: TaskTemplate) => setViewingId(t.id);
  // How many each choice would show, with the other filters applied
  const count = (key: keyof AppointmentFilter, value: string) => filterAppointments(c.templates, { ...filters, [key]: value }).length;

  return (
    <div className="tk-page tk-scope">
      {/* The search, the filters and «موعد جديد» stay on top while the appointments scroll */}
      <div className="tk-actions-row tsk-sticky">
        <TopbarSearch value={filters.query} onChange={v => setFilters({ ...filters, query: v })} placeholder="ابحث بالموعد أو المكلّف..." />
        {APPOINTMENT_FILTERS.map(f => (
          <CustomDropdown
            key={f.key}
            options={f.options.map(o => ({ value: o.value || 'all', label: `${o.label} (${count(f.key, o.value)})` }))}
            value={filters[f.key] || 'all'}
            onChange={v => setFilters({ ...filters, [f.key]: v === 'all' ? '' : v })}
          />
        ))}
        {c.can('add') && <button type="button" className="btn-primary" onClick={() => c.openForm()}><Plus size={18} />موعد جديد</button>}
      </div>

      {tabs}

      {c.loading && !c.templates.length ? <PageLoader mobile={false} text="جاري تحميل المواعيد..." />
        : c.error ? (
          <div className="tk-state">
            <StateIcon failed />
            <button type="button" className="tk-btn ghost sm" onClick={() => c.reload()}><RefreshCw size={15} />إعادة المحاولة</button>
          </div>
        ) : visible.length === 0 ? (
          <StateIcon />
        ) : (
          <AppointmentTable templates={visible} select={select} onView={view} onToggle={toggle} />
        )}

      <TaskSelectionBar s={select} tasks={visible} mobile={false} of="appointments" onEdit={c.can('edit') ? id => { const t = c.templates.find(x => x.id === id); if (t) c.openForm({ template: t }); } : undefined} onDelete={c.can('delete') ? c.removeTemplates : undefined} />
      <TemplateOverlays c={c} mobile={false} viewing={viewing} onViewClose={() => setViewingId(null)} toDelete={toDelete} onDeleteClose={() => setToDelete(null)} />
    </div>
  );
};
