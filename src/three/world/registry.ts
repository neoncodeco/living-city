/** Shared GPU resources are built once, on first use, and released together. */
interface Disposable { dispose(): void }
const cache = new Map<string, unknown>();
const resources = new Set<Disposable>();

export function track<T extends Disposable>(r: T): T {
  resources.add(r);
  return r;
}
export function once<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}
export function disposeWorld() {
  resources.forEach((r) => r.dispose());
  resources.clear();
  cache.clear();
}
export const resourceCount = () => resources.size;

/** Repeatable random numbers, so the city is the same on every visit. */
export function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
