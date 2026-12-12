import { describe, expect, test } from "bun:test";
import { IotHubClient, type FetchLike } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const HUB_SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "hub" };

function stubFetch(): FetchLike {
  return async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`tool missing: ${name}`);
  }
  return found;
}

describe("generated parameter edge cases", () => {
  test("empty and control-character path parameters are rejected", async () => {
    const client = new IotHubClient({ fetch: stubFetch() });
    await expect(client.get({ ...HUB_SCOPE, resourceName: "" })).rejects.toThrow("Missing required path parameter");
    await expect(client.get({ ...HUB_SCOPE, resourceName: "hub\u0000id" })).rejects.toThrow(
      "Invalid control character"
    );
  });

  test("traversal in any generated method is blocked before the request", async () => {
    const client = new IotHubClient({ fetch: stubFetch() });
    await expect(client.get({ ...HUB_SCOPE, resourceName: "../admin" })).rejects.toThrow("Path traversal blocked");
    await expect(client.listKeys({ ...HUB_SCOPE, subscriptionId: "a%2Fb" })).rejects.toThrow("Path traversal blocked");
  });

  test("optional api-version is validated by the tool schema", () => {
    const schema = tool("iot_hub_resource_get").inputSchema;
    expect(schema.safeParse({ ...HUB_SCOPE, apiVersion: "2017-07-01" }).success).toBe(true);
    expect(schema.safeParse({ ...HUB_SCOPE, apiVersion: "not-a-version" }).success).toBe(false);
    expect(schema.safeParse({ ...HUB_SCOPE, apiVersion: "1".repeat(64) }).success).toBe(false);
  });

  test("oversized identifiers are rejected without backtracking", () => {
    const schema = tool("certificates_get").inputSchema;
    const started = Date.now();
    expect(schema.safeParse({ ...HUB_SCOPE, certificateName: "a".repeat(100_000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("body-bearing tools reject an empty or prototype-polluted body", () => {
    const schema = tool("iot_hub_resource_create_or_update").inputSchema;
    expect(schema.safeParse(HUB_SCOPE).success).toBe(false);
    expect(schema.safeParse({ ...HUB_SCOPE, body: { location: "" } }).success).toBe(false);
    const polluted = JSON.parse('{"location":"westus","sku":{"name":"S1","capacity":1},"__proto__":{"x":1}}');
    expect(schema.safeParse({ ...HUB_SCOPE, body: polluted }).success).toBe(false);
  });
});
