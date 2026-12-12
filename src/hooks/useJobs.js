import { useEffect, useState } from 'react';
import { flattenRecords } from '../domain/records.js';

export default function useJobs(workspace) {
  const [state, setState] = useState(() => workspace.getSnapshot());
  useEffect(() => {
    workspace.activate();
    const dataObserver = { update(event) { if (event.type === 'snapshot') setState(event.snapshot); } };
    const unsubscribe = workspace.events.register(dataObserver);
    setState(workspace.getSnapshot());
    workspace.refresh();
    return () => { unsubscribe(); workspace.deactivate(); };
  }, [workspace]);
  return {
    ...flattenRecords(state.records), loading: state.loading, busy: state.busy, error: state.error, readIssues: state.readIssues, eventUsage: state.eventUsage,
    refresh: () => workspace.refresh(),
    create: (id, value) => workspace.create(id, value),
    update: (id, action, revision) => workspace.update(id, action, revision),
    remove: (id) => workspace.remove(id),
    taskCommand: (id, expected) => workspace.taskCommand(id, expected),
    executeCommand: (command) => workspace.commands.execute(command),
    undoCommand: (command) => workspace.commands.undo(command),
  };
}
