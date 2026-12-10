import { describe, expect, test } from "bun:test";
import { MAX_JSON_NODES, redactToken, sanitizeQuery } from "../src/security";

describe("red team: security helper invariants", () => {
  test("redaction is idempotent and leaves clean text untouched", () => {
    expect(redactToken("Bearer [REDACTED]")).toBe("Bearer [REDACTED]");
    expect(redactToken("no secret here")).toBe("no secret here");
  });

  test("query sanitiser accepts ordinary parameters and rejects unsafe ones", () => {
    expect(() => sanitizeQuery({ page: 1, page_size: 20, query: "https://example.com" })).not.toThrow();
    expect(() => sanitizeQuery({ "bad name": "x" })).toThrow("Invalid query parameter name");
    expect(() => sanitizeQuery({ query: "a\r\nb" })).toThrow("Invalid control character");
    expect(() => sanitizeQuery({ constructor: "x" })).toThrow("Unsafe object key");
    expect(MAX_JSON_NODES).toBeGreaterThan(1_000);
  });
});
