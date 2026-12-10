import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteCircuitClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCircuit,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("ExpressRouteCircuitClient", () => {
  test("getExpressRouteCircuit targets the management host with api-version and decodes JSON", async () => {
    const payload = { name: CIRCUIT, location: "westus", properties: { serviceKey: "key" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ExpressRouteCircuitClient({ fetch, token: "secret-token" });
    const result = await client.getExpressRouteCircuit(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CIRCUIT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateExpressRouteCircuit sends a JSON body and returns the circuit", async () => {
    const body: ExpressRouteCircuit = {
      location: "westus",
      sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
      properties: { serviceProviderProperties: { bandwidthInMbps: 200, peeringLocation: "Silicon Valley" } },
    };
    const created = { ...body, name: CIRCUIT };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateExpressRouteCircuit(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CIRCUIT_PATH);
  });

  test("updateExpressRouteCircuitTags issues a PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CIRCUIT, tags: { tag1: "value1" } }));
    const client = createClient({ fetch });
    const result = await client.updateExpressRouteCircuitTags(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT, {
      tags: { tag1: "value1" },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("listArpTable and listRoutesTableSummary POST to the device scoped paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ age: 0, interface: "Microsoft" }] }) : json({ value: [{ v: 4, as: 9583 }] })
    );
    const client = createClient({ fetch });
    await expect(client.listArpTable(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT, PEERING, "devicePath")).resolves.toEqual({
      value: [{ age: 0, interface: "Microsoft" }],
    });
    await expect(
      client.listRoutesTableSummary(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT, PEERING, "devicePath")
    ).resolves.toEqual({ value: [{ v: 4, as: 9583 }] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CIRCUIT_PATH}/peerings/${PEERING}/arpTables/devicePath`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${CIRCUIT_PATH}/peerings/${PEERING}/routeTablesSummary/devicePath`
    );
  });

  test("deleteExpressRouteCircuit resolves without a body on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteExpressRouteCircuit(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CIRCUIT_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const stats = { primarybytesIn: 1, primarybytesOut: 2 };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(stats)
    );
    const client = new ExpressRouteCircuitClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStats(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT)).resolves.toEqual(stats);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ExpressRouteCircuitClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listExpressRouteServiceProviders(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getExpressRouteCircuit(SUBSCRIPTION, "..", CIRCUIT)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getStats(SUBSCRIPTION, RESOURCE_GROUP, CIRCUIT)).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("service provider list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "providerName" }] }));
    const tools = createMcpTools(new ExpressRouteCircuitClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_service_providers_list");
    if (!tool) {
      throw new Error("express_route_service_providers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"providerName\"}]}");
  });

  test("circuit get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ExpressRouteCircuitClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("authorization create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "authorizationName" }, 201));
    const server = createMcpServer(new ExpressRouteCircuitClient({ fetch }));
    const result = await server.callTool("express_route_circuit_authorizations_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT,
      authorizationName: "authorizationName",
      body: { name: "authorizationName", properties: { authorizationUseStatus: "Available" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "authorizationName",
      properties: { authorizationUseStatus: "Available" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });
});
