import { HeartHandshake, Sparkles, type LucideIcon } from 'lucide-react';
import client from '../../../core/api/client';

export { apiError } from '../Travels/travelUtils';

/* eslint-disable @typescript-eslint/no-explicit-any -- request bodies are plain JSON */

export type HonorKind = 'loyalty' | 'motivation';

/** A member of the club who can be honoured */
export interface HonorMember { id: number; name: string }
/** A meeting an honour can be given in */
export interface HonorMeeting { id: number; topic: string; date: string }

export interface Honor {
  id: number;
  kind: HonorKind;
  /** A member of the club; false: a person or an organisation from outside */
  is_member: boolean;
  /** null: from outside, or the member was deleted since */
  individual_id: number | null;
  name: string;
  /** The signed-in user is the one honoured */
  mine?: boolean;
  /** What they gave */
  contribution: string;
  /** The appreciation they received */
  appreciation: string;
  /** Its day («2026-12-20»): the meeting's when it was given in one */
  date: string;
  meeting: HonorMeeting | null;
  created_at: string | null;
  /** Anyone but a supervisor: edited or deleted until then only (ms); null: no limit */
  editable_until?: number | null;
}

export interface HonorOptions { members: HonorMember[]; meetings: HonorMeeting[] }

export const honorApi = {
  list: async (): Promise<Honor[]> => (await client.get('/honors')).data.data,
  options: async (): Promise<HonorOptions> => (await client.get('/honors/options')).data.data,
  save: async (data: Record<string, any>): Promise<Honor> =>
    (await client.post(data.id ? '/honors/update' : '/honors/create', data)).data.data,
  /** Several at once; the ones deleted (those past their ten minutes stay) */
  remove: async (ids: number[]): Promise<number[]> => (await client.post('/honors/delete-many', { ids })).data.ids,
};
/* eslint-enable @typescript-eslint/no-explicit-any */

export const KIND_META: Record<HonorKind, { label: string; tone: string; icon: LucideIcon }> = {
  loyalty: { label: 'وفاء', tone: 'red', icon: HeartHandshake },
  motivation: { label: 'تحفيز', tone: 'green', icon: Sparkles },
};

/** The kind filter's choices */
export const KIND_FILTER: { value: '' | HonorKind; label: string }[] = [
  { value: '', label: 'الكل' },
  { value: 'loyalty', label: KIND_META.loyalty.label },
  { value: 'motivation', label: KIND_META.motivation.label },
];

/** «2026-12-20» → «2026/12/20» */
export const dayText = (day: string) => day.slice(0, 10).replace(/-/g, '/');

/** The latest day first, as the server sends them */
export const sortHonors = (list: Honor[]) => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

/** Search in the name, what they gave, the appreciation and the meeting; and one kind only */
export const filterHonors = (list: Honor[], query: string, kind: '' | HonorKind) => {
  const q = query.trim().toLowerCase();
  return list.filter(h => (!kind || h.kind === kind)
    && (!q || [h.name, h.contribution, h.appreciation, h.meeting?.topic || ''].some(t => t.toLowerCase().includes(q))));
};
