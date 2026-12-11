import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SUB = "subid";
const RG = "rg1";
const NW = "nw1";

function okFetch(): FetchLike {
  return async () => new Response("{}", { status: 200 });
}

describe("red team: hostile payloads are neutralised", () => {
  test("bounded body schema rejects deep nesting, oversized blobs and polluting keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "network_watchers_create_or_update");
    if (!tool) {
      throw new Error("network_watchers_create_or_update tool missing");
    }
    const base = { subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW };
    expect(tool.inputSchema.safeParse({ ...base, body: { location: "eastus" } }).success).toBe(true);

    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(tool.inputSchema.safeParse({ ...base, body: deep }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, body: { blob: "x".repeat(1_100_000) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, body: JSON.parse('{"__proto__":{"admin":true}}') }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, body: ["array", "not", "object"] }).success).toBe(false);
  });

  test("path parameter refinements reject a long dot bomb quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const started = Date.now();
    const bomb = `${".".repeat(400)}/`;
    expect(
      tool.inputSchema.safeParse({ subscriptionId: bomb, resourceGroupName: RG, networkWatcherName: NW }).success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("origin stays pinned even when a path looks absolute", () => {
    const client = new OrchidClient({ fetch: okFetch() });
    const sneaky = client.buildUrl("//evil.test/subscriptions");
    expect(sneaky.origin).toBe("https://management.azure.com");
    expect(client.buildUrl("/subscriptions/subid").origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("/subscriptions/\r\nHost: evil.test")).toThrow("Illegal character");
  });
});
