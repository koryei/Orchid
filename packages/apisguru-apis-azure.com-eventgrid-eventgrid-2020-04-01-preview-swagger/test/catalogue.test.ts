import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

function mockFetch(handler: () => Response): FetchLike {
  return async () => handler();
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";

describe("table-driven catalogue", () => {
  test("every route has a matching MCP tool with a strict schema", () => {
    const client = new OrchidClient();
    expect(MCP_TOOLS).toHaveLength(40);
    expect(SDK_ENDPOINTS).toHaveLength(40);
    for (const tool of MCP_TOOLS) {
      expect(tool.path.startsWith("/")).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownParameter: 1 }).success).toBe(false);
      expect(typeof client.buildUrl).toBe("function");
    }
  });

  test("every SDK operation has a generated method and a tool", () => {
    const client = new OrchidClient() as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      const method = endpoint.operationId
        .replace(/_(\w)/g, (_match, char: string) => char.toUpperCase())
        .replace(/^./, (char) => char.toLowerCase());
      expect(typeof client[method]).toBe("function");
      expect(MCP_TOOLS.some((tool) => tool.operationId === endpoint.operationId)).toBe(true);
    }
  });

  test("paged tools accept $filter and $top", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_list_by_subscription");
    if (!tool) {
      throw new Error("topics_list_by_subscription tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: "s", top: 10, filter: "name eq 'a'" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ subscriptionId: "s", top: 0 }).success).toBe(false);
  });

  test("body tools require a bounded JSON body", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        topicName: "t",
        body: { location: "westus2" },
      }).success
    ).toBe(true);
    expect(tool.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", topicName: "t" }).success).toBe(
      false
    );
  });

  test("scope tools reject traversal, query characters and empty identifiers", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "event_subscriptions_get");
    if (!tool) {
      throw new Error("event_subscriptions_get tool missing");
    }
    const base = { eventSubscriptionName: "sub-name" };
    expect(tool.inputSchema.safeParse({ ...base, scope: `subscriptions/${SUB}` }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, scope: "subscriptions/../../admin" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, scope: "subscriptions/x?y=1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, scope: "" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ scope: `subscriptions/${SUB}` }).success).toBe(false);
  });

  test("oversized identifiers are rejected before any request", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_get");
    if (!tool) {
      throw new Error("topics_get tool missing");
    }
    expect(
      tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, topicName: "t".repeat(257) }).success
    ).toBe(false);
  });

  test("empty 204 payloads become an ok envelope", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 204 })) }));
    const result = await server.callTool("topics_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: "exampletopic2",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"ok"}');
  });

  test("error responses surface the HTTP status in the tool result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ error: { code: "BadRequest" } }, 400)), maxRetries: 0 })
    );
    const result = await server.callTool("topic_types_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("a handler with missing path parameters never reaches the network", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("domains_get", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
    expect(calls).toBe(0);
  });
});
