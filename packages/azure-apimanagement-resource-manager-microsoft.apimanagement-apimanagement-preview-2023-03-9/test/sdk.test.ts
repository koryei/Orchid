import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

describe("SDK endpoint manifest", () => {
  test("covers all 14 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(14);
  });
});
