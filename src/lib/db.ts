/**
 * Simple in-memory key-value store for conversation state.
 *
 * In production, replace this with a persistent store (Redis, DynamoDB, etc.)
 * that is shared across server instances. The RunState JSON blobs can be large
 * for long conversations, so set appropriate TTLs in production.
 */

class InMemoryStore<V> {
  readonly #store = new Map<string, V>();

  async get(key: string): Promise<V | undefined> {
    return this.#store.get(key);
  }

  async set(key: string, value: V): Promise<void> {
    this.#store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.#store.delete(key);
  }
}

// Singleton — survives hot-reloads in dev via the globalThis trick
declare global {
  // eslint-disable-next-line no-var
  var __conversationStore: InMemoryStore<string> | undefined;
}

export function db(): InMemoryStore<string> {
  if (!globalThis.__conversationStore) {
    globalThis.__conversationStore = new InMemoryStore<string>();
  }
  return globalThis.__conversationStore;
}
