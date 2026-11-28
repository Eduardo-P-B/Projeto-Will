import { describe, expect, it } from 'vitest';
import { InMemorySessionStore } from '../../../src/main/infrastructure/security/inMemorySessionStore';

describe('InMemorySessionStore', () => {
  it('cria e retorna sessão válida', () => {
    let now = new Date('2026-11-26T10:00:00.000Z');
    const store = new InMemorySessionStore({ ttlMs: 1000, now: () => now });
    const session = store.create({ id: 'u1', name: 'Admin', role: 'admin' });

    expect(store.get()).toEqual(session);
    now = new Date('2026-11-26T10:00:01.000Z');
    expect(store.get()).toBeNull();
  });

  it('clear remove sessão', () => {
    const store = new InMemorySessionStore({ now: () => new Date('2026-11-26T10:00:00.000Z') });
    store.create({ id: 'u1', name: 'Admin', role: 'admin' });
    store.clear();
    expect(store.get()).toBeNull();
  });
});
