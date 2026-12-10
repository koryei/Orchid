import { describe, expect, test } from "bun:test";
import { buildPath, sanitizePathParam } from "../src/client.js";

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Network/firewallPolicies");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("buildPath keeps slashes between segments", () => {
    expect(buildPath("/resourceGroups/{name}", { name: "rg1/nested" })).toBe("/resourceGroups/rg1/nested");
  });

  test("sanitizePathParam blocks traversal, CRLF and empty values", () => {
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("%2e%2e/etc")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
    expect(sanitizePathParam("policy name")).toBe("policy%20name");
    expect(sanitizePathParam("a..b")).toBe("a..b");
  });
});
