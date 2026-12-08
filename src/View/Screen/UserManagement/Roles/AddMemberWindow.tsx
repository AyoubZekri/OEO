import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useMembersController } from '../../Members/MembersController';
import { MobileMemberForm } from '../../../Mobile/MobileMembers/MobileMemberForm';
import './AddMemberWindow.css';

/**
 * «إضافة» from the role's window (or, with memberId, «تعديل» of one of its members: the same form, filled): the members' add form, with the account's email and password too (as on the users
 * page). The new account comes ticked, so it takes this role when the role is saved.
 * A window on a computer, a full page on a phone, above the role's window; closes once saved or cancelled.
 */
export const AddMemberWindow: React.FC<{ mobile: boolean; onClose: () => void; memberId?: string }> = ({ mobile, onClose, memberId }) => {
  const c = useMembersController();
  const opened = useRef(false);
  const started = useRef(false);

  // Adding: at once. Editing: once the members are loaded, this one's form
  useEffect(() => {
    if (started.current) return;
    if (!memberId) { started.current = true; c.setAccountMode(true); c.openAddMemberDialog(); return; }
    const member = c.members.find(m => String(m.id) === memberId);
    if (member) { started.current = true; c.setAccountMode(true); c.openEditMemberDialog(member); }
  }, [c.members, memberId]); // eslint-disable-line react-hooks/exhaustive-deps -- once, when ready
  useEffect(() => {
    if (c.isAddMemberOpen) opened.current = true;
    else if (opened.current) onClose();
  }, [c.isAddMemberOpen, onClose]);

  if (!c.isAddMemberOpen) return null;
  // Out of the role's form (a form in a form): its own submit stays its own
  const form = <MobileMemberForm controller={c} />;
  const stop = { onSubmit: (e: React.SyntheticEvent) => e.stopPropagation() };
  return createPortal(
    mobile ? (
      <div className="amw-phone" {...stop}>{form}</div>
    ) : (
      <div className="amw-desk-modal" {...stop} onMouseDown={e => { if (e.target === e.currentTarget) c.closeAddMemberDialog(); }}>
        {form}
      </div>
    ),
    document.body,
  );
};
