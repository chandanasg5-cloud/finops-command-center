const VITEST_URL = new URL("./vitest.mjs", import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "vitest") return { url: VITEST_URL, shortCircuit: true };
  // lib/ code uses extensionless relative imports ("./rng"); map them to .ts
  if (/^\.\.?\//.test(specifier) && !/\.[cm]?[jt]sx?$|\.json$/.test(specifier)) {
    try { return await nextResolve(`${specifier}.ts`, context); } catch { /* fall through */ }
  }
  return nextResolve(specifier, context);
}
