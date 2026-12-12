import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { SecurityError, assertSafeHeaderValue, assertSafeQueryEntry } from "../src/security";

describe("hostile input: extra guards", () => {
  test("CRLF and NUL in query values are refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations", { "$expand": "a\r\nb" })).toThrow(
      SecurityError
    );
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations", { "$expand": "a\u0000b" })).toThrow(
      SecurityError
    );
    expect(() => assertSafeQueryEntry("k", "line\nbreak")).toThrow(SecurityError);
    expect(() => assertSafeQueryEntry("k".repeat(200), "v")).toThrow(SecurityError);
  });

  test("header values reject NUL and very long payloads", () => {
    expect(() => assertSafeHeaderValue("X-Test", "a\u0000b")).toThrow(SecurityError);
    expect(() => assertSafeHeaderValue("X-Test", "v".repeat(5_000))).toThrow(SecurityError);
    expect(assertSafeHeaderValue("X-Test", "safe-value")).toBe("safe-value");
  });
});
