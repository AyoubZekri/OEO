import React, { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { useIsMobile } from '../../../core/functions/useIsMobile';
import { TopbarSearch } from '../../widget/TopbarSearch';
import { CustomDropdown } from '../../widget/CustomDropdown';
import { ItemsPerPageSelector } from '../../widget/ItemsPerPageSelector';
import { Pagination } from '../../widget/Pagination';
import { StateIcon } from '../../widget/StateIcon';
import { PageLoader } from '../../shared/PageLoader';
import { MobileHonors } from '../../Mobile/MobileHonors/MobileHonors';
import { useHonors } from './useHonors';
import { HonorOverlays } from './parts/HonorOverlays';
import { HonorWhen, HonorWho, KindBadge } from './parts/HonorBits';
import { KIND_FILTER, filterHonors, type HonorKind } from './honorUtils';
import '../../shared/kit.css';
import '../Tasks/Tasks.css';
import '../Goals/Goals.css';
import './Honors.css';

// «سجلّ الوفاء والتحفيز»: who was honoured, what they gave, the appreciation and its day, in a table
export const Honors: React.FC = () => {
  const c = useHonors();
  const isMobile = useIsMobile();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'' | HonorKind>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  if (isMobile) return <MobileHonors c={c} />;

  const visible = filterHonors(c.honors, query, kind);
  // A line deleted on the last page: back to the one that exists
  const current = Math.min(page, Math.max(1, Math.ceil(visible.length / perPage)));
  const shown = visible.slice((current - 1) * perPage, current * perPage);

  return (
    <div className="tk-page tk-scope">
      <div className="tk-actions-row tsk-sticky">
        <TopbarSearch value={query} onChange={v => { setQuery(v); setPage(1); }} placeholder="ابحث بالاسم أو المؤسسة" />
        <CustomDropdown<'' | HonorKind> value={kind} options={KIND_FILTER} onChange={k => { setKind(k); setPage(1); }} />
        {c.can('add') && <button type="button" className="btn-primary" onClick={() => c.openForm()}><Plus size={18} />تكريم جديد</button>}
      </div>

      {c.loading && !c.honors.length ? <PageLoader mobile={false} text="جاري تحميل السجلّ..." />
        : c.error ? (
          <div className="tk-state">
            <StateIcon failed />
            <button type="button" className="tk-btn ghost sm" onClick={() => c.reload()}><RefreshCw size={15} />إعادة المحاولة</button>
          </div>
        ) : visible.length === 0 ? (
          <StateIcon />
        ) : (
          <div className="table-pagination-wrapper">
            <ItemsPerPageSelector itemsPerPage={perPage} onItemsPerPageChange={setPerPage} onPageChange={setPage} />
            <div className="members-table-wrapper">
              <table className="custom-table tk-table">
                <thead>
                  <tr>
                    <th>الاسم أو المؤسسة</th>
                    <th>ماذا قدّم</th>
                    <th>نوع التقدير</th>
                    <th>النوع</th>
                    <th>تاريخ التكريم</th>
                    </tr>
                </thead>
                <tbody>
                  {shown.map(h => (
                    <tr key={h.id} className={`tk-row ${c.select.enabled ? 'tsk-selectable' : ''} ${c.select.picked(h) ? 'tsk-picked' : ''}`} tabIndex={0} {...c.select.rowProps(h, () => c.openHonor(h))} onKeyDown={e => { if (e.key === 'Enter') c.openHonor(h); }}>
                      <td data-label="الاسم أو المؤسسة"><HonorWho h={h} picked={c.select.picked(h)} /></td>
                      <td data-label="ماذا قدّم" className="hn-text">{h.contribution}</td>
                      <td data-label="نوع التقدير" className="hn-text">{h.appreciation}</td>
                      <td data-label="النوع"><KindBadge h={h} /></td>
                      <td data-label="تاريخ التكريم"><HonorWhen h={h} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination totalItems={visible.length} itemsPerPage={perPage} currentPage={current} onPageChange={setPage} onItemsPerPageChange={setPerPage} />
          </div>
        )}

      <HonorOverlays c={c} mobile={false} shown={visible} />
    </div>
  );
};
