import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import path from "node:path";
import zlib from "node:zlib";

const entry = path.join(import.meta.dir, "..", "src", "client.ts");

/** Minified ESM bundle of the SDK client compressed with gzip level 9. */
function gzipBytes(): number {
  const built = spawnSync(
    "esbuild",
    [entry, "--bundle", "--minify", "--format=esm", "--platform=neutral", "--target=es2022"],
    { encoding: "buffer", maxBuffer: 16 * 1024 * 1024 }
  );
  if (built.status !== 0) {
    throw new Error(`esbuild failed: ${String(built.stderr)}`);
  }
  return zlib.gzipSync(built.stdout, { level: 9 }).length;
}

describe("bundle budget", () => {
  test("minified gzipped client stays under 5 KB", () => {
    expect(gzipBytes()).toBeLessThan(5120);
  });
});
