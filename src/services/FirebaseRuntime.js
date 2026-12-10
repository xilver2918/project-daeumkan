const creationKey = Symbol('FirebaseRuntime');

export class FirebaseRuntime {
  static #instance;
  #connection;

  constructor(key) {
    if (key !== creationKey) throw new Error('FirebaseRuntime.getInstance()로 연결 관리자를 가져오세요.');
  }

  static getInstance() {
    if (!this.#instance) this.#instance = new FirebaseRuntime(creationKey);
    return this.#instance;
  }

  connect(initialize) {
    if (!this.#connection) {
      this.#connection = Promise.resolve().then(initialize).catch((error) => {
        this.#connection = undefined;
        throw error;
      });
    }
    return this.#connection;
  }
}
