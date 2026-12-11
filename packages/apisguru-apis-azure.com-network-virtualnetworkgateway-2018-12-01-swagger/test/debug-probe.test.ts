import { describe, expect, test } from "bun:test";
import { InputRejectedError, purgeDangerousKeys, redactSecrets } from "../src/index";
import { hostile, nested } from "./debug-probe";

describe("hostile fixture helpers", () => {
  test("nested fixtures grow one level per iteration", () => {
    expect(JSON.stringify(nested(2))).toBe('{"level":{"level":{}}}');
  });

  test("hostile fixtures parse polluting keys without touching Object.prototype", () => {
    const payload = hostile('{"__proto__":{"polluted":true},"kept":1}');
    expect(payload.kept).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("purgeDangerousKeys drops __proto__ and constructor.prototype", () => {
    const payload = hostile('{"__proto__":{"a":1},"constructor":{"prototype":{"b":2}},"kept":3}');
    const purged = purgeDangerousKeys(payload) as Record<string, unknown>;
    expect(Object.keys(purged)).toEqual(["kept"]);
    expect(({} as Record<string, unknown>).a).toBeUndefined();
    expect(({} as Record<string, unknown>).b).toBeUndefined();
  });

  test("redactSecrets removes shared keys and passwords", () => {
    const text = redactSecrets("sharedkey: AzureAbc123 password: hunter2");
    expect(text).not.toContain("AzureAbc123");
    expect(text).not.toContain("hunter2");
    expect(text).toContain("[REDACTED]");
  });

  test("InputRejectedError keeps a stable name and reason", () => {
    const error = new InputRejectedError("Path traversal blocked");
    expect(error.name).toBe("InputRejectedError");
    expect(error.reason).toBe("Path traversal blocked");
    expect(error.message).toBe("Input rejected: Path traversal blocked");
  });
});
