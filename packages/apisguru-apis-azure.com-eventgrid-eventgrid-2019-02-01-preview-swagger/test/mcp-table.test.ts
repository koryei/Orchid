import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";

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

describe("table-driven MCP catalogue", () => {
  test("every SDK endpoint has exactly one tool with a strict schema", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const matches = MCP_TOOLS.filter(
        (tool) => tool.method === endpoint.method && tool.path === endpoint.path
      );
      expect(matches).toHaveLength(1);
      const tool = matches[0];
      if (!tool) {
        throw new Error(`missing tool for ${endpoint.method} ${endpoint.path}`);
      }
      expect(tool.operationId).toBe(endpoint.operationId);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names follow the snake_case operation-id convention", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("event_subscriptions_get_full_url");
    expect(names).toContain("topics_list_by_resource_group");
  });

  test("path parameters become required schema members", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_get");
    if (!tool) {
      throw new Error("topics_get tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC }).success
    ).toBe(true);
  });

  test("optional query parameters are accepted and forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "event_subscriptions_list_global_by_subscription");
    if (!tool) {
      throw new Error("event subscription list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      filter: "topic eq 'x'",
      top: 3,
      label: "team-a",
      apiVersion: "2019-02-01-preview",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("topic eq 'x'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("label")).toBe("team-a");
  });

  test("list tools omit the label parameter when the operation has none", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_list_by_resource_group");
    if (!tool) {
      throw new Error("topics_list_by_resource_group tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, label: "x" }).success).toBe(false);
    await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("label")).toBeNull();
  });

  test("a minimal create body is accepted and optional members stay optional", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
      body: { location: "westus2" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus2" });
  });

  test("unknown members inside a body are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_get");
    if (!tool) {
      throw new Error("topics_get tool missing");
    }
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("topics_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
      body: { location: "westus2", bogus: true },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });

  test("HTTP failures surface the status prefix and the scrubbed message", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "no" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: "sup3r-s3cret", maxRetries: 0 }));
    const result = await server.callTool("topics_get", { subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    expect(result.content[0]?.text).not.toContain("sup3r-s3cret");
  });

  test("scoped operations validate the ARM scope shape", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("event_subscriptions_get", {
      scope: "subscriptions/../secrets",
      eventSubscriptionName: "examplesubscription1",
    });
    expect(bad.isError).toBe(true);
    expect(bad.content[0]?.text).toContain("Invalid input");
    const shortName = await server.callTool("event_subscriptions_get", {
      scope: `subscriptions/${SUB}`,
      eventSubscriptionName: "ab",
    });
    expect(shortName.isError).toBe(true);
  });

  test("unknown tools return an error envelope", async () => {
    const server = createMcpServer(new OrchidClient());
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
  });

  test("empty 204 responses serialize as null", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("topics_delete", { subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});
