import React, { useState } from 'react';
import { Award, Plus, RefreshCw, Search, Tag, X } from 'lucide-react';
import { MobileAppBar } from '../widgets/MobileAppBar';
import { MobileSelect } from '../widgets/MobileSelect';
import { PageLoader } from '../../shared/PageLoader';
import { StateIcon } from '../../widget/StateIcon';
import type { HonorsController } from '../../Screen/Honors/useHonors';
import { HonorOverlays } from '../../Screen/Honors/parts/HonorOverlays';
import { HonorWhen, HonorWho, KindBadge } from '../../Screen/Honors/parts/HonorBits';
import { KIND_FILTER, filterHonors, type HonorKind } from '../../Screen/Honors/honorUtils';

// Phone version of «سجلّ الوفاء والتحفيز»: the search, the kind, then each line as a card
export const MobileHonors: React.FC<{ c: HonorsController }> = ({ c }) => {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'' | HonorKind>('');
  const visible = filterHonors(c.honors, query, kind);

  return (
    <div className="tk-mpage tk-scope">
      <MobileAppBar title="سجلّ الوفاء والتحفيز" />

      <div className="tk-toolbar tsk-sticky-m">
        <label className="tk-search">
          <Search size={17} />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث بالاسم أو المؤسسة" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="مسح البحث"><X size={15} /></button>}
        </label>
        <MobileSelect label="النوع" icon={Tag} value={kind} options={KIND_FILTER} onChange={v => setKind(v as '' | HonorKind)} />
      </div>

      {c.loading && !c.honors.length ? <PageLoader mobile text="جاري تحميل السجلّ..." />
        : c.error ? (
          <div className="tk-state">
            <StateIcon failed />
            <button type="button" className="tk-btn ghost sm" onClick={() => c.reload()}><RefreshCw size={15} />إعادة المحاولة</button>
          </div>
        ) : visible.length === 0 ? (
          <StateIcon />
        ) : (
          <div className="gl-cards">
            {visible.map(h => (
              <article key={h.id} className={`gl-card gl-card-open ${c.select.enabled ? 'tsk-selectable' : ''} ${c.select.picked(h) ? 'tsk-picked' : ''}`} role="button" tabIndex={0} {...c.select.rowProps(h, () => c.openHonor(h))} onKeyDown={e => { if (e.key === 'Enter') c.openHonor(h); }}>
                <header className="gl-card-top">
                  <HonorWho h={h} picked={c.select.picked(h)} />
                  <span className="hn-card-side"><KindBadge h={h} /></span>
                </header>
                <p className="hn-card-text">{h.contribution}</p>
                <footer className="hn-card-foot">
                  <span className="hn-card-award"><Award size={16} />{h.appreciation}</span>
                  <HonorWhen h={h} />
                </footer>
              </article>
            ))}
          </div>
        )}

      {c.can('add') && !c.select.active && (
        <button type="button" className="tk-fab" onClick={() => c.openForm()} aria-label="تكريم جديد"><Plus size={22} strokeWidth={2.5} /></button>
      )}

      <HonorOverlays c={c} mobile shown={visible} />
    </div>
  );
};
