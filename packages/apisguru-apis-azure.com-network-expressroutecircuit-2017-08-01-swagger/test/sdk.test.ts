import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ExpressRouteCircuit,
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

const SUB = "sub-123";
const RG = "rg-a";
const CIRCUIT = "circuit-a";
const PEERING = "AzurePrivatePeering";
const AUTH = "auth-a";
const DEVICE = "primary";

const CIRCUIT_BASE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`;
const PEERING_BASE = `${CIRCUIT_BASE}/peerings/{peeringName}`;

const specPaths: readonly string[] = [
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
  CIRCUIT_BASE,
  `${CIRCUIT_BASE}/authorizations`,
  `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
  `${CIRCUIT_BASE}/peerings`,
  PEERING_BASE,
  `${PEERING_BASE}/arpTables/{devicePath}`,
  `${PEERING_BASE}/routeTables/{devicePath}`,
  `${PEERING_BASE}/routeTablesSummary/{devicePath}`,
  `${PEERING_BASE}/stats`,
  `${CIRCUIT_BASE}/stats`,
];

const specOperations: readonly string[] = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
  `DELETE ${CIRCUIT_BASE}`,
  `GET ${CIRCUIT_BASE}`,
  `PUT ${CIRCUIT_BASE}`,
  `GET ${CIRCUIT_BASE}/authorizations`,
  `DELETE ${CIRCUIT_BASE}/authorizations/{authorizationName}`,
  `GET ${CIRCUIT_BASE}/authorizations/{authorizationName}`,
  `PUT ${CIRCUIT_BASE}/authorizations/{authorizationName}`,
  `GET ${CIRCUIT_BASE}/peerings`,
  `DELETE ${PEERING_BASE}`,
  `GET ${PEERING_BASE}`,
  `PUT ${PEERING_BASE}`,
  `POST ${PEERING_BASE}/arpTables/{devicePath}`,
  `POST ${PEERING_BASE}/routeTables/{devicePath}`,
  `POST ${PEERING_BASE}/routeTablesSummary/{devicePath}`,
  `GET ${PEERING_BASE}/stats`,
  `GET ${CIRCUIT_BASE}/stats`,
];

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([...specOperations]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const paths = new Set(SDK_ENDPOINTS.map((e) => e.path));
    for (const p of specPaths) {
      expect(paths.has(p)).toBe(true);
    }
  });
});

describe("OrchidClient URL construction", () => {
  const client = new OrchidClient({ subscriptionId: SUB });

  test("builds subscription-wide paths with the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const listClient = createClient({ fetch, subscriptionId: SUB, accessToken: "token-a" });
    await listClient.expressRouteCircuitsListAll();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteCircuits`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-a");
  });

  test("builds circuit-scoped paths with the configured subscription", () => {
    const url = client.buildUrl(`${CIRCUIT_BASE.replace(/\{\w+\}/g, SUB)}`);
    expect(url.pathname.startsWith(`/subscriptions/${SUB}`)).toBe(true);
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits")
    ).not.toThrow();
  });

  test("rejects non-http protocols and cross-origin URLs", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const okClient = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    expect(okClient.buildUrl("/subscriptions").toString()).toBe(
      "https://management.azure.com/subscriptions"
    );
  });
});

describe("OrchidClient operations", () => {
  test("expressRouteCircuitsGet issues GET with resource group and circuit name", async () => {
    const circuit: ExpressRouteCircuit = {
      id: "id-1",
      name: CIRCUIT,
      location: "westus",
      properties: { serviceKey: "key-1", circuitProvisioningState: "Enabled" },
      sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
    };
    const { fetch, calls } = mockFetch(() => json(circuit));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.expressRouteCircuitsGet({ resourceGroupName: RG, circuitName: CIRCUIT });
    expect(result).toEqual(circuit);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}`
    );
  });

  test("expressRouteCircuitsCreateOrUpdate sends a JSON body and returns a 201 LRO result", async () => {
    const body: ExpressRouteCircuit = { location: "westus", sku: { name: "Premium" } };
    const { fetch, calls } = mockFetch(() =>
      json({ name: CIRCUIT }, 201, {
        "Azure-AsyncOperation": "https://management.azure.com/operations/1",
      })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.expressRouteCircuitsCreateOrUpdate({
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      body,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(result.status).toBe(201);
    expect(result.pollUrl).toBe("https://management.azure.com/operations/1");
    expect(result.value).toEqual({ name: CIRCUIT });
  });

  test("expressRouteCircuitsDelete accepts a 202 with an empty body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 202, headers: { Location: "https://management.azure.com/op/2" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.expressRouteCircuitsDelete({ resourceGroupName: RG, circuitName: CIRCUIT });
    expect(calls[0]?.method).toBe("DELETE");
    expect(result.status).toBe(202);
    expect(result.value).toBeUndefined();
    expect(result.pollUrl).toBe("https://management.azure.com/op/2");
  });

  test("authorization and peering helpers hit the right nested paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/peerings")) {
        return json({ value: [{ name: PEERING }] });
      }
      return json({ value: [{ name: AUTH }] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const auths = await client.expressRouteCircuitAuthorizationsList({
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    const peerings = await client.expressRouteCircuitPeeringsList({
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    expect(auths.value).toEqual([{ name: AUTH }]);
    expect(peerings.value).toEqual([{ name: PEERING }]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}/authorizations`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}/peerings`
    );
  });

  test("peering device diagnostics POST to arpTables, routeTables and routeTablesSummary", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = { resourceGroupName: RG, circuitName: CIRCUIT, peeringName: PEERING, devicePath: DEVICE };
    await client.expressRouteCircuitsListArpTable(scope);
    await client.expressRouteCircuitsListRoutesTable(scope);
    await client.expressRouteCircuitsListRoutesTableSummary(scope);
    const paths = calls.map((c) => new URL(c.url).pathname);
    const prefix = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT}/peerings/${PEERING}`;
    expect(paths).toEqual([
      `${prefix}/arpTables/${DEVICE}`,
      `${prefix}/routeTables/${DEVICE}`,
      `${prefix}/routeTablesSummary/${DEVICE}`,
    ]);
    expect(calls.every((c) => c.method === "POST")).toBe(true);
  });

  test("stats helpers return circuit statistics", async () => {
    const stats = { primarybytesIn: 10, primarybytesOut: 20, secondarybytesIn: 30, secondarybytesOut: 40 };
    const { fetch, calls } = mockFetch(() => json(stats));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const circuitStats = await client.expressRouteCircuitsGetStats({
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    const peeringStats = await client.expressRouteCircuitsGetPeeringStats({
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      peeringName: PEERING,
    });
    expect(circuitStats).toEqual(stats);
    expect(peeringStats).toEqual(stats);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/${CIRCUIT}/stats`)).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/${PEERING}/stats`)).toBe(true);
  });

  test("service provider listing decodes the list envelope", async () => {
    const payload = {
      value: [{ name: "provider-a", properties: { peeringLocations: ["westus"], bandwidthsOffered: [] } }],
      nextLink: "https://management.azure.com/next",
    };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.expressRouteServiceProvidersList();
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(result.value?.[0]?.name).toBe("provider-a");
  });

  test("missing subscription id is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.expressRouteCircuitsListAll()).rejects.toThrow("subscriptionId is required");
    expect(calls).toHaveLength(0);
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsListAll()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsListAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.expressRouteCircuitsListAll()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(client.expressRouteCircuitsListAll()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(specOperations.length);
    expect([...keys].sort()).toEqual([...specOperations].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_circuits_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CIRCUIT, location: "westus" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_get");
    if (!tool) {
      throw new Error("express_route_circuits_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, circuitName: CIRCUIT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: CIRCUIT, location: "westus" }));
    expect(calls[0]?.method).toBe("GET");
  });

  test("put handlers forward the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: AUTH }, 200));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("express_route_circuit_authorizations_create_or_update", {
      resourceGroupName: RG,
      circuitName: CIRCUIT,
      authorizationName: AUTH,
      body: { properties: { authorizationKey: "k" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { authorizationKey: "k" } });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("express_route_circuits_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_get", {
      resourceGroupName: RG,
      circuitName: CIRCUIT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(specOperations.length);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-network-expressroutecircuit-2017-08-01-swagger"
    );
  });
});
