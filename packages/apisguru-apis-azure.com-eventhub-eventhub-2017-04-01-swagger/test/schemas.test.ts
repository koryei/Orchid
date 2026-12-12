import { describe, expect, test } from "bun:test";
import { createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg-eventhub";
const NS = "sdk-Namespace-5849";
const HUB = "sdk-EventHub-10";

describe("MCP body schemas", () => {
  test("a declared body schema rejects a malformed payload before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(createClient({ fetch }));
    const result = await server.callTool("namespaces_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      body: { sku: { name: "Premium" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("body.sku.name");
    expect(calls).toHaveLength(0);
  });

  test("a declared body schema accepts a valid payload and forwards it verbatim", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NS }));
    const server = createMcpServer(createClient({ fetch }));
    const body = { location: "eastus", sku: { name: "Standard", capacity: 2 } };
    const result = await server.callTool("namespaces_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      body,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("an undeclared body still has to be a JSON object", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Namespaces_RegenerateKeys");
    if (!tool) {
      throw new Error("regenerate keys tool missing");
    }
    const invalid = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      authorizationRuleName: "rule1",
      body: ["PrimaryKey"],
    });
    expect(invalid.success).toBe(false);
    const valid = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      authorizationRuleName: "rule1",
      body: { keyType: "SecondaryKey" },
    });
    expect(valid.success).toBe(true);
  });

  test("a body carrying a polluting key is rejected with a bounded message", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(createClient({ fetch }));
    const hostile = JSON.parse('{"properties":{"__proto__":{"x":1}}}') as Record<string, unknown>;
    const result = await server.callTool("event_hubs_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      eventHubName: HUB,
      body: hostile,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected: __proto__");
    expect(calls).toHaveLength(0);
  });
});

describe("optional parameters and paging", () => {
  test("paging fields are optional and omitted from the query when absent", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listConsumerGroups(SUB, RG, NS, HUB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skip")).toBeNull();
    expect(url.searchParams.get("$top")).toBeNull();
    expect(url.searchParams.get("api-version")).toBe("2017-04-01");
  });

  test("paging through the MCP tool maps skip/top onto the SDK query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "event_hubs_list_by_namespace");
    if (!tool) {
      throw new Error("event hubs list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      skip: 3,
      top: 7,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skip")).toBe("3");
    expect(url.searchParams.get("$top")).toBe("7");
  });

  test("an out-of-range paging value fails schema validation", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "consumer_groups_list_by_event_hub");
    if (!tool) {
      throw new Error("consumer groups list tool missing");
    }
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        namespaceName: NS,
        eventHubName: HUB,
        top: 0,
      }).success
    ).toBe(false);
  });

  test("path parameters are encoded and required in template order", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.getConsumerGroup(SUB, RG, NS, HUB, "$Default");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/consumergroups/$Default")).toBe(true);
    await expect(client.getConsumerGroup(SUB, RG, NS, HUB, "")).rejects.toThrow(
      "Missing path parameter: consumerGroupName"
    );
  });
});
