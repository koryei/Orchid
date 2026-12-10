import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

describe("endpoint inventory", () => {
  test("manifest is non-empty and unique", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
