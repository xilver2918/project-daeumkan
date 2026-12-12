import { InfoChangeHandler } from './InfoChangeHandler.js';
import { StatusChangeHandler } from './StatusChangeHandler.js';
import { TaskChangeHandler } from './TaskChangeHandler.js';
import { EventChangeHandler } from './EventChangeHandler.js';

export function createRecordChangeChain() {
  const first = new InfoChangeHandler();
  first.setNext(new StatusChangeHandler()).setNext(new TaskChangeHandler()).setNext(new EventChangeHandler());
  return first;
}
