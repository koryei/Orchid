import { describe, expect, test } from "bun:test";
import { OPERATIONS, SDK_ENDPOINTS, decodeOperations } from "../src/client.js";

describe("endpoint table integrity", () => {
  test("every entry has a valid shape", () => {
    expect(OPERATIONS.length).toBeGreaterThan(800);
    const methods = new Set(OPERATIONS.map(([method]) => method));
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
      expect(methods.has(method)).toBe(true);
    }
    for (const [method, path, operationId] of OPERATIONS) {
      expect(method).toBe(method.toUpperCase());
      expect(path.startsWith("/")).toBe(true);
      expect(operationId.length).toBeGreaterThan(0);
    }
  });

  test("no duplicate (METHOD, path) pairs", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("decoder ignores blank and malformed lines", () => {
    expect(decodeOperations("")).toEqual([]);
    expect(decodeOperations("GET|/x")).toEqual([]);
    expect(decodeOperations("\n\n  \n")).toEqual([]);
    expect(decodeOperations("GET|/x|ok")).toEqual([["GET", "/x", "ok"]]);
  });
});
