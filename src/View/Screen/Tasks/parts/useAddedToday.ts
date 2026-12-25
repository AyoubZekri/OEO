import { useEffect, useMemo, useState } from 'react';
import client from '../../../../core/api/client';
import type { Task, TaskTemplate } from '../taskUtils';

/** What was seen in this view: the tasks' and the appointments' ids («t:12», «a:3») */
const SEEN_KEY = 'kn.addedToday.seenIds';
const readSeen = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { return []; } };
const pad = (n: number) => String(n).padStart(2, '0');
/** Today: "2026-12-22" */
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const on = (created: string | null | undefined, key: string) => (created || '').slice(0, 10) === key;
const newest = <T extends { created_at: string | null }>(a: T, b: T) => (b.created_at || '').localeCompare(a.created_at || '');
/** An appointment's task (its appointment, a coverage's, the program's…) or a timed appointment */
const isAppointment = (t: Task) => t.kind === 'scheduled' || !!t.appointment;

/**
 * «اليوم»: the tasks and the appointments added today, apart from the page's own list and filters.
 * templates: the appointments themselves, when the page has them; otherwise loaded here (none without the right).
 * «جديد»: each one added and not seen in this view yet (by its id: every new one lights the button again).
 */
export const useAddedToday = (tasks: Task[], templates?: TaskTemplate[]) => {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState<TaskTemplate[]>([]);
  const [seen, setSeen] = useState<string[]>(readSeen);

  // The appointments: loaded again each time the tasks reload (something changed) and when the view opens
  useEffect(() => {
    if (templates) return;
    let alive = true;
    client.get('/tasks/templates')
      .then(r => { if (alive) setLoaded((r.data?.data ?? r.data ?? []) as TaskTemplate[]); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [templates, open, tasks]);

  const all = templates ?? loaded;
  const list = useMemo(() => {
    const key = todayKey();
    const added = tasks.filter(t => on(t.created_at, key)).sort(newest);
    return {
      tasks: added.filter(t => !isAppointment(t)),
      appointments: added.filter(isAppointment),
      templates: all.filter(t => on(t.created_at, key)).sort(newest),
    };
  }, [tasks, all]);

  const key = todayKey();
  const today = tasks.filter(t => on(t.created_at, key)).length + all.filter(t => on(t.created_at, key)).length;
  // Today's, by id; one not seen yet lights the button
  const ids = [...tasks.filter(t => on(t.created_at, key)).map(t => `t:${t.id}`), ...all.filter(t => on(t.created_at, key)).map(t => `a:${t.id}`)];
  const fresh = ids.some(id => !seen.includes(id));

  const show = () => { markSeen(); setOpen(true); };
  // Opened: what it shows is seen (today's only are kept)
  const markSeen = () => {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
    setSeen(ids);
  };
  const close = () => { markSeen(); setOpen(false); };

  return { open, show, close, list, today, fresh, total: list.tasks.length + list.appointments.length + list.templates.length };
};
export type AddedToday = ReturnType<typeof useAddedToday>;

