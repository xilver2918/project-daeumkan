export const DISCARD_MESSAGE = '현재 페이지를 나가면 작성 중인 내용이 저장되지 않을 수 있어요. 나가시겠어요?';
const drafts = new Set();

export function registerDraft(isDirty) {
  drafts.add(isDirty);
  return () => drafts.delete(isDirty);
}

export const hasUnsavedChanges = () => [...drafts].some((isDirty) => isDirty());
export const draftChanged = (initial, current) => Object.keys(initial).some((key) => initial[key] !== current[key]);

export function requestDiscard(confirm = (message) => window.confirm(message)) {
  return !hasUnsavedChanges() || confirm(DISCARD_MESSAGE);
}

export function protectUnload(event) {
  if (!hasUnsavedChanges()) return;
  event.preventDefault();
  event.returnValue = '';
}
