import { describe, expect, test } from "bun:test";
import { ExpressRouteCircuitClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const CIRCUIT = "circuitName";
const PEERING = "AzurePrivatePeering";
const CIRCUIT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}`;

describe("ExpressRouteCircuitClient transport details", () => {
  test("honours an apiVersion override and omits Authorization without a token", async () => {
    const { fetch, calls } = mockFetch(() => json({ primarybytesIn: 1 }));
    const client = createClient({ fetch, apiVersion: "2020-06-01" });
    await client.getStats(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("retries a 502 and gives up on a non-retryable 400", async () => {
    const flaky = mockFetch((_url, _init, call) => (call === 1 ? json({}, 502) : json({ value: [] })));
    const client = createClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listExpressRouteCircuitPeerings(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT)).resolves.toEqual({
      value: [],
    });
    expect(flaky.calls).toHaveLength(2);

    const denied = mockFetch(() => json({ message: "bad request" }, 400));
    const failing = createClient({ fetch: denied.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(failing.getExpressRouteCircuit(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT)).rejects.toThrow(
      "HTTP 400 for GET"
    );
    expect(denied.calls).toHaveLength(1);
  });

  test("rejects a missing path parameter before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(client.getExpressRouteCircuit(SUBSCRIPTION, RESOURCE_GROUP, "")).rejects.toThrow(
      "Missing path parameter: circuitName"
    );
    expect(calls).toHaveLength(0);
  });

  test("lists connections and deletes a connection on the nested paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.listExpressRouteCircuitConnections(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT, PEERING)
    ).resolves.toEqual({ value: [] });
    await expect(
      client.deleteExpressRouteCircuitConnection(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT, PEERING, "connectionName")
    ).resolves.toBeUndefined();
    const base = `${CIRCUIT_PATH}/peerings/${PEERING}/connections`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/connectionName`);
    expect(calls[1]?.method).toBe("DELETE");
  });
});

describe("MCP schema generation", () => {
  test("device scoped tools require every path parameter of the template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "express_route_circuits_list_arp_table");
    if (!tool) {
      throw new Error("express_route_circuits_list_arp_table tool missing");
    }
    const scope = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT,
      peeringName: PEERING,
    };
    expect(tool.inputSchema.safeParse(scope).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...scope, devicePath: "devicePath" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...scope, devicePath: "" }).success).toBe(false);
  });

  test("body carrying tools require a body and reject unknown fields", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "express_route_circuits_create_or_update");
    if (!tool) {
      throw new Error("express_route_circuits_create_or_update tool missing");
    }
    const scope = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, circuitName: CIRCUIT };
    expect(tool.inputSchema.safeParse(scope).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...scope, body: { location: "westus" } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...scope, body: { location: 1 } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...scope, body: {}, extra: true }).success).toBe(false);
  });

  test("delete handlers resolve to null and malformed JSON surfaces as a tool error", async () => {
    const deleting = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new ExpressRouteCircuitClient({ fetch: deleting.fetch }));
    const removed = await server.callTool("express_route_circuits_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT,
    });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const failing = createMcpServer(new ExpressRouteCircuitClient({ fetch: broken.fetch, maxRetries: 0 }));
    const result = await failing.callTool("express_route_circuits_get_stats", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("200: Malformed JSON response");
  });
});
