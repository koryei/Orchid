import { describe, expect, test } from "bun:test";
import path from "node:path";
import zlib from "node:zlib";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";

const ENTRY = path.join(import.meta.dir, "..", "src", "client.ts");
const MAX_GZIP_BYTES = 15_360;

describe("bundle budget", () => {
  test("minified gzipped client stays under 15 KB", async () => {
    const built = await Bun.build({
      entrypoints: [ENTRY],
      minify: true,
      format: "esm",
      target: "browser",
    });
    expect(built.success).toBe(true);
    const output = built.outputs[0];
    if (!output) {
      throw new Error("bundle produced no output");
    }
    const code = await output.text();
    const gzipped = zlib.gzipSync(Buffer.from(code), { level: 9 }).length;
    expect(gzipped).toBeGreaterThan(0);
    expect(gzipped).toBeLessThan(MAX_GZIP_BYTES);
  });

  test("every endpoint has exactly one convenience method on the client", () => {
    const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
    const methods = Object.keys(proto).filter((key) => key !== "constructor");
    expect(methods).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(methods).size).toBe(methods.length);
    for (const method of methods) {
      expect(typeof proto[method]).toBe("function");
    }
  });
});
