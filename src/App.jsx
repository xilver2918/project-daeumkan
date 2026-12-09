import React, { useCallback, useEffect, useState } from 'react';
import { createDemoData } from './data/demo.js';
import { todayKey } from './domain/dates.js';
import { STATUSES } from './domain/jobs.js';
import { navigate, useRoute } from './hooks/useRoute.js';
import Layout from './components/Layout.jsx';
import JobForm from './components/JobForm.jsx';
import JobDetail from './components/JobDetail.jsx';
import { Toast } from './components/ui.jsx';
import Dashboard from './pages/Dashboard.jsx';
import JobsPage from './pages/JobsPage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';

export default function App() {
  const [today, setToday] = useState(() => todayKey());
  const [data, setData] = useState(() => createDemoData(today));
  const [form, setForm] = useState(null);
  const [toast, setToast] = useState(null);
  const route = useRoute();
  const page = route.startsWith('/jobs') ? 'jobs' : route === '/schedule' ? 'schedule' : 'dashboard';
  const selectedId = route.startsWith('/jobs/') ? route.slice(6) : null;
  const selectedJob = data.jobs.find((job) => job.id === selectedId);
  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    const refreshDate = () => setToday(todayKey());
    const interval = setInterval(refreshDate, 30_000);
    window.addEventListener('focus', refreshDate);
    return () => { clearInterval(interval); window.removeEventListener('focus', refreshDate); };
  }, []);

  useEffect(() => {
    if (selectedId && !selectedJob && window.location.hash.slice(1) === route) { navigate('/jobs'); setToast({ message: '해당 공고를 찾지 못했어요.' }); }
  }, [selectedId, selectedJob, route]);

  const saveJob = (value, editingId) => {
    const now = new Date().toISOString();
    const id = editingId ?? crypto.randomUUID();
    setData((current) => ({ ...current, jobs: editingId ? current.jobs.map((job) => job.id === editingId ? { ...job, ...value, id, status: job.status, history: job.history, updatedAt: now } : job) : [{ ...value, id, status: '관심', history: [], createdAt: now, updatedAt: now }, ...current.jobs] }));
    setForm(null); navigate(`/jobs/${id}`);
    setToast({ message: editingId ? '미리보기 공고 정보를 수정했어요.' : '미리보기 목록에 새로운 기회를 담았어요.' });
  };

  const toggleTask = (id) => {
    const task = data.tasks.find((item) => item.id === id);
    if (!task) return;
    const next = !task.completed;
    setData((current) => ({ ...current, tasks: current.tasks.map((item) => item.id === id ? { ...item, completed: next } : item) }));
    setToast({ message: next ? '할 일을 완료했어요. 한 칸 더 나아갔네요.' : '할 일을 다시 준비 목록에 넣었어요.', action: { label: '되돌리기', onClick: () => { setData((current) => ({ ...current, tasks: current.tasks.map((item) => item.id === id && item.completed === next ? { ...item, completed: !next } : item) })); setToast(null); } } });
  };

  const changeStatus = (id, status) => {
    if (!STATUSES.includes(status)) return;
    const job = data.jobs.find((item) => item.id === id);
    if (!job || job.status === status) return;
    setData((current) => ({ ...current, jobs: current.jobs.map((item) => item.id === id ? { ...item, status, updatedAt: new Date().toISOString(), history: [...item.history, { id: crypto.randomUUID(), from: item.status, to: status, at: new Date().toISOString() }] } : item) }));
    setToast({ message: `지원 상태를 변경했어요: ${status}` });
  };

  const deleteJob = (id) => {
    setData((current) => ({ jobs: current.jobs.filter((item) => item.id !== id), tasks: current.tasks.filter((item) => item.jobId !== id), events: current.events.filter((item) => item.jobId !== id) }));
    navigate('/jobs'); setToast({ message: '공고와 연결된 기록을 미리보기에서 삭제했어요.' });
  };

  return <><Layout page={page} today={today} jobCount={data.jobs.length} onAdd={() => setForm({ job: null })}>
    {page === 'dashboard' && <Dashboard {...data} today={today} onToggleTask={toggleTask} onAdd={() => setForm({ job: null })} />}
    {page === 'jobs' && <JobsPage jobs={data.jobs} today={today} onAdd={() => setForm({ job: null })} />}
    {page === 'schedule' && <SchedulePage jobs={data.jobs} events={data.events} today={today} />}
  </Layout>
    {selectedJob && !form && <JobDetail job={selectedJob} today={today} tasks={data.tasks.filter((task) => task.jobId === selectedJob.id)} events={data.events.filter((event) => event.jobId === selectedJob.id)} onClose={() => navigate('/jobs')} onEdit={(job) => setForm({ job })} onDelete={deleteJob} onStatus={changeStatus} onToggleTask={toggleTask} />}
    {form && <JobForm job={form.job} jobs={data.jobs} onSave={saveJob} onClose={() => setForm(null)} />}
    <Toast message={toast?.message} action={toast?.action} onClose={clearToast} />
  </>;
}
