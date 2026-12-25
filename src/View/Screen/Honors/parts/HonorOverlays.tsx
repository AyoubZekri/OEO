import React from 'react';
import { Award, CalendarDays, Gift } from 'lucide-react';
import { SidePanel } from '../../../shared/SidePanel';
import { TaskSelectionBar } from '../../Tasks/parts/TaskSelection';
import type { HonorsController } from '../useHonors';
import type { Honor } from '../honorUtils';
import { HonorForm } from './HonorForm';
import { HonorWhen, HonorWho, KindBadge } from './HonorBits';

/** One line in full */
const HonorDetails: React.FC<{ c: HonorsController; honor: Honor; mobile: boolean }> = ({ c, honor: h, mobile }) => (
  <SidePanel
    mobile={mobile}
    icon={Award}
    title="تفاصيل التكريم"
    onClose={c.closeHonor}
    footer={mobile ? undefined : <button type="button" className="btn-cancel tk-dlg-btn" onClick={c.closeHonor}>إغلاق</button>}
  >
    <div className="gl-details">
      <section className="tk-card-box hn-details-top"><HonorWho h={h} /><KindBadge h={h} /></section>
      <section className="tk-card-box">
        <h3><Gift size={16} />ماذا قدّم</h3>
        <p className="gl-details-goal">{h.contribution}</p>
      </section>
      <div className="gl-details-facts">
        <section className="tk-card-box">
          <h3><Award size={16} />نوع التقدير</h3>
          <p className="gl-details-goal">{h.appreciation}</p>
        </section>
        <section className="tk-card-box">
          <h3><CalendarDays size={16} />تاريخ التكريم</h3>
          <HonorWhen h={h} />
        </section>
      </div>
    </div>
  </SidePanel>
);

/** The details, the form and the bar of the selected lines over the page (both layouts); shown: the lines listed */
export const HonorOverlays: React.FC<{ c: HonorsController; mobile: boolean; shown: Honor[] }> = ({ c, mobile, shown }) => (
  <>
    {c.viewing && <HonorDetails c={c} honor={c.viewing} mobile={mobile} />}
    {c.form && <HonorForm key={c.form.honor?.id ?? 'new'} c={c} honor={c.form.honor} mobile={mobile} />}
    <TaskSelectionBar
      s={c.select} tasks={shown} mobile={mobile} of="honors"
      onEdit={c.can('edit') ? id => c.openForm(c.honors.find(h => h.id === id)) : undefined}
      onDelete={c.can('delete') ? c.remove : undefined}
    />
  </>
);
