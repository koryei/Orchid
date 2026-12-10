import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitPeering,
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

const SUB = "sub-id";
const RG = "rg1";
const CIRCUIT_NAME = "circuitName";

const CIRCUIT: ExpressRouteCircuit = {
  etag: "etag",
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT_NAME}`,
  location: "westus",
  name: CIRCUIT_NAME,
  properties: { provisioningState: "Succeeded", serviceKey: "service-key" },
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
};

const PEERING: ExpressRouteCircuitPeering = {
  id: `${CIRCUIT.id}/peerings/AzurePrivatePeering`,
  name: "AzurePrivatePeering",
  properties: { peeringType: "AzurePrivatePeering", state: "Enabled", vlanId: 200 },
};

const BASE = { subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT_NAME };
const PEER_BASE = { ...BASE, peeringName: "AzurePrivatePeering" };

const CIRCUIT_PREFIX =
  `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT_NAME}`;
const CIRCUIT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";
const PEERING_TEMPLATE = `${CIRCUIT_TEMPLATE}/peerings/{peeringName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders"
    );
    expect(keys).toContain(`PATCH ${CIRCUIT_TEMPLATE}`);
    expect(keys).toContain(`POST ${PEERING_TEMPLATE}/routeTablesSummary/{devicePath}`);
    expect(keys).toContain(`POST ${PEERING_TEMPLATE}/arpTables/{devicePath}`);
    expect(keys).toContain(`GET ${PEERING_TEMPLATE}/peerConnections/{connectionName}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll and serviceProviders target the subscription-scoped paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CIRCUIT] }));
    const client = new OrchidClient({ fetch });
    const circuits = await client.expressRouteCircuitsListAll({ subscriptionId: SUB });
    expect(circuits.value).toHaveLength(1);
    const providers = await client.expressRouteServiceProvidersList({ subscriptionId: SUB });
    expect(providers).toEqual({ value: [CIRCUIT] });
    expect(calls).toHaveLength(2);
    const first = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(first.origin).toBe("https://management.azure.com");
    expect(first.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteCircuits`);
    expect(first.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteServiceProviders`
    );
  });

  test("circuit CRUD maps to GET/PUT/PATCH/DELETE and encodes path segments", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(CIRCUIT)
    );
    const client = createClient({ fetch });
    const params = { subscriptionId: "sub id", resourceGroupName: RG, circuitName: CIRCUIT_NAME };
    await client.expressRouteCircuitsGet(params);
    await client.expressRouteCircuitsCreateOrUpdate(params, CIRCUIT);
    await client.expressRouteCircuitsUpdateTags(params, { tags: { env: "test" } });
    await client.expressRouteCircuitsDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    const expected =
      "/subscriptions/sub%20id/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName";
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(expected);
    }
    expect(calls[1]?.body).toBe(JSON.stringify(CIRCUIT));
    expect(calls[2]?.body).toBe(JSON.stringify({ tags: { env: "test" } }));
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("authorization and peering operations build the nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitAuthorizationsList(BASE);
    await client.expressRouteCircuitAuthorizationsGet({ ...BASE, authorizationName: "auth1" });
    await client.expressRouteCircuitAuthorizationsCreateOrUpdate({ ...BASE, authorizationName: "auth1" }, {
      properties: { authorizationKey: "k" },
    });
    await client.expressRouteCircuitAuthorizationsDelete({ ...BASE, authorizationName: "auth1" });
    await client.expressRouteCircuitPeeringsList(BASE);
    await client.expressRouteCircuitPeeringsGet(PEER_BASE);
    await client.expressRouteCircuitPeeringsCreateOrUpdate(PEER_BASE, PEERING);
    await client.expressRouteCircuitPeeringsDelete(PEER_BASE);
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "PUT",
      "DELETE",
      "GET",
      "GET",
      "PUT",
      "DELETE",
    ]);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(`${CIRCUIT_PREFIX}/authorizations`);
    expect(paths[1]).toBe(`${CIRCUIT_PREFIX}/authorizations/auth1`);
    expect(paths[4]).toBe(`${CIRCUIT_PREFIX}/peerings`);
    expect(paths[5]).toBe(`${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering`);
  });

  test("diagnostic POST operations hit arp, route table and summary paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const params = { ...PEER_BASE, devicePath: "primary" };
    await client.expressRouteCircuitsListArpTable(params);
    await client.expressRouteCircuitsListRoutesTable(params);
    await client.expressRouteCircuitsListRoutesTableSummary(params);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering/arpTables/primary`,
      `${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering/routeTables/primary`,
      `${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering/routeTablesSummary/primary`,
    ]);
  });

  test("stats, connection and peer connection operations round out parity", async () => {
    const { fetch, calls } = mockFetch(() => json({ primarybytesIn: 1 }));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitsGetStats(BASE);
    await client.expressRouteCircuitsGetPeeringStats(PEER_BASE);
    await client.expressRouteCircuitConnectionsList(PEER_BASE);
    const conn = { ...PEER_BASE, connectionName: "conn1" };
    await client.expressRouteCircuitConnectionsGet(conn);
    await client.expressRouteCircuitConnectionsCreateOrUpdate(conn, { name: "conn1" });
    await client.expressRouteCircuitConnectionsDelete(conn);
    await client.peerExpressRouteCircuitConnectionsList(PEER_BASE);
    await client.peerExpressRouteCircuitConnectionsGet(conn);
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "GET",
      "GET",
      "PUT",
      "DELETE",
      "GET",
      "GET",
    ]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CIRCUIT_PREFIX}/stats`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering/stats`
    );
    expect(new URL(calls[6]?.url ?? "").pathname).toBe(
      `${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering/peerConnections`
    );
    expect(new URL(calls[7]?.url ?? "").pathname).toBe(
      `${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering/peerConnections/conn1`
    );
  });

  test("sends the bearer token and retries 429 honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch, accessToken: "token-value", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(BASE)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsGet(BASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGet(BASE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/x/providers/Microsoft.Network/expressRouteCircuits")
    ).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.expressRouteCircuitsGet({ ...BASE, circuitName: "" })).toThrow(
      "Missing required path parameter"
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
    await expect(client.expressRouteCircuitsGet(BASE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("circuit tool handlers execute the SDK call through MCP", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("express_route_circuits_get", BASE);
    expect(got.isError).toBeUndefined();
    expect(got.content[0]?.text).toBe(JSON.stringify(CIRCUIT));
    const patched = await server.callTool("express_route_circuits_update_tags", {
      ...BASE,
      body: { tags: { a: "b" } },
    });
    expect(patched.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH"]);
    expect(server.listTools()).toHaveLength(26);
  });

  test("validates input and reports HTTP failures as isError results", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_circuits_get", BASE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("delete handlers serialize an empty 204 result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuit_peerings_delete");
    if (!tool) {
      throw new Error("express_route_circuit_peerings_delete tool missing");
    }
    const result = await tool.handler(PEER_BASE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("diagnostic and connection tools forward path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const arp = await server.callTool("express_route_circuits_list_arp_table", {
      ...PEER_BASE,
      devicePath: "primary",
    });
    expect(arp.isError).toBeUndefined();
    const conn = await server.callTool("peer_express_route_circuit_connections_get", {
      ...PEER_BASE,
      connectionName: "c1",
    });
    expect(conn.isError).toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering/arpTables/primary`,
      `${CIRCUIT_PREFIX}/peerings/AzurePrivatePeering/peerConnections/c1`,
    ]);
  });
});
