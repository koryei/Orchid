import { describe, expect, test } from "bun:test";
import path from "node:path";
import zlib from "node:zlib";

/**
 * Bundle budget guard for the `sub5kb` milestone: the minified gzipped SDK
 * client must stay strictly below 5 KB so the zero-dependency promise holds.
 */
describe("SDK bundle budget", () => {
  test("minified client stays below 5 KB gzipped", async () => {
    const entry = path.join(import.meta.dir, "..", "src", "client.ts");
    const built = await Bun.build({
      entrypoints: [entry],
      minify: true,
      format: "esm",
      target: "browser",
      packages: "bundle",
    });
    expect(built.success).toBe(true);
    const output = built.outputs[0];
    expect(output).toBeDefined();
    const code = await output!.text();
    const gzipBytes = zlib.gzipSync(Buffer.from(code, "utf8"), { level: 9 }).length;
    expect(gzipBytes).toBeLessThan(5120);
  });
});
