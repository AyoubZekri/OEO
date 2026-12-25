import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { AddedToday } from './useAddedToday';

/** The button: «اليوم» and how many were added today; red and ringing, as the messages' button, when some are new */
export const AddedTodayChip: React.FC<{ a: AddedToday; mobile?: boolean }> = ({ a, mobile }) => (
  <button
    type="button"
    className={`tsk-today-chip ${mobile ? 'mobile' : ''} ${a.today ? '' : 'empty'} ${a.fresh ? 'has-new' : ''}`}
    onClick={a.show}
    title="المضاف اليوم"
    aria-label={`المضاف اليوم: ${a.today}`}
  >
    <span>اليوم</span>
    <b>{a.today}</b>
  </button>
);

/** On top of the view: back, and how many */
export const AddedTodayBar: React.FC<{ a: AddedToday }> = ({ a }) => (
  <div className="tsk-today-bar">
    <button type="button" className="tsk-today-back" onClick={a.close} aria-label="رجوع"><ArrowRight size={18} /></button>
    <strong>المضاف اليوم<b>{a.total}</b></strong>
  </div>
);
