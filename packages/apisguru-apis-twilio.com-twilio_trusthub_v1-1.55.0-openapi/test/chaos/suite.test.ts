import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SDK_ENDPOINTS, buildUrl } from "../../src/client.js";

const CHAOS_DIR = import.meta.dir;

function chaosFiles(): string[] {
  return readdirSync(CHAOS_DIR).filter((file) => file.endsWith(".test.ts"));
}

function declaredTests(file: string): number {
  const source = readFileSync(join(CHAOS_DIR, file), "utf8");
  return [...source.matchAll(/^\s*test\(/gm)].length;
}

describe("chaos suite coverage", () => {
  test("declares at least 25 chaos and OAuth race cases", () => {
    const total = chaosFiles().reduce((sum, file) => sum + declaredTests(file), 0);
    expect(total).toBeGreaterThanOrEqual(25);
  });

  test("every chaos file declares at least one case", () => {
    for (const file of chaosFiles()) {
      expect(declaredTests(file)).toBeGreaterThan(0);
    }
  });

  test("the endpoint manifest is stable and fully addressable", () => {
    expect(SDK_ENDPOINTS.length).toBe(52);
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        const key = match[1];
        if (key) params[key] = "BU1";
      }
      const url = buildUrl("https://trusthub.sandbox.test", endpoint.path, params);
      expect(url.pathname.startsWith("/v1/")).toBe(true);
    }
  });
});
