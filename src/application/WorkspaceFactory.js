import { FirestoreJobRepositoryAdapter } from '../services/jobRepository.js';
import { demoRecords, MemoryJobRepository } from '../services/MemoryJobRepository.js';
import { JobFacade } from './JobFacade.js';

export class WorkspaceFactory {
  createRepository() { throw new Error('하위 생성자가 createRepository()를 구현해야 합니다.'); }

  createWorkspace() {
    const repository = this.createRepository();
    return new JobFacade(repository, { preview: this.preview ?? false });
  }
}

export class PreviewWorkspaceFactory extends WorkspaceFactory {
  preview = true;
  constructor(today) { super(); this.today = today; }
  createRepository() { return new MemoryJobRepository(demoRecords(this.today)); }
}

export class FirebaseWorkspaceFactory extends WorkspaceFactory {
  constructor(services, uid) { super(); this.services = services; this.uid = uid; }
  createRepository() { return new FirestoreJobRepositoryAdapter(this.services, this.uid); }
}
