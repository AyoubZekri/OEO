import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCan } from '../../../core/functions/useCan';
import { showSnackbar } from '../../../core/functions/Snacpar';
import { useTaskSelection } from '../Tasks/parts/useTaskSelection';
import { apiError, honorApi, sortHonors, type Honor, type HonorOptions } from './honorUtils';

/* eslint-disable @typescript-eslint/no-explicit-any -- form bodies are plain JSON */

/** The loyalty and encouragement register: its lines, what the form picks from, the form and the delete prompt */
export const useHonors = () => {
  const canDo = useCan();
  const can = (action: string) => canDo('honors', action);

  const [honors, setHonors] = useState<Honor[]>([]);
  const [options, setOptions] = useState<HonorOptions>({ members: [], meetings: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // The form: null closed, { honor: null } a new line
  const [form, setForm] = useState<{ honor: Honor | null } | null>(null);
  const [viewing, setViewing] = useState<Honor | null>(null);
  // A line held: selected, then the bar edits it or deletes them all
  const select = useTaskSelection(can('edit') || can('delete'));

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, opts] = await Promise.all([honorApi.list(), honorApi.options()]);
      setHonors(list);
      setOptions(opts);
    } catch (e) {
      setError(apiError(e, 'تعذر تحميل السجلّ'));
    } finally {
      setLoading(false);
    }
  }, []);

  /* eslint-disable-next-line react-hooks/set-state-in-effect -- loading the list from the server */
  useEffect(() => { load(); }, [load]);

  // ?honor=ID (from an alert): its details open once the list is there
  const [params, setParams] = useSearchParams();
  const linked = Number(params.get('honor')) || null;
  useEffect(() => {
    if (!linked || loading) return;
    const honor = honors.find(h => h.id === linked);
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- opened by the link, once */
    if (honor) setViewing(honor);
    setParams({}, { replace: true });
  }, [linked, loading, honors, setParams]);

  /** Throws the server's message so the form can show it */
  const save = async (data: Record<string, any>) => {
    let saved: Honor;
    try {
      saved = await honorApi.save(data);
    } catch (e) {
      throw new Error(apiError(e), { cause: e });
    }
    setHonors(list => sortHonors([saved, ...list.filter(h => h.id !== saved.id)]));
    setForm(null);
  };

  const remove = async (ids: number[]) => {
    try {
      const gone = await honorApi.remove(ids);
      setHonors(list => list.filter(h => !gone.includes(h.id)));
    } catch (e) {
      showSnackbar('خطأ', apiError(e), '#ef4444');
    }
  };

  return {
    can, honors, options, loading, error, reload: load, select,
    form, openForm: (honor: Honor | null = null) => setForm({ honor }), closeForm: () => setForm(null),
    viewing, openHonor: (h: Honor) => setViewing(h), closeHonor: () => setViewing(null),
    save, remove,
  };
};

export type HonorsController = ReturnType<typeof useHonors>;
/* eslint-enable @typescript-eslint/no-explicit-any */
