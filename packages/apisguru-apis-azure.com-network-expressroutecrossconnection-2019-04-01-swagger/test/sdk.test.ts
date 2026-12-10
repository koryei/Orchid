import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionPeering,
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

const CONNECTION: ExpressRouteCrossConnection = {
  etag: 'W/"c0e6477e-8150-4d4f-9bf6-bb10e6acb63a"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>",
  location: "brazilsouth",
  name: "<circuitServiceKey>",
  properties: {
    bandwidthInMbps: 1000,
    expressRouteCircuit: { id: "/subscriptions/subid/resourceGroups/ertest/providers/Microsoft.Network/expressRouteCircuits/er1" },
    peeringLocation: "SiliconValley",
    peerings: [],
    primaryAzurePort: "bvtazureixp01",
    provisioningState: "Enabled",
    sTag: 2,
    secondaryAzurePort: "bvtazureixp01",
    serviceProviderProvisioningState: "NotProvisioned",
  },
  type: "Microsoft.Network/expressRouteCrossConnections",
};

const PEERING: ExpressRouteCrossConnectionPeering = {
  etag: 'W/"72090554-7e3b-43f2-80ad-99a9020dcb11"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>/peerings/AzurePrivatePeering",
  name: "AzurePrivatePeering",
  properties: {
    azureASN: 12076,
    gatewayManagerEtag: "",
    peerASN: 200,
    peeringType: "AzurePrivatePeering",
    primaryPeerAddressPrefix: "192.168.16.252/30",
    provisioningState: "Succeeded",
    secondaryPeerAddressPrefix: "192.168.18.252/30",
    state: "Enabled",
    vlanId: 200,
  },
};

const BASE_CONNECTION = {
  subscriptionId: "sub",
  resourceGroupName: "CrossConnection-SiliconValley",
  crossConnectionName: "circuit-key",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscription path with api-version", async () => {
    const payload = { value: [CONNECTION] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCrossConnectionsList({ subscriptionId: "sub" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/expressRouteCrossConnections");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.expressRouteCrossConnectionsListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      apiVersion: "2019-04-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("get sends the bearer token and reads one connection", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCrossConnectionsGet(BASE_CONNECTION);
    expect(result.name).toBe("<circuitServiceKey>");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/circuit-key"
    );
  });

  test("updateTags issues PATCH with a JSON tags body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCrossConnectionsUpdateTags({
      ...BASE_CONNECTION,
      body: { tags: { tag1: "value1" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdate issues PUT with the connection payload", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCrossConnectionsCreateOrUpdate({
      ...BASE_CONNECTION,
      body: CONNECTION,
    });
    expect(result.properties?.bandwidthInMbps).toBe(1000);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION);
  });

  test("peerings list and get hit the peering paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/peerings") ? json({ value: [PEERING] }) : json(PEERING)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.expressRouteCrossConnectionPeeringsList(BASE_CONNECTION);
    expect(list.value?.[0]?.name).toBe("AzurePrivatePeering");
    const one = await client.expressRouteCrossConnectionPeeringsGet({
      ...BASE_CONNECTION,
      peeringName: "AzurePrivatePeering",
    });
    expect(one.properties?.vlanId).toBe(200);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET"]);
  });

  test("peerings createOrUpdate issues PUT and delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PEERING, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.expressRouteCrossConnectionPeeringsCreateOrUpdate({
      ...BASE_CONNECTION,
      peeringName: "AzurePrivatePeering",
      body: PEERING,
    });
    expect(created.etag).toBe(PEERING.etag);
    const deleted = await client.expressRouteCrossConnectionPeeringsDelete({
      ...BASE_CONNECTION,
      peeringName: "AzurePrivatePeering",
    });
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("arp, route and summary table operations POST to the device paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("/arpTables/")) {
        return json({ value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254", macAddress: "885a.9269.9110" }] });
      }
      if (url.pathname.includes("/routeTablesSummary/")) {
        return json({ value: [{ asn: 65514, neighbor: "10.6.1.112", stateOrPrefixesReceived: "Active", upDown: "1d14h" }] });
      }
      return json({ value: [{ locPrf: "", network: "10.6.0.0/16", nextHop: "10.6.1.12", path: "65514", weight: 0 }] });
    });
    const client = new OrchidClient({ fetch });
    const params = { ...BASE_CONNECTION, peeringName: "AzurePrivatePeering", devicePath: "primary" };
    const arp = await client.expressRouteCrossConnectionsListArpTable(params);
    expect(arp.value?.[0]?.macAddress).toBe("885a.9269.9110");
    const routes = await client.expressRouteCrossConnectionsListRoutesTable(params);
    expect(routes.value?.[0]?.network).toBe("10.6.0.0/16");
    const summary = await client.expressRouteCrossConnectionsListRoutesTableSummary(params);
    expect(summary.value?.[0]?.asn).toBe(65514);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/arpTables/primary")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/routeTables/primary")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/routeTablesSummary/primary")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONNECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCrossConnectionsGet(BASE_CONNECTION)).resolves.toEqual(CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCrossConnectionsList({ subscriptionId: "sub" }).catch((err: unknown) => err);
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
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/expressRouteCrossConnections")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient({ baseUrl: "https://management.azure.com", headers: { "X-Bad": "a\r\nb" } });
    expect(() => httpClient.buildUrl("/providers/x")).not.toThrow();
    return expect(
      httpClient.expressRouteCrossConnectionsList({ subscriptionId: "sub" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects empty path parameters before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch });
    await expect(
      client.expressRouteCrossConnectionsGet({ ...BASE_CONNECTION, crossConnectionName: "" })
    ).rejects.toThrow("Missing required path parameter");
    expect(calls).toHaveLength(0);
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
      client.expressRouteCrossConnectionsList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const payload = { value: [CONNECTION] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_list");
    if (!tool) {
      throw new Error("express_route_cross_connections_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connections_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_cross_connections_get", BASE_CONNECTION);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("peering create tool returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PEERING, 201)).fetch }));
    const ok = await server.callTool("express_route_cross_connection_peerings_create_or_update", {
      ...BASE_CONNECTION,
      peeringName: "AzurePrivatePeering",
      body: PEERING,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PEERING));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  test("peering delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connection_peerings_delete");
    if (!tool) {
      throw new Error("express_route_cross_connection_peerings_delete tool missing");
    }
    const result = await tool.handler({ ...BASE_CONNECTION, peeringName: "AzurePrivatePeering" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("arp table tool posts to the device path", async () => {
    const payload = { value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254", macAddress: "885a.9269.9110" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_cross_connections_list_arp_table", {
      ...BASE_CONNECTION,
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/arpTables/primary")).toBe(true);
  });
});
