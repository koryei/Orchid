import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type Topic } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: { method: string; body: string | null }[] } {
  const calls: { method: string; body: string | null }[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const TOPIC_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}";
const EVENT_SUBSCRIPTION_PATH =
  "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";

const TOPIC: Topic = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/exampletopic1",
  location: "westus2",
  name: "exampletopic1",
  properties: { provisioningState: "Succeeded" },
};

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /providers/Microsoft.EventGrid/topicTypes");
    expect(keys).toContain(`PUT ${EVENT_SUBSCRIPTION_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.EventGrid/eventSubscriptions/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("topics_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("topics_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("topics_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      topicName: "t",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("topics_create_or_update forwards the body and requires it", async () => {
    const { fetch, calls } = mockFetch(() => json(TOPIC, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("topics_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic1",
      body: TOPIC,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(TOPIC));
    expect(calls[0]?.method).toBe("PUT");
    const missingBody = await server.callTool("topics_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic1",
    });
    expect(missingBody.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });

  test("event_subscriptions_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "event_subscriptions_delete");
    if (!tool) {
      throw new Error("event_subscriptions_delete tool missing");
    }
    const result = await tool.handler({
      scope: "subscriptions/sub/resourceGroups/rg",
      eventSubscriptionName: "examplesubscription1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("event_subscriptions_get_full_url returns the endpoint URL", async () => {
    const { fetch } = mockFetch(() => json({ endpointUrl: "https://requestb.in/example" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("event_subscriptions_get_full_url", {
      scope: "subscriptions/sub/resourceGroups/rg",
      eventSubscriptionName: "examplesubscription2",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      JSON.stringify({ endpointUrl: "https://requestb.in/example" })
    );
  });

  test("topics_get tool name is derived from the operationId", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_list_shared_access_keys");
    expect(tool?.path).toBe(`${TOPIC_PATH}/listKeys`);
    expect(tool?.method).toBe("POST");
    expect(tool?.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", topicName: "t" }).success).toBe(true);
  });
});
