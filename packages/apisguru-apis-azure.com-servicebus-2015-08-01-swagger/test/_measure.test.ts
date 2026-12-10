import { expect, test } from "bun:test";
import { gzipSync } from "node:zlib";
import path from "node:path";
import { buildSync } from "esbuild";

const PKG_DIR = path.resolve(import.meta.dir, "..");
const GZIP_BUDGET_BYTES = 5120;

/**
 * Bundle budget guard: minifies and gzips `src/client.ts` exactly like the
 * release gate (esbuild ESM, neutral platform, es2022) and asserts the
 * sub-5 KB budget.
 */
test("src/client.ts stays within the sub-5 KB gzipped budget", () => {
  const out = buildSync({
    entryPoints: [path.join(PKG_DIR, "src", "client.ts")],
    bundle: true,
    minify: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    write: false,
  });
  const code = out.outputFiles?.[0]?.text ?? "";
  const gzip = gzipSync(Buffer.from(code, "utf8"), { level: 9 }).length;
  expect(gzip).toBeGreaterThan(0);
  expect(gzip).toBeLessThan(GZIP_BUDGET_BYTES);
});
