import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { todayKey } from './domain/dates.js';
import { createId } from './domain/records.js';
import { errorMessage } from './domain/errors.js';
import { requestDiscard } from './domain/unsavedChanges.js';
import { navigate, useRoute } from './hooks/useRoute.js';
import useFirebaseAuth from './hooks/useFirebaseAuth.js';
import useJobs from './hooks/useJobs.js';
import { FirebaseWorkspaceFactory, PreviewWorkspaceFactory } from './application/WorkspaceFactory.js';
import Layout from './components/Layout.jsx';
import JobForm from './components/JobForm.jsx';
import JobDetail from './components/JobDetail.jsx';
import MemberPrompt from './components/MemberPrompt.jsx';
import { Button, Toast } from './components/ui.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import JobsPage from './pages/JobsPage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';

export default function App() {
  const session = useFirebaseAuth();
  const [demo, setDemo] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const openAuth = (mode = 'login') => { setAuthMode(mode); setDemo(false); navigate('/dashboard'); };
  const workspace = useMemo(() => session.user && session.services ? new FirebaseWorkspaceFactory(session.services, session.user.uid).createWorkspace() : null, [session.user?.uid, session.services]);
  const previewWorkspace = useMemo(() => demo ? new PreviewWorkspaceFactory(todayKey()).createWorkspace() : null, [demo]);
  useEffect(() => { if (session.user) setDemo(false); }, [session.user?.uid]);
  if (session.user && workspace) return <Workspace key={session.user.uid} workspace={workspace} user={session.user} onExit={() => session.services.authSDK.signOut(session.services.auth)} />;
  if (demo && previewWorkspace) return <Workspace key="demo" workspace={previewWorkspace} onExit={() => openAuth('login')} onRequestAuth={openAuth} />;
  return <AuthPage session={session} initialMode={authMode} onDemo={() => { navigate('/dashboard'); setDemo(true); }} />;
}

function Workspace({ workspace, user = null, onExit, onRequestAuth }) {
  const [today, setToday] = useState(() => todayKey());
  const data = useJobs(workspace);
  const [form, setForm] = useState(null);
  const [toast, setToast] = useState(null);
  const [exiting, setExiting] = useState(false);
  const [memberPrompt, setMemberPrompt] = useState(false);
  const [detailEditing, setDetailEditing] = useState(false);
  const editorLock = useRef(false);
  editorLock.current = detailEditing || !!form;
  const route = useRoute();
  useEffect(() => { setForm(null); }, [route]);
  const page = route.startsWith('/jobs') ? 'jobs' : route === '/schedule' || route.startsWith('/schedule/') ? 'schedule' : 'dashboard';
  const selectedId = route.startsWith('/jobs/') ? route.slice(6) : route.startsWith('/schedule/') ? route.slice(10) : null;
  const selectedJob = data.jobs.find((job) => job.id === selectedId);
  const clearToast = useCallback(() => setToast(null), []);
  const preview = workspace.preview;
  const blocked = data.busy || data.loading || exiting || memberPrompt;
  const requireAuth = () => setMemberPrompt(true);
  const allowChange = () => { if (!preview) return true; requireAuth(); return false; };
  const openForm = (job = null) => { if (allowChange()) setForm({ job }); };
  useEffect(() => {
    const notificationObserver = { update(event) {
      if (event.type !== 'saved') return;
      const messages = {
        create: '공고를 저장했어요.',
        edit: '공고를 저장했어요.',
        remove: '공고와 연결된 기록을 삭제했어요.',
        status: `지원 상태를 변경했어요: ${event.record?.status}`,
        taskAdd: '할 일을 추가했어요.',
        taskEdit: '할 일을 수정했어요.',
        taskRemove: '할 일을 삭제했어요.',
        taskAutomation: event.record?.taskAutomation ? '상태에 맞는 기본 할 일을 추가해요.' : '기본 할 일의 자동 추가를 멈췄어요.',
        eventAdd: '일정을 추가했어요.',
        eventEdit: '일정을 수정했어요.',
        eventRemove: '일정을 삭제했어요.',
      };
      if (messages[event.operation]) setToast({ message: messages[event.operation] });
    } };
    return workspace.events.register(notificationObserver);
  }, [workspace, preview]);
  useEffect(() => {
    const refreshDate = () => setToday(todayKey());
    const interval = setInterval(refreshDate, 30_000);
    window.addEventListener('focus', refreshDate);
    return () => { clearInterval(interval); window.removeEventListener('focus', refreshDate); };
  }, []);
  useEffect(() => {
    if (!data.loading && !data.error && selectedId && !selectedJob && window.location.hash.slice(1) === route) {
      navigate(page === 'schedule' ? '/schedule' : '/jobs'); setToast({ message: '해당 공고를 찾지 못했어요.' });
    }
  }, [selectedId, selectedJob, route, page, data.loading, data.error]);

  const saveJob = async (value, editingId, newId, revision) => {
    const record = editingId ? await data.update(editingId, { type: 'edit', value }, revision) : await data.create(newId, value);
    setForm(null); navigate((page === 'schedule' ? '/schedule/' : '/jobs/') + record.id, { saved: true });
  };
  const report = (failure) => failure?.code === 'daeumkan/auth-required' ? requireAuth() : setToast({ message: errorMessage(failure) });
  const runTaskCommand = async (command, undo = false) => {
    if (editorLock.current) return;
    if (!allowChange()) return;
    try {
      const record = undo ? await data.undoCommand(command) : await data.executeCommand(command);
      const completed = record.tasks.find((task) => task.id === command.taskId).completed;
      setToast({ message: completed ? '할 일을 완료했어요.' : '할 일을 다시 준비 목록에 넣었어요.',
        action: { label: '되돌리기', onClick: () => runTaskCommand(command, !undo) } });
    } catch (failure) { report(failure); }
  };
  const toggleTask = async (id, expected) => {
    if (!allowChange()) return;
    try { await runTaskCommand(data.taskCommand(id, expected)); }
    catch (failure) { report(failure); }
  };
  const changeStatus = async (id, status) => {
    if (!allowChange()) return;
    try { await data.update(id, { type: 'status', status, id: createId() }); }
    catch (failure) { report(failure); }
  };
  const deleteJob = async (id) => {
    if (!allowChange()) return;
    try { await data.remove(id); navigate(page === 'schedule' ? '/schedule' : '/jobs'); }
    catch (failure) { report(failure); }
  };
  const exit = async () => {
    if (blocked || !requestDiscard()) return;
    setExiting(true);
    try { await onExit(); }
    catch (failure) { report(failure); setExiting(false); }
  };
  const reload = () => { if (requestDiscard()) { setForm(null); setToast(null); data.refresh(); } };
  return <><Layout page={page} today={today} jobCount={data.jobs.length} onAdd={() => openForm()} preview={preview} user={user} onExit={exit} onRefresh={reload} busy={blocked} readError={!!data.error && !preview}>
    {data.error && <div className="data-error" role="alert"><strong>{data.error}</strong>{!preview && <Button variant="secondary" onClick={reload} disabled={blocked}>새로 불러오기</Button>}</div>}
    {!!data.readIssues?.length && <div className="data-error" role="alert"><div><strong>형식을 확인할 수 없는 기록 {data.readIssues.length}개를 제외하고 불러왔어요.</strong><p>확인이 필요한 기록 ID: {data.readIssues.map((issue) => issue.id).join(', ')}. 원본을 확인·수정한 뒤 새로 불러와주세요.</p></div><Button variant="secondary" onClick={reload} disabled={blocked}>새로 불러오기</Button></div>}
    {data.loading ? <div className="workspace-loading" role="status">나의 지원 기록을 불러오고 있어요…</div> : data.error && !data.jobs.length && !preview ? null : <fieldset className="workspace-controls" disabled={blocked || (!!data.error && !preview)} aria-busy={data.busy}>
      {data.busy && <p className="save-status" role="status">서버에 저장 중…</p>}
      {page === 'dashboard' && <Dashboard {...data} today={today} onToggleTask={toggleTask} onAdd={() => openForm()} preview={preview} />}
      {page === 'jobs' && <JobsPage jobs={data.jobs} today={today} onAdd={() => openForm()} preview={preview} />}
      {page === 'schedule' && <SchedulePage eventUsage={data.eventUsage} jobs={data.jobs} events={data.events} today={today} preview={preview} />}
    </fieldset>}
  </Layout>
    {selectedJob && !form && !data.loading && !memberPrompt && <JobDetail eventUsage={data.eventUsage} key={selectedJob.id} job={selectedJob} today={today} tasks={data.tasks.filter((task) => task.jobId === selectedJob.id)} events={data.events.filter((event) => event.jobId === selectedJob.id)} allEvents={data.events} jobs={data.jobs} onClose={() => navigate(page === 'schedule' ? '/schedule' : '/jobs')} onEdit={openForm} onDelete={deleteJob} onStatus={changeStatus} onToggleTask={toggleTask} onTaskSave={(action, revision) => data.update(selectedJob.id, action, revision)} onEventSave={(action, revision) => data.update(selectedJob.id, action, revision)} busy={blocked} preview={preview} onRequireAuth={requireAuth} onEditingChange={setDetailEditing} />}
    {form && <JobForm job={form.job} jobs={data.jobs} onSave={saveJob} onClose={() => { if (requestDiscard()) setForm(null); }} />}
    {memberPrompt && <MemberPrompt onClose={() => setMemberPrompt(false)} onAuth={onRequestAuth} />}
    <Toast message={toast?.message} action={toast?.action} actionDisabled={blocked || detailEditing || !!form} onClose={clearToast} />
  </>;
}
