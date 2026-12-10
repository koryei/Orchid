import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

describe("endpoint table uniqueness", () => {
  test("no duplicated (method, path) pairs", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
