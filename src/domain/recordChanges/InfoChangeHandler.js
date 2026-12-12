import { jobFields } from '../recordFields.js';
import { RecordChangeHandler } from './RecordChangeHandler.js';

export class InfoChangeHandler extends RecordChangeHandler {
  constructor() { super(['edit']); }

  apply({ record, action }) { return { ...record, ...jobFields(action.value) }; }
}
