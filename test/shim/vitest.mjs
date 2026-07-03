// Minimal vitest-compatible shim: enough for this repo's tests, nothing more.
const registry = [];

export function test(name, fn) { registry.push({ name, fn }); }
export const it = test;
export function describe(_name, fn) { fn(); }

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => deepEqual(a[k], b[k]));
}

const show = (v) => (typeof v === "number" || typeof v === "bigint" ? String(v) : JSON.stringify(v));

function matchers(actual, negate) {
  const check = (pass, msg) => {
    if (pass === negate) throw new Error(`expect ${negate ? "NOT " : ""}${msg}`);
  };
  return {
    toBe: (e) => check(Object.is(actual, e), `toBe: got ${show(actual)}, want ${show(e)}`),
    toEqual: (e) => check(deepEqual(actual, e), `toEqual: got ${show(actual)}, want ${show(e)}`),
    toBeCloseTo: (e, digits = 2) =>
      check(Math.abs(actual - e) < 10 ** -digits / 2, `toBeCloseTo(${digits}): got ${actual}, want ${e}`),
    toBeGreaterThan: (e) => check(actual > e, `toBeGreaterThan: ${actual} > ${e}`),
    toBeGreaterThanOrEqual: (e) => check(actual >= e, `toBeGreaterThanOrEqual: ${actual} >= ${e}`),
    toBeLessThan: (e) => check(actual < e, `toBeLessThan: ${actual} < ${e}`),
    toBeLessThanOrEqual: (e) => check(actual <= e, `toBeLessThanOrEqual: ${actual} <= ${e}`),
    toHaveLength: (n) => check(actual != null && actual.length === n, `toHaveLength: got ${actual?.length}, want ${n}`),
    toBeDefined: () => check(actual !== undefined, "toBeDefined"),
    toBeNull: () => check(actual === null, `toBeNull: got ${show(actual)}`),
    toBeTruthy: () => check(!!actual, `toBeTruthy: got ${show(actual)}`),
    toMatch: (m) =>
      check(typeof actual === "string" && (m instanceof RegExp ? m.test(actual) : actual.includes(m)),
        `toMatch: ${show(actual)} vs ${m}`),
    toContain: (e) =>
      check(Array.isArray(actual) ? actual.some((x) => deepEqual(x, e)) : String(actual).includes(e),
        `toContain: ${show(e)}`),
  };
}

export function expect(actual) {
  return { ...matchers(actual, false), not: matchers(actual, true) };
}

export async function __run() {
  let passed = 0;
  const failures = [];
  for (const t of registry) {
    try { await t.fn(); passed++; }
    catch (err) { failures.push({ name: t.name, err }); }
  }
  return { passed, failures, total: registry.length };
}
