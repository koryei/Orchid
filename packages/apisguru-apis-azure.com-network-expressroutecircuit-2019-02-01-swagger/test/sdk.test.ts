import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitStats,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RG = "rg1";
const CIRCUIT_NAME = "circuitName";
const PEERING_NAME = "AzurePrivatePeering";
const CONNECTION_NAME = "circuitConnectionUSAUS";
const DEVICE_PATH = "primary";
const AUTH_NAME = "authorizationName";

const CIRCUIT_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`;
const PEERING_TEMPLATE = `${CIRCUIT_TEMPLATE}/peerings/{peeringName}`;
const CIRCUIT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits/${CIRCUIT_NAME}`;
const PEERING_PATH = `${CIRCUIT_PATH}/peerings/${PEERING_NAME}`;

const CIRCUIT: ExpressRouteCircuit = {
  id: CIRCUIT_PATH,
  name: CIRCUIT_NAME,
  location: "westus",
  type: "Microsoft.Network/expressRouteCircuits",
  sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
  properties: {
    circuitProvisioningState: "Enabled",
    serviceProviderProvisioningState: "NotProvisioned",
    serviceProviderProperties: {
      bandwidthInMbps: 200,
      peeringLocation: "peeringLocation",
      serviceProviderName: "providerName",
    },
    provisioningState: "Succeeded",
  },
};

const STATS: ExpressRouteCircuitStats = {
  primarybytesIn: 537408,
  primarybytesOut: 44032550,
  secondarybytesIn: 0,
  secondarybytesOut: 39002500,
};

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const circuitParams = { resourceGroupName: RG, circuitName: CIRCUIT_NAME } as const;
const peeringParams = { ...circuitParams, peeringName: PEERING_NAME } as const;
const connectionParams = { ...peeringParams, connectionName: CONNECTION_NAME } as const;
const deviceParams = { ...peeringParams, devicePath: DEVICE_PATH } as const;

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations with unique keys and operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(26);
    expect(keys).toContain(`POST ${PEERING_TEMPLATE}/routeTablesSummary/{devicePath}`);
    expect(keys).toContain(`GET ${PEERING_TEMPLATE}/peerConnections/{connectionName}`);
  });

  test("matches the MCP tool catalogue one-to-one", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });
});

describe("OrchidClient", () => {
  test("listAllExpressRouteCircuits hits the subscription path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CIRCUIT] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllExpressRouteCircuits();
    expect(result.value?.[0]?.name).toBe(CIRCUIT_NAME);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteCircuits`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getExpressRouteCircuit interpolates path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const circuit = await client.getExpressRouteCircuit(circuitParams);
    expect(circuit.sku?.tier).toBe("Standard");
    expect(calls[0]?.url.pathname).toBe(CIRCUIT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends the PUT body as JSON and updateTags patches", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.createOrUpdateExpressRouteCircuit(circuitParams, { location: "westus" });
    await client.updateExpressRouteCircuitTags(circuitParams, { tags: { tag1: "value1" } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deleteExpressRouteCircuit(circuitParams)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("authorization operations address the authorizations collection", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listExpressRouteCircuitAuthorizations(circuitParams);
    await client.getExpressRouteCircuitAuthorization({ ...circuitParams, authorizationName: AUTH_NAME });
    await client.createOrUpdateExpressRouteCircuitAuthorization(
      { ...circuitParams, authorizationName: AUTH_NAME },
      { properties: { authorizationKey: "key" } }
    );
    await client.deleteExpressRouteCircuitAuthorization({ ...circuitParams, authorizationName: AUTH_NAME });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CIRCUIT_PATH}/authorizations`,
      `GET ${CIRCUIT_PATH}/authorizations/${AUTH_NAME}`,
      `PUT ${CIRCUIT_PATH}/authorizations/${AUTH_NAME}`,
      `DELETE ${CIRCUIT_PATH}/authorizations/${AUTH_NAME}`,
    ]);
  });

  test("peering operations address the peerings collection", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: PEERING_NAME })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listExpressRouteCircuitPeerings(circuitParams);
    await client.getExpressRouteCircuitPeering(peeringParams);
    await client.createOrUpdateExpressRouteCircuitPeering(peeringParams, { name: PEERING_NAME });
    await client.deleteExpressRouteCircuitPeering(peeringParams);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CIRCUIT_PATH}/peerings`,
      `GET ${PEERING_PATH}`,
      `PUT ${PEERING_PATH}`,
      `DELETE ${PEERING_PATH}`,
    ]);
  });

  test("connection operations address the connections collection", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: CONNECTION_NAME })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listExpressRouteCircuitConnections(peeringParams);
    await client.getExpressRouteCircuitConnection(connectionParams);
    await client.createOrUpdateExpressRouteCircuitConnection(connectionParams, { name: CONNECTION_NAME });
    await client.deleteExpressRouteCircuitConnection(connectionParams);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PEERING_PATH}/connections`,
      `GET ${PEERING_PATH}/connections/${CONNECTION_NAME}`,
      `PUT ${PEERING_PATH}/connections/${CONNECTION_NAME}`,
      `DELETE ${PEERING_PATH}/connections/${CONNECTION_NAME}`,
    ]);
  });

  test("peer connection and diagnostic operations use POST for tables", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("stats") ? json(STATS) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listPeerExpressRouteCircuitConnections(peeringParams);
    await client.getPeerExpressRouteCircuitConnection(connectionParams);
    await client.listExpressRouteCircuitArpTable(deviceParams);
    await client.listExpressRouteCircuitRoutesTable(deviceParams);
    await client.listExpressRouteCircuitRoutesTableSummary(deviceParams);
    await client.getExpressRouteCircuitPeeringStats(peeringParams);
    await client.getExpressRouteCircuitStats(circuitParams);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PEERING_PATH}/peerConnections`,
      `GET ${PEERING_PATH}/peerConnections/${CONNECTION_NAME}`,
      `POST ${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `POST ${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `POST ${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
      `GET ${PEERING_PATH}/stats`,
      `GET ${CIRCUIT_PATH}/stats`,
    ]);
  });

  test("listExpressRouteCircuitsInResourceGroup and service providers scope paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listExpressRouteCircuitsInResourceGroup(RG);
    await client.listExpressRouteServiceProviders();
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCircuits`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteServiceProviders`
    );
  });

  test("retries 429 honouring Retry-After, and 503 until ApiError", async () => {
    const retrying = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({
      fetch: retrying.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getExpressRouteCircuit(circuitParams)).resolves.toEqual(CIRCUIT);
    expect(retrying.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failingClient = new OrchidClient({
      fetch: failing.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failingClient.listAllExpressRouteCircuits().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getExpressRouteCircuit(circuitParams)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const malformedClient = new OrchidClient({
      fetch: malformed.fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
    });
    await expect(malformedClient.listAllExpressRouteCircuits()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/expressRouteCircuits")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal and refreshes the token once per request", async () => {
    const controller = new AbortController();
    const abortingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const aborting = new OrchidClient({ fetch: abortingFetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(aborting.listAllExpressRouteCircuits({ signal: controller.signal })).rejects.toThrow("aborted");

    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getExpressRouteCircuit(circuitParams);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_circuits_list handler returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [CIRCUIT] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_list");
    if (!tool) {
      throw new Error("express_route_circuits_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      circuitName: CIRCUIT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("write tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CIRCUIT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RG, circuitName: CIRCUIT_NAME };
    const created = await server.callTool("express_route_circuits_create_or_update", {
      ...base,
      circuit: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("express_route_circuits_update_tags", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("express_route_circuits_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("peering diagnostic tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("stats") ? json(STATS) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      circuitName: CIRCUIT_NAME,
      peeringName: PEERING_NAME,
    };
    const arp = await server.callTool("express_route_circuits_list_arp_table", {
      ...base,
      devicePath: DEVICE_PATH,
    });
    expect(arp.isError).toBeUndefined();
    const stats = await server.callTool("express_route_circuits_get_peering_stats", base);
    expect(stats.isError).toBeUndefined();
    expect(JSON.parse(stats.content[0]?.text ?? "{}").primarybytesIn).toBe(537408);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `GET ${PEERING_PATH}/stats`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
