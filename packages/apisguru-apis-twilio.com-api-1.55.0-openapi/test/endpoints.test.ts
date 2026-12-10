import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

describe("endpoint table sanity", () => {
  test("every path template is well formed and every method is supported", () => {
    const allowed = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(allowed.has(endpoint.method)).toBe(true);
      expect(endpoint.path.startsWith("/")).toBe(true);
      const opens = (endpoint.path.match(/\{/g) ?? []).length;
      const closes = (endpoint.path.match(/\}/g) ?? []).length;
      expect(opens).toBe(closes);
    }
  });
});
