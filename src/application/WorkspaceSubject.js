export class WorkspaceSubject {
  #observers = new Set();

  constructor(onError = (error) => console.error('Workspace observer failed:', error)) {
    this.onError = onError;
  }

  register(observer) {
    if (typeof observer?.update !== 'function') throw new TypeError('Observer에는 update 메서드가 필요합니다.');
    this.#observers.add(observer);
    return () => this.unregister(observer);
  }

  unregister(observer) {
    this.#observers.delete(observer);
  }

  notify(event) {
    for (const observer of [...this.#observers]) {
      try { observer.update(event); }
      catch (error) {
        try { this.onError(error); } catch { /* 알림 오류로 저장 성공을 뒤집지 않는다. */ }
      }
    }
  }
}
