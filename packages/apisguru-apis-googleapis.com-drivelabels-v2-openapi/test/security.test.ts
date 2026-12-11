import { describe, expect, test } from "bun:test";
import { MAX_JSON_NODES, redactSecrets, sanitizeError, sanitizeJson } from "../src/security";

describe("security helpers", () => {
  test("rejects payloads with too many nodes", () => {
    const wide = { items: new Array(MAX_JSON_NODES + 10).fill(1) };
    expect(() => sanitizeJson(wide)).toThrow("Payload too large");
  });

  test("copies safe payloads without sharing references", () => {
    const source = { properties: { title: "Team" }, fields: [1, "two", null] };
    const copy = sanitizeJson(source);
    expect(copy).toEqual(source);
    expect(copy).not.toBe(source);
  });

  test("redacts every known secret and keeps unrelated text", () => {
    const message = "failed with key-one and key-two while calling labels";
    expect(redactSecrets(message, ["key-one", "key-two", undefined])).toBe(
      "failed with [redacted] and [redacted] while calling labels"
    );
  });

  test("sanitizeError wraps only when a secret was present", () => {
    const clean = new Error("plain failure");
    expect(sanitizeError(clean, ["secret-value"])).toBe(clean);
    const leaky = sanitizeError(new Error("token secret-value leaked"), ["secret-value"]);
    expect(leaky.message).toBe("token [redacted] leaked");
  });
});
