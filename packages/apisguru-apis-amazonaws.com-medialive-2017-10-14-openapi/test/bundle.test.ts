import { describe, expect, test } from "bun:test";
import path from "node:path";
import zlib from "node:zlib";

/** Gzipped budget for the minified SDK bundle (sub-5 KB challenge). */
const GZIP_BUDGET = 5120;

function measureClientBundle(): { raw: number; gzip: number } {
  const entry = path.join(import.meta.dir, "..", "src", "client.ts");
  const res = Bun.spawnSync([
    "esbuild",
    entry,
    "--bundle",
    "--minify",
    "--format=esm",
    "--platform=neutral",
    "--target=es2022",
  ]);
  if (res.exitCode !== 0) {
    throw new Error(`esbuild failed: ${res.stderr.toString().slice(0, 500)}`);
  }
  const out = res.stdout.toString();
  return {
    raw: Buffer.byteLength(out, "utf8"),
    gzip: zlib.gzipSync(Buffer.from(out, "utf8"), { level: 9 }).length,
  };
}

describe("bundle budget", () => {
  test("minified gzipped client stays strictly below 5 KB", () => {
    const size = measureClientBundle();
    expect(size.gzip).toBeLessThan(GZIP_BUDGET);
    expect(size.raw).toBeGreaterThan(size.gzip);
  });
});
