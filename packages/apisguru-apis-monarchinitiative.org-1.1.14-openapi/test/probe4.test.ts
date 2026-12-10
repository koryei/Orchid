import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

describe("SDK endpoint manifest", () => {
  test("uses only documented HTTP methods", () => {
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST", "PUT"]);
  });

  test("has the expected method distribution", () => {
    const counts: Record<string, number> = {};
    for (const e of SDK_ENDPOINTS) counts[e.method] = (counts[e.method] ?? 0) + 1;
    expect(counts.POST).toBe(12);
    expect(counts.PUT).toBe(1);
    expect(counts.DELETE).toBe(1);
    expect(counts.GET).toBe(SDK_ENDPOINTS.length - 14);
  });

  test("every path starts with a slash and has no query string", () => {
    for (const e of SDK_ENDPOINTS) {
      expect(e.path.startsWith("/")).toBe(true);
      expect(e.path.includes("?")).toBe(false);
    }
  });
});
