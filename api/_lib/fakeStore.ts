// In-memory Store with Firestore-like optimistic transactions, used only by tests.
import type { Data, Store, Tx } from './store.js';

export function fakeStore() {
  const docs = new Map<string, { v: number; data: Data }>();
  let commits = 0;
  const store: Store = {
    async run(fn) {
      for (let attempt = 0; attempt < 50; attempt++) {
        const reads = new Map<string, number>();
        const writes: Array<{ path: string; data: Data; create: boolean }> = [];
        let wrote = false;
        const tx: Tx = {
          async get(path) {
            if (wrote) throw new Error('reads must precede writes');
            await Promise.resolve(); // let concurrent requests interleave
            const d = docs.get(path);
            reads.set(path, d?.v ?? 0);
            return d ? structuredClone(d.data) : undefined;
          },
          create(path, data) { wrote = true; writes.push({ path, data, create: true }); },
          set(path, data) { wrote = true; writes.push({ path, data, create: false }); },
        };
        const result = await fn(tx);
        // commit atomically (single synchronous block); abort + retry if anything read changed
        const stale = [...reads].some(([p, v]) => (docs.get(p)?.v ?? 0) !== v);
        const clash = writes.some((w) => w.create && docs.has(w.path));
        if (stale || clash) { if (clash && !stale) throw new Error('ALREADY_EXISTS'); continue; }
        for (const w of writes) docs.set(w.path, { v: (docs.get(w.path)?.v ?? 0) + 1, data: w.data });
        if (writes.length) commits += 1;
        return result;
      }
      throw new Error('too much contention');
    },
  };
  return { store, docs: () => new Map([...docs].map(([k, v]) => [k, v.data])), seed: (path: string, data: Data) => { docs.set(path, { v: 1, data }); }, commits: () => commits };
}