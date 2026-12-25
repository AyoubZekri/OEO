/**
 * May it still be edited or deleted? Anyone but a supervisor («مشرف»): only in the ten minutes after it was added (the
 * server sends until when, in ms); a supervisor: always (their rights decide).
 */
export const editableNow = (x?: { editable_until?: number | null } | null): boolean =>
  !x || x.editable_until == null || Date.now() <= x.editable_until;
