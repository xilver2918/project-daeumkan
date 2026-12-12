import { jobFields } from '../recordFields.js';
import { ActionChangeHandler } from './RecordChangeHandler.js';

export class InfoChangeHandler extends ActionChangeHandler {
  constructor() { super(['edit']); }

  apply({ record, action }) { return { ...record, ...jobFields(action.value) }; }
}
