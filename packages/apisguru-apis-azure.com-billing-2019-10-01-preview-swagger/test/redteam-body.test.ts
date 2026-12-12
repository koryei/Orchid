import { describe, expect, test } from "bun:test";
import { OrchidClient, sanitizeJson } from "../src/client";
import { createMcpTools } from "../src/mcp";

describe("red team: MCP schema bounds", () => {
  test("query objects are bounded and reject unsafe keys", () => {
    const tool = createMcpTools(new OrchidClient()).find((entry) => entry.operationId === "Operations_List");
    if (!tool) {
      throw new Error("Operations_List tool missing");
    }
    const many: Record<string, string> = {};
    for (let i = 0; i < 200; i += 1) {
      many[`p${i}`] = String(i);
    }
    expect(tool.inputSchema.safeParse({ query: many }).success).toBe(false);
    const proto = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(tool.inputSchema.safeParse({ query: proto }).success).toBe(false);
    const ctor = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    expect(tool.inputSchema.safeParse({ query: ctor }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { $top: 10 } }).success).toBe(true);
  });

  test("body schemas reject prototype keys and accept plain JSON", () => {
    const tool = createMcpTools(new OrchidClient()).find(
      (entry) => entry.operationId === "BillingAccounts_Update"
    );
    if (!tool) {
      throw new Error("BillingAccounts_Update tool missing");
    }
    const polluted = JSON.parse('{"properties":{"__proto__":{"admin":true}}}') as unknown;
    const parsed = tool.inputSchema.safeParse({ pathParams: { billingAccountName: "1" }, body: polluted });
    expect(parsed.success).toBe(false);
    const clean = tool.inputSchema.safeParse({
      pathParams: { billingAccountName: "1" },
      body: { properties: { displayName: "ok" }, tags: [1, 2, null, true] },
    });
    expect(clean.success).toBe(true);
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
  });

  test("sanitizeJson keeps primitives and clones nested structures", () => {
    expect(sanitizeJson("text")).toBe("text");
    expect(sanitizeJson(42)).toBe(42);
    expect(sanitizeJson(null)).toBe(null);
    const source = { list: [1, { deep: "value" }] };
    const copy = sanitizeJson(source) as typeof source;
    expect(copy).toEqual(source);
    expect(copy.list).not.toBe(source.list);
    expect(() => sanitizeJson(new Map())).not.toThrow();
  });
});
