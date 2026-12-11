import { describe, expect, test } from "bun:test";
import { isTraversalSegment, redactSecrets, sanitizeHeaderValue } from "../src/guards";

describe("hostile input guards", () => {
  test("classifies traversal payloads as dangerous and plain ids as safe", () => {
    const hostile = ["..", ".", "../a", "%2e%2e", "%252e%252e", "a%2fb", "a/b", "a\\b", "a\u0000b"];
    for (const payload of hostile) {
      expect(isTraversalSegment(payload)).toBe(true);
    }
    expect(isTraversalSegment("abc-123")).toBe(false);
    expect(isTraversalSegment("1001-11-3")).toBe(false);
  });

  test("redacts bearer tokens, password fields and JWTs", () => {
    const message = redactSecrets(
      "Authorization: bearer abc123 password=hunter2 token=eyJhbGciOi.eyJzdWIiOi.sflKxwRJ"
    );
    expect(message).not.toContain("abc123");
    expect(message).not.toContain("hunter2");
    expect(message).not.toContain("sflKxwRJ");
    expect(message.match(/\[REDACTED\]/g)?.length).toBeGreaterThanOrEqual(3);
  });

  test("header values with CRLF or NUL are refused, plain values kept", () => {
    expect(() => sanitizeHeaderValue("a\r\nb")).toThrow("Invalid CRLF");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
  });
});
