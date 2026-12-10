import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

describe("endpoint table integrity", () => {
  test("every row resolves to a non-empty endpoint", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.params.length).toBeGreaterThan(0);
      for (const required of endpoint.required) {
        expect(endpoint.params).toContain(required);
      }
    }
  });
});
