import { appError } from '../domain/errors.js';

export class ToggleTaskCommand {
  #phase = 'ready';
  #revision;

  constructor(workspace, { jobId, taskId, revision, completed }) {
    this.workspace = workspace;
    this.jobId = jobId;
    this.taskId = taskId;
    this.beforeCompleted = completed;
    this.#revision = revision;
  }

  async execute() {
    if (this.#phase === 'executed') throw appError('daeumkan/command', '이미 실행한 할 일 변경입니다.');
    const record = await this.workspace.update(this.jobId,
      { type: 'task', id: this.taskId, expected: this.beforeCompleted }, this.#revision);
    this.#revision = record.revision;
    this.#phase = 'executed';
    return record;
  }

  async undo() {
    if (this.#phase !== 'executed') throw appError('daeumkan/command', '되돌릴 할 일 변경이 없어요.');
    const record = await this.workspace.update(this.jobId,
      { type: 'task', id: this.taskId, expected: !this.beforeCompleted }, this.#revision);
    this.#revision = record.revision;
    this.#phase = 'undone';
    return record;
  }
}

export class CommandInvoker {
  #running = false;

  async run(command, operation) {
    if (this.#running) throw appError('daeumkan/busy', '진행 중인 요청이 끝난 뒤 다시 시도해주세요.');
    this.#running = true;
    try { return await command[operation](); }
    finally { this.#running = false; }
  }

  execute(command) { return this.run(command, 'execute'); }
  undo(command) { return this.run(command, 'undo'); }
}
