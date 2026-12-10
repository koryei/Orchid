import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ARP_TABLE,
  AUTHORIZATION,
  AUTHORIZATION_NAME,
  AUTHORIZATION_PATH,
  AUTHORIZATIONS,
  CIRCUIT,
  CIRCUIT_LIST,
  CIRCUIT_NAME,
  CIRCUIT_PATH,
  DEVICE_PATH,
  PEERING,
  PEERING_NAME,
  PEERING_PATH,
  PEERINGS,
  RESOURCE_GROUP,
  ROUTES_TABLE,
  ROUTES_TABLE_SUMMARY,
  SERVICE_PROVIDERS,
  STATS,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const CIRCUIT_PARAMS = { resourceGroupName: RESOURCE_GROUP, circuitName: CIRCUIT_NAME } as const;
const PEERING_PARAMS = { ...CIRCUIT_PARAMS, peeringName: PEERING_NAME } as const;
const TEMPLATE_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const TEMPLATE_CIRCUIT = `${TEMPLATE_BASE}/expressRouteCircuits/{circuitName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      `GET ${TEMPLATE_BASE}/expressRouteCircuits`,
      `DELETE ${TEMPLATE_CIRCUIT}`,
      `GET ${TEMPLATE_CIRCUIT}`,
      `PUT ${TEMPLATE_CIRCUIT}`,
      `GET ${TEMPLATE_CIRCUIT}/authorizations`,
      `DELETE ${TEMPLATE_CIRCUIT}/authorizations/{authorizationName}`,
      `GET ${TEMPLATE_CIRCUIT}/authorizations/{authorizationName}`,
      `PUT ${TEMPLATE_CIRCUIT}/authorizations/{authorizationName}`,
      `GET ${TEMPLATE_CIRCUIT}/peerings`,
      `DELETE ${TEMPLATE_CIRCUIT}/peerings/{peeringName}`,
      `GET ${TEMPLATE_CIRCUIT}/peerings/{peeringName}`,
      `PUT ${TEMPLATE_CIRCUIT}/peerings/{peeringName}`,
      `POST ${TEMPLATE_CIRCUIT}/peerings/{peeringName}/arpTables/{devicePath}`,
      `POST ${TEMPLATE_CIRCUIT}/peerings/{peeringName}/routeTables/{devicePath}`,
      `POST ${TEMPLATE_CIRCUIT}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
      `GET ${TEMPLATE_CIRCUIT}/peerings/{peeringName}/stats`,
      `GET ${TEMPLATE_CIRCUIT}/stats`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(19);
  });

  test("manifest paths are identical to the OpenAPI document templates", () => {
    const specPaths = new Set([
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      `${TEMPLATE_BASE}/expressRouteCircuits`,
      TEMPLATE_CIRCUIT,
      `${TEMPLATE_CIRCUIT}/authorizations`,
      `${TEMPLATE_CIRCUIT}/authorizations/{authorizationName}`,
      `${TEMPLATE_CIRCUIT}/peerings`,
      `${TEMPLATE_CIRCUIT}/peerings/{peeringName}`,
      `${TEMPLATE_CIRCUIT}/peerings/{peeringName}/arpTables/{devicePath}`,
      `${TEMPLATE_CIRCUIT}/peerings/{peeringName}/routeTables/{devicePath}`,
      `${TEMPLATE_CIRCUIT}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
      `${TEMPLATE_CIRCUIT}/peerings/{peeringName}/stats`,
      `${TEMPLATE_CIRCUIT}/stats`,
    ]);
    expect(specPaths.size).toBe(13);
    for (const entry of SDK_ENDPOINTS) {
      expect(specPaths.has(entry.path)).toBe(true);
      expect(entry.method).toBe(entry.method.toUpperCase());
    }
  });
});

describe("OrchidClient", () => {
  test("listAllCircuits hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllCircuits();
    expect(result.value?.[0]?.name).toBe(CIRCUIT_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteCircuits`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listServiceProviders and listCircuits scope the listing correctly", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("expressRouteServiceProviders") ? SERVICE_PROVIDERS : CIRCUIT_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const providers = await client.listServiceProviders();
    expect(providers.value?.[0]?.properties?.peeringLocations?.[0]).toBe("Silicon Valley");
    const circuits = await client.listCircuits(RESOURCE_GROUP);
    expect(circuits.nextLink).toBe("https://management.azure.com/next");
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteCircuits`
    );
  });

  test("getCircuit interpolates resource group and circuit name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const circuit = await client.getCircuit(CIRCUIT_PARAMS);
    expect(circuit.sku?.tier).toBe("Standard");
    expect(calls[0]?.url.pathname).toBe(CIRCUIT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateCircuit sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateCircuit(CIRCUIT_PARAMS, {
      location: "westus",
      sku: { name: "Standard_MeteredData", tier: "Standard" },
    });
    expect(created.name).toBe(CIRCUIT_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Standard_MeteredData", tier: "Standard" },
    });
  });

  test("deleteCircuit tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteCircuit(CIRCUIT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(CIRCUIT_PATH);
  });

  test("authorization operations target the authorizations sub-path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 202 });
      if (init?.method === "PUT") return json(AUTHORIZATION, 201);
      return json(url.pathname.endsWith("/authorizations") ? AUTHORIZATIONS : AUTHORIZATION);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listAuthorizations(CIRCUIT_PARAMS);
    expect(listed.value?.[0]?.properties?.authorizationUseStatus).toBe("Available");
    const fetched = await client.getAuthorization({ ...CIRCUIT_PARAMS, authorizationName: AUTHORIZATION_NAME });
    expect(fetched.name).toBe(AUTHORIZATION_NAME);
    await client.createOrUpdateAuthorization(
      { ...CIRCUIT_PARAMS, authorizationName: AUTHORIZATION_NAME },
      { properties: { authorizationUseStatus: "InUse" } }
    );
    await client.deleteAuthorization({ ...CIRCUIT_PARAMS, authorizationName: AUTHORIZATION_NAME });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CIRCUIT_PATH}/authorizations`,
      `GET ${AUTHORIZATION_PATH}`,
      `PUT ${AUTHORIZATION_PATH}`,
      `DELETE ${AUTHORIZATION_PATH}`,
    ]);
  });

  test("peering operations target the peerings sub-path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 200 })
        : init?.method === "PUT"
          ? json(PEERING, 200)
          : json(PEERINGS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listPeerings(CIRCUIT_PARAMS);
    expect(listed.value?.[0]?.properties?.peeringType).toBe("AzurePrivatePeering");
    await client.getPeering(PEERING_PARAMS);
    await client.createOrUpdatePeering(PEERING_PARAMS, { properties: { vlanId: 200 } });
    await client.deletePeering(PEERING_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CIRCUIT_PATH}/peerings`,
      PEERING_PATH,
      PEERING_PATH,
      PEERING_PATH,
    ]);
  });

  test("table queries POST to the device-scoped sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("arpTables")) return json(ARP_TABLE);
      if (url.pathname.includes("routeTablesSummary")) return json(ROUTES_TABLE_SUMMARY);
      return json(ROUTES_TABLE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { ...PEERING_PARAMS, devicePath: DEVICE_PATH };
    const arp = await client.listArpTable(params);
    expect(arp.value?.[0]?.ipAddress).toBe("10.0.0.1");
    const routes = await client.listRoutesTable(params);
    expect(routes.value?.[0]?.nextHop).toBe("10.0.0.2");
    const summary = await client.listRoutesTableSummary(params);
    expect(summary.value?.[0]?.neighbor).toBe("10.0.0.2");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `POST ${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `POST ${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
    ]);
  });

  test("stats operations read the circuit and peering stats paths", async () => {
    const { fetch, calls } = mockFetch(() => json(STATS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const peeringStats = await client.getPeeringStats(PEERING_PARAMS);
    expect(peeringStats.primarybytesIn).toBe(100);
    const circuitStats = await client.getCircuitStats(CIRCUIT_PARAMS);
    expect(circuitStats.secondarybytesOut).toBe(400);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${PEERING_PATH}/stats`, `${CIRCUIT_PATH}/stats`]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCircuit(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllCircuits().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getCircuit(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllCircuits()).rejects.toThrow("Malformed JSON response");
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

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllCircuits({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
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
    await client.getCircuit(CIRCUIT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("express_route_circuits_list_all handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CIRCUIT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_list_all");
    if (!tool) {
      throw new Error("express_route_circuits_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CIRCUIT_LIST));
  });

  test("express_route_circuits_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_circuits_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("circuit create, delete and stats tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(init?.method === "PUT" ? CIRCUIT : STATS)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, circuitName: CIRCUIT_NAME };
    const created = await server.callTool("express_route_circuits_create_or_update", {
      ...base,
      circuit: { location: "westus", sku: { name: "Standard_MeteredData" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CIRCUIT_NAME);
    const stats = await server.callTool("express_route_circuits_get_stats", base);
    expect(stats.isError).toBeUndefined();
    expect(JSON.parse(stats.content[0]?.text ?? "{}").primarybytesOut).toBe(200);
    const deleted = await server.callTool("express_route_circuits_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE"]);
  });

  test("authorization and peering tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/authorizations")) return json(AUTHORIZATIONS);
      if (url.pathname.endsWith("/peerings")) return json(PEERINGS);
      if (url.pathname.endsWith("/stats")) return json(STATS);
      return json(AUTHORIZATION);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, circuitName: CIRCUIT_NAME };
    await server.callTool("express_route_circuit_authorizations_list", base);
    const authorization = await server.callTool("express_route_circuit_authorizations_get", {
      ...base,
      authorizationName: AUTHORIZATION_NAME,
    });
    expect(authorization.isError).toBeUndefined();
    await server.callTool("express_route_circuit_peerings_list", base);
    await server.callTool("express_route_circuits_get_peering_stats", { ...base, peeringName: PEERING_NAME });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CIRCUIT_PATH}/authorizations`,
      AUTHORIZATION_PATH,
      `${CIRCUIT_PATH}/peerings`,
      `${PEERING_PATH}/stats`,
    ]);
  });

  test("table tools post to device-scoped paths and validate devicePath", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(
        url.pathname.includes("arpTables")
          ? ARP_TABLE
          : url.pathname.includes("Summary")
            ? ROUTES_TABLE_SUMMARY
            : ROUTES_TABLE
      )
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT_NAME,
      peeringName: PEERING_NAME,
      devicePath: DEVICE_PATH,
    };
    const arp = await server.callTool("express_route_circuits_list_arp_table", base);
    expect(arp.isError).toBeUndefined();
    await server.callTool("express_route_circuits_list_routes_table", base);
    await server.callTool("express_route_circuits_list_routes_table_summary", base);
    const invalid = await server.callTool("express_route_circuits_list_arp_table", { ...base, devicePath: "a/b" });
    expect(invalid.isError).toBe(true);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
