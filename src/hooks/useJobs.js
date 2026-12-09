import { useCallback, useEffect, useRef, useState } from 'react';
import { createDemoData } from '../data/demo.js';
import { appError, errorMessage } from '../domain/errors.js';
import { flattenRecords, newRecord, reviseRecord } from '../domain/records.js';

export default function useJobs(repository, today) {
  const [records, setRecords] = useState(() => {
    if (repository) return [];
    const data = createDemoData(today);
    return data.jobs.map((job) => ({ ...job, ownerId: 'demo', revision: 0, updatedAt: job.createdAt, tasks: data.tasks.filter((task) => task.jobId === job.id), events: data.events.filter((event) => event.jobId === job.id) }));
  });
  const current = useRef(records);
  current.current = records;
  const [loading, setLoading] = useState(!!repository);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const refresh = useCallback(async () => {
    if (!repository || locked.current) return;
    locked.current = true; setLoading(true); setError('');
    try {
      const result = await repository.load();
      if (active.current) { current.current = result; setRecords(result); }
    } catch (failure) { if (active.current) setError(errorMessage(failure)); }
    finally { locked.current = false; if (active.current) setLoading(false); }
  }, [repository]);
  useEffect(() => { refresh(); }, [refresh]);

  const write = async (operation, apply) => {
    if (locked.current) throw appError('daeumkan/busy', '진행 중인 요청이 끝난 뒤 다시 시도해주세요.');
    locked.current = true; setBusy(true); setError('');
    try {
      const result = await operation();
      if (!active.current) throw appError('daeumkan/session', '화면이 변경되어 결과를 표시하지 않았어요.');
      const next = apply(current.current, result);
      current.current = next; setRecords(next);
      return result;
    } catch (failure) { if (active.current) setError(errorMessage(failure)); throw failure; }
    finally { locked.current = false; if (active.current) setBusy(false); }
  };
  const getRecord = (id) => {
    const record = current.current.find((item) => item.id === id);
    if (!record) throw appError('daeumkan/missing', '공고를 찾지 못했어요. 새로 불러와주세요.');
    return record;
  };
  return {
    ...flattenRecords(records), loading, busy, error, refresh,
    create: (id, value) => write(
      () => repository ? repository.create(id, value) : { ...newRecord(value, 'demo', new Date().toISOString()), id },
      (items, record) => [record, ...items.filter((item) => item.id !== record.id)]),
    update: (id, action, revision = getRecord(id).revision) => write(
      () => repository ? repository.update(id, revision, action) : reviseRecord(getRecord(id), revision, action, new Date().toISOString()),
      (items, record) => items.map((item) => item.id === id ? record : item)),
    remove: (id) => write(
      () => repository ? repository.remove(id, getRecord(id).revision) : undefined,
      (items) => items.filter((item) => item.id !== id)),
  };
}
