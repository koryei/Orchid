import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitStats,
  type ExpressRouteCircuitListResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const CIRCUIT: ExpressRouteCircuit = {
  etag: "w/00000000-0000-0000-0000-000000000000",
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName",
  location: "westus",
  name: "circuitName",
  properties: {
    allowClassicOperations: false,
    circuitProvisioningState: "Enabled",
    provisioningState: "Succeeded",
    serviceProviderProvisioningState: "NotProvisioned",
  },
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
  type: "Microsoft.Network/expressRouteCircuits",
};

const STATS: ExpressRouteCircuitStats = {
  primarybytesIn: 537408,
  primarybytesOut: 44032550,
  secondarybytesIn: 0,
  secondarybytesOut: 39002500,
};

const LIST_RESULT: ExpressRouteCircuitListResult = { value: [CIRCUIT] };

const CIRCUIT_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "circuitName" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(23);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}"
    );
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("expressRouteCircuitsListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsListAll({ subscriptionId: "sub" });
    expect(result).toEqual(LIST_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/expressRouteCircuits");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expressRouteCircuitsGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = createClient({ fetch });
    const result = await client.expressRouteCircuitsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      circuitName: "circuit/name",
    });
    expect(result).toEqual(CIRCUIT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/expressRouteCircuits/circuit%2Fname"
    );
  });

  test("expressRouteCircuitsCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCircuitsCreateOrUpdate({ ...CIRCUIT_PARAMS, body: CIRCUIT });
    expect(result.name).toBe("circuitName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CIRCUIT);
  });

  test("expressRouteCircuitsUpdateTags issues PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CIRCUIT, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsUpdateTags({
      ...CIRCUIT_PARAMS,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("expressRouteCircuitsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.expressRouteCircuitsDelete(CIRCUIT_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName"
    );
  });

  test("authorization, peering and connection paths nest correctly", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitAuthorizationsGet({
      ...CIRCUIT_PARAMS,
      authorizationName: "auth1",
    });
    await client.expressRouteCircuitPeeringsList(CIRCUIT_PARAMS);
    await client.expressRouteCircuitConnectionsDelete({
      ...CIRCUIT_PARAMS,
      peeringName: "AzurePrivatePeering",
      connectionName: "circuitConnectionUSAUS",
    });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/authorizations/auth1"
    );
    expect(paths[1]).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings"
    );
    expect(paths[2]).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering/connections/circuitConnectionUSAUS"
    );
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("ARP and route-table operations issue POST on device paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const params = {
      ...CIRCUIT_PARAMS,
      peeringName: "peeringName",
      devicePath: "devicePath",
    };
    await client.expressRouteCircuitsListArpTable(params);
    await client.expressRouteCircuitsListRoutesTable(params);
    await client.expressRouteCircuitsListRoutesTableSummary(params);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/peeringName/arpTables/devicePath",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/peeringName/routeTables/devicePath",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/peeringName/routeTablesSummary/devicePath",
    ]);
  });

  test("stats operations return circuit statistics", async () => {
    const { fetch, calls } = mockFetch(() => json(STATS));
    const client = new OrchidClient({ fetch });
    const circuitStats = await client.expressRouteCircuitsGetStats(CIRCUIT_PARAMS);
    const peeringStats = await client.expressRouteCircuitsGetPeeringStats({
      ...CIRCUIT_PARAMS,
      peeringName: "AzurePrivatePeering",
    });
    expect(circuitStats).toEqual(STATS);
    expect(peeringStats).toEqual(STATS);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/stats",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering/stats",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsListAll({ subscriptionId: "sub" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/expressRouteCircuits")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.expressRouteCircuitsList({ subscriptionId: "sub", resourceGroupName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, headers: { "x-injected": "a\r\nb" } });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.expressRouteCircuitsGet(CIRCUIT_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_circuits_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_list_all");
    if (!tool) {
      throw new Error("express_route_circuits_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(calls).toHaveLength(1);
  });

  test("express_route_circuits_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_circuits_get", CIRCUIT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handlers send the body and serialize the response", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_circuits_create_or_update", {
      ...CIRCUIT_PARAMS,
      body: CIRCUIT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CIRCUIT));
    expect(calls[0]?.method).toBe("PUT");
    const peeringResult = await server.callTool("express_route_circuit_peerings_create_or_update", {
      ...CIRCUIT_PARAMS,
      peeringName: "AzurePrivatePeering",
      body: { properties: { vlanId: 200 } },
    });
    expect(peeringResult.isError).toBeUndefined();
  });

  test("delete handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_circuit_authorizations_delete", {
      ...CIRCUIT_PARAMS,
      authorizationName: "auth1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });

  test("device path tools require devicePath and reach the right route", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_list_routes_table_summary", {
      ...CIRCUIT_PARAMS,
      peeringName: "AzurePrivatePeering",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("express_route_circuits_list_routes_table_summary", {
      ...CIRCUIT_PARAMS,
      peeringName: "AzurePrivatePeering",
      devicePath: "0",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering/routeTablesSummary/0"
    );
  });
});
