import React from 'react';
import { Building2, Check, UserRound } from 'lucide-react';
import { KIND_META, type Honor } from '../honorUtils';

/** «وفاء» or «تحفيز» */
export const KindBadge: React.FC<{ h: Honor }> = ({ h }) => {
  const m = KIND_META[h.kind];
  return <span className={`tk-badge soft tone-${m.tone}`}><m.icon size={12} />{m.label}</span>;
};

/** Who was honoured: a person's icon for a member, a building's for someone from outside; ticked when its line is selected */
export const HonorWho: React.FC<{ h: Honor; picked?: boolean }> = ({ h, picked }) => (
  <span className="hn-who">
    {picked && <span className="tsk-pick" aria-label="محدد"><Check size={12} strokeWidth={3} /></span>}
    <i aria-hidden="true">{h.is_member ? <UserRound size={17} /> : <Building2 size={17} />}</i>
    <b>{h.name}</b>
  </span>
);
