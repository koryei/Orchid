import { describe, expect, test } from "bun:test";
import { retryDelay } from "../src/http";
import { redactToken, sanitizeJsonBody } from "../src/security";

describe("hardening helpers", () => {
  test("retryDelay honours Retry-After but caps the wait", () => {
    expect(retryDelay("1", 0, 50)).toBe(1_000);
    expect(retryDelay("3600", 0, 50)).toBe(2_000);
    expect(retryDelay(null, 2, 50)).toBe(150);
    expect(retryDelay("not-a-number", 1, 25)).toBe(50);
  });

  test("redactToken removes every occurrence of the secret", () => {
    const secret = "abc-secret";
    expect(redactToken(`${secret}/${secret}`, secret)).toBe("[REDACTED]/[REDACTED]");
    expect(redactToken("plain message")).toBe("plain message");
    expect(redactToken("plain message", "")).toBe("plain message");
  });

  test("sanitizeJsonBody enforces per-string and total size limits", () => {
    expect(() => sanitizeJsonBody({ blob: "a".repeat(9_000) })).toThrow("string too large");
    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 10; i += 1) {
      wide[`field${i}`] = "x".repeat(8_000);
    }
    expect(() => sanitizeJsonBody(wide)).toThrow("payload too large");
    expect(sanitizeJsonBody({ ok: true })).toEqual({ ok: true });
  });
});
