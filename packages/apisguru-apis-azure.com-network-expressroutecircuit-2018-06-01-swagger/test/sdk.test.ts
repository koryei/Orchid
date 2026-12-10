import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ARP_TABLE,
  AUTHORIZATION,
  AUTHORIZATION_LIST,
  AUTHORIZATION_NAME,
  CIRCUIT,
  CIRCUIT_LIST,
  CIRCUIT_NAME,
  CIRCUIT_PATH,
  CONNECTION,
  CONNECTION_NAME,
  CONNECTION_PATH,
  DEVICE_PATH,
  PEERING,
  PEERING_LIST,
  PEERING_NAME,
  PEERING_PATH,
  RESOURCE_GROUP,
  ROUTES_TABLE,
  ROUTES_TABLE_SUMMARY,
  SERVICE_PROVIDER_LIST,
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
const CONNECTION_PARAMS = { ...PEERING_PARAMS, connectionName: CONNECTION_NAME } as const;
const DEVICE_PARAMS = { ...PEERING_PARAMS, devicePath: DEVICE_PATH } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(23);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(23);
    expect(SDK_ENDPOINTS.map((entry) => entry.method).sort()).toEqual(
      ["DELETE", "DELETE", "DELETE", "DELETE", "GET", "GET", "GET", "GET", "GET", "GET", "GET", "GET", "GET", "GET", "GET", "PATCH", "POST", "POST", "POST", "PUT", "PUT", "PUT", "PUT"]
    );
  });
});

describe("OrchidClient", () => {
  test("listAllCircuits hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllCircuits();
    expect(result).toEqual(CIRCUIT_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteCircuits`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listServiceProviders and listCircuits resolve their distinct paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("expressRouteServiceProviders") ? json(SERVICE_PROVIDER_LIST) : json(CIRCUIT_LIST)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const providers = await client.listServiceProviders();
    expect(providers.value?.[0]?.properties?.peeringLocations).toEqual(["peeringLocation1"]);
    const circuits = await client.listCircuits(RESOURCE_GROUP);
    expect(circuits.value?.[0]?.name).toBe(CIRCUIT_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteServiceProviders`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteCircuits`,
    ]);
  });

  test("getCircuit interpolates resource group and circuit name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getCircuit(CIRCUIT_PARAMS);
    expect(result.sku).toEqual({ family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" });
    expect(calls[0]?.url.pathname).toBe(CIRCUIT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateCircuit sends the PUT body as JSON and tolerates 201", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateCircuit(CIRCUIT_PARAMS, CIRCUIT);
    expect(created.name).toBe(CIRCUIT_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CIRCUIT);
  });

  test("updateCircuitTags uses PATCH and deleteCircuit tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CIRCUIT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateCircuitTags(CIRCUIT_PARAMS, { tags: { tag1: "value1" } });
    expect(updated.properties?.circuitProvisioningState).toBe("Enabled");
    const deleted = await client.deleteCircuit(CIRCUIT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("authorization collection, item, create and delete dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (init?.method === "PUT") return json(AUTHORIZATION, 201);
      if (calls.length === 1) return json(AUTHORIZATION_LIST);
      return json(AUTHORIZATION);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { ...CIRCUIT_PARAMS, authorizationName: AUTHORIZATION_NAME };
    const list = await client.listAuthorizations(CIRCUIT_PARAMS);
    expect(list.value).toHaveLength(1);
    const one = await client.getAuthorization(params);
    expect(one.properties?.authorizationUseStatus).toBe("Available");
    const created = await client.createOrUpdateAuthorization(params, AUTHORIZATION);
    expect(created.name).toBe(AUTHORIZATION_NAME);
    await client.deleteAuthorization(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CIRCUIT_PATH}/authorizations`,
      `${CIRCUIT_PATH}/authorizations/${AUTHORIZATION_NAME}`,
      `${CIRCUIT_PATH}/authorizations/${AUTHORIZATION_NAME}`,
      `${CIRCUIT_PATH}/authorizations/${AUTHORIZATION_NAME}`,
    ]);
  });

  test("peering collection, item, create and delete dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 202 });
      if (init?.method === "PUT") return json(PEERING);
      if (calls.length === 1) return json(PEERING_LIST);
      return json(PEERING);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listPeerings(CIRCUIT_PARAMS);
    expect(list.value?.[0]?.properties?.vlanId).toBe(200);
    const one = await client.getPeering(PEERING_PARAMS);
    expect(one.properties?.peeringType).toBe("AzurePrivatePeering");
    const created = await client.createOrUpdatePeering(PEERING_PARAMS, PEERING);
    expect(created.name).toBe(PEERING_NAME);
    await client.deletePeering(PEERING_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CIRCUIT_PATH}/peerings`,
      `GET ${PEERING_PATH}`,
      `PUT ${PEERING_PATH}`,
      `DELETE ${PEERING_PATH}`,
    ]);
  });

  test("ARP table, routes table and summary POST to their device-path endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("arpTables")) return json(ARP_TABLE);
      if (url.pathname.includes("routeTablesSummary")) return json(ROUTES_TABLE_SUMMARY);
      return json(ROUTES_TABLE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const arp = await client.listArpTable(DEVICE_PARAMS);
    expect(arp.value?.[0]?.macAddress).toBe("macAddress");
    const routes = await client.listRoutesTable(DEVICE_PARAMS);
    expect(routes.value?.[0]?.weight).toBe(0);
    const summary = await client.listRoutesTableSummary(DEVICE_PARAMS);
    expect(summary.value?.[0]?.statePfxRcd).toBe("Idle");
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
    ]);
  });

  test("circuit and peering stats endpoints return typed stats", async () => {
    const { fetch, calls } = mockFetch(() => json(STATS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const peeringStats = await client.getPeeringStats(PEERING_PARAMS);
    expect(peeringStats.primarybytesIn).toBe(537408);
    const circuitStats = await client.getCircuitStats(CIRCUIT_PARAMS);
    expect(circuitStats.secondarybytesOut).toBe(39002500);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PEERING_PATH}/stats`,
      `${CIRCUIT_PATH}/stats`,
    ]);
  });

  test("connection get, create and delete dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      return json(CONNECTION);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const one = await client.getConnection(CONNECTION_PARAMS);
    expect(one.properties?.circuitConnectionStatus).toBe("Connected");
    const created = await client.createOrUpdateConnection(CONNECTION_PARAMS, CONNECTION);
    expect(created.name).toBe(CONNECTION_NAME);
    await client.deleteConnection(CONNECTION_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(CONNECTION_PATH);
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
    expect(() => client.buildUrl("/x/{subscriptionId}", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/x/{subscriptionId}", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/x/{subscriptionId}", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/circuits")).toThrow("Unsupported protocol");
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

  test("circuit create, tag update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CIRCUIT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, circuitName: CIRCUIT_NAME };
    const created = await server.callTool("express_route_circuits_create_or_update", { ...base, body: CIRCUIT });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CIRCUIT_NAME);
    const tagged = await server.callTool("express_route_circuits_update_tags", {
      ...base,
      body: { tags: { tag1: "value1" } },
    });
    expect(tagged.isError).toBeUndefined();
    const deleted = await server.callTool("express_route_circuits_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("authorization and peering tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (init?.method === "PUT") return json(PEERING);
      return json(AUTHORIZATION_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const circuitBase = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, circuitName: CIRCUIT_NAME };
    const authBase = { ...circuitBase, authorizationName: AUTHORIZATION_NAME };
    const peeringBase = { ...circuitBase, peeringName: PEERING_NAME };
    await server.callTool("express_route_circuit_authorizations_list", circuitBase);
    await server.callTool("express_route_circuit_authorizations_delete", authBase);
    const peering = await server.callTool("express_route_circuit_peerings_create_or_update", {
      ...peeringBase,
      body: PEERING,
    });
    expect(peering.isError).toBeUndefined();
    await server.callTool("express_route_circuit_peerings_delete", peeringBase);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CIRCUIT_PATH}/authorizations`,
      `DELETE ${CIRCUIT_PATH}/authorizations/${AUTHORIZATION_NAME}`,
      `PUT ${PEERING_PATH}`,
      `DELETE ${PEERING_PATH}`,
    ]);
  });

  test("device-path, stats and connection tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.includes("arpTables")) return json(ARP_TABLE);
      if (url.pathname.includes("routeTablesSummary")) return json(ROUTES_TABLE_SUMMARY);
      if (url.pathname.includes("routeTables")) return json(ROUTES_TABLE);
      if (url.pathname.includes("connections")) return json(CONNECTION);
      return json(STATS);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT_NAME,
      peeringName: PEERING_NAME,
    };
    const device = { ...base, devicePath: DEVICE_PATH };
    const connection = { ...base, connectionName: CONNECTION_NAME };
    const arp = await server.callTool("express_route_circuits_list_arp_table", device);
    expect(arp.isError).toBeUndefined();
    await server.callTool("express_route_circuits_list_routes_table", device);
    await server.callTool("express_route_circuits_list_routes_table_summary", device);
    await server.callTool("express_route_circuits_get_peering_stats", base);
    await server.callTool("express_route_circuits_get_stats", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      circuitName: CIRCUIT_NAME,
    });
    await server.callTool("express_route_circuit_connections_get", connection);
    await server.callTool("express_route_circuit_connections_delete", connection);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
      `${PEERING_PATH}/stats`,
      `${CIRCUIT_PATH}/stats`,
      `${CONNECTION_PATH}`,
      `${CONNECTION_PATH}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("expressroutecircuit");
    expect(server.version).toBe("0.0.1");
  });
});
