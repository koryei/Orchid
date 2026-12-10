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

const CROSS_CONNECTION: ExpressRouteCrossConnection = {
  etag: 'W/"c0e6477e"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>",
  location: "brazilsouth",
  name: "<circuitServiceKey>",
  properties: {
    bandwidthInMbps: 1000,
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
  etag: 'W/"72090554"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>/peerings/AzurePrivatePeering",
  name: "AzurePrivatePeering",
  properties: {
    azureASN: 12076,
    peerASN: 200,
    peeringType: "AzurePrivatePeering",
    primaryPeerAddressPrefix: "192.168.16.252/30",
    secondaryPeerAddressPrefix: "192.168.18.252/30",
    state: "Enabled",
    vlanId: 200,
  },
};

const BASE = { subscriptionId: "subid", resourceGroupName: "rg", crossConnectionName: "cc" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("expressRouteCrossConnectionsList hits the subscription path with api-version", async () => {
    const payload = { value: [CROSS_CONNECTION] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCrossConnectionsList({ subscriptionId: "subid" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/expressRouteCrossConnections");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup and get interpolate and encode path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const client = createClient({ fetch });
    await client.expressRouteCrossConnectionsListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg one",
    });
    await client.expressRouteCrossConnectionsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg one",
      crossConnectionName: "circuit key",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20one/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20one/providers/Microsoft.Network/expressRouteCrossConnections/circuit%20key"
    );
  });

  test("updateTags issues PATCH with a JSON tags body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CROSS_CONNECTION, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCrossConnectionsUpdateTags(BASE, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdate issues PUT and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCrossConnectionsCreateOrUpdate(BASE, CROSS_CONNECTION);
    expect(result.name).toBe("<circuitServiceKey>");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CROSS_CONNECTION);
  });

  test("peering operations use GET, PUT and DELETE on the peering path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(PEERING);
      }
      return url.pathname.endsWith("/peerings") ? json({ value: [PEERING] }) : json(PEERING);
    });
    const client = new OrchidClient({ fetch });
    const peeringParams = { ...BASE, peeringName: "AzurePrivatePeering" };
    const list = await client.expressRouteCrossConnectionPeeringsList(BASE);
    expect(list.value).toHaveLength(1);
    const got = await client.expressRouteCrossConnectionPeeringsGet(peeringParams);
    expect(got.name).toBe("AzurePrivatePeering");
    await client.expressRouteCrossConnectionPeeringsCreateOrUpdate(peeringParams, PEERING);
    const deleted = await client.expressRouteCrossConnectionPeeringsDelete(peeringParams);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteCrossConnections/cc/peerings/AzurePrivatePeering"
    );
  });

  test("troubleshooting tables POST to arpTables, routeTables and routeTablesSummary", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("/arpTables/")) {
        return json({
          value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254", macAddress: "885a.9269.9110" }],
        });
      }
      if (url.pathname.includes("/routeTablesSummary/")) {
        return json({
          value: [{ asn: 65514, neighbor: "10.6.1.112", stateOrPrefixesReceived: "Active", upDown: "1d14h" }],
        });
      }
      return json({
        value: [{ locPrf: "", network: "10.6.0.0/16", nextHop: "10.6.1.12", path: "65514", weight: 0 }],
      });
    });
    const client = new OrchidClient({ fetch });
    const params = { ...BASE, peeringName: "AzurePrivatePeering", devicePath: "primary" };
    const arp = await client.expressRouteCrossConnectionsListArpTable(params);
    expect(arp.value?.[0]?.macAddress).toBe("885a.9269.9110");
    const routes = await client.expressRouteCrossConnectionsListRoutesTable(params);
    expect(routes.value?.[0]?.network).toBe("10.6.0.0/16");
    const summary = await client.expressRouteCrossConnectionsListRoutesTableSummary(params);
    expect(summary.value?.[0]?.asn).toBe(65514);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteCrossConnections/cc/peerings/AzurePrivatePeering/arpTables/primary"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CROSS_CONNECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCrossConnectionsGet(BASE)).resolves.toEqual(CROSS_CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .expressRouteCrossConnectionsList({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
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
    await expect(client.expressRouteCrossConnectionsGet(BASE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCrossConnectionsGet(BASE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/expressRouteCrossConnections")
    ).toThrow("Unsupported protocol");
    expect(() => client.expressRouteCrossConnectionsGet({ ...BASE, crossConnectionName: "" })).toThrow(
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
    await expect(
      client.expressRouteCrossConnectionsList({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cross connection list handler executes the SDK call", async () => {
    const payload = { value: [CROSS_CONNECTION] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_list");
    if (!tool) {
      throw new Error("express_route_cross_connections_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("peering get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connection_peerings_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_cross_connection_peerings_get", {
      ...BASE,
      peeringName: "AzurePrivatePeering",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update sends the validated body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(PEERING, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("express_route_cross_connection_peerings_create_or_update", {
      ...BASE,
      peeringName: "AzurePrivatePeering",
      body: { name: "AzurePrivatePeering", properties: { vlanId: 200, peerASN: 200 } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "AzurePrivatePeering",
      properties: { vlanId: 200, peerASN: 200 },
    });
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
    const result = await tool.handler({ ...BASE, peeringName: "AzurePrivatePeering" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("arp table handler rejects a blank device path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connections_list_arp_table", {
      ...BASE,
      peeringName: "AzurePrivatePeering",
      devicePath: "",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("express_route_cross_connections_list_arp_table", {
      ...BASE,
      peeringName: "AzurePrivatePeering",
      devicePath: "secondary",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });
});
