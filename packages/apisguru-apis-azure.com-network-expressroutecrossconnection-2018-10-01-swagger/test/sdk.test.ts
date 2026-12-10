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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const ARP_TABLE = {
  value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254", macAddress: "885a.9269.9110" }],
};

const ROUTES_TABLE = {
  value: [{ locPrf: "", network: "10.6.0.0/16", nextHop: "10.6.1.12", path: "65514", weight: 0 }],
};

const ROUTES_SUMMARY = {
  value: [{ asn: 65514, neighbor: "10.6.1.112", stateOrPrefixesReceived: "Active", upDown: "1d14h" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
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
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists cross connections in a subscription with api-version", async () => {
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
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes resource group and cross connection path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const client = createClient({ fetch });
    const result = await client.expressRouteCrossConnectionsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      crossConnectionName: "circuit key",
    });
    expect(result).toEqual(CROSS_CONNECTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Network/expressRouteCrossConnections/circuit%20key"
    );
  });

  test("listByResourceGroup targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCrossConnectionsListByResourceGroup({
      subscriptionId: "subid",
      resourceGroupName: "CrossConnection-SiliconValley",
    });
    expect(result.value).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections"
    );
  });

  test("updateTags issues PATCH with a JSON body and bearer token", async () => {
    const tagged = { ...CROSS_CONNECTION, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCrossConnectionsUpdateTags(
      { subscriptionId: "subid", resourceGroupName: "rg", crossConnectionName: "cc" },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdate issues PUT and returns the cross connection", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCrossConnectionsCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg", crossConnectionName: "cc" },
      CROSS_CONNECTION
    );
    expect(result.name).toBe("<circuitServiceKey>");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CROSS_CONNECTION);
  });

  test("peerings list and get hit the peering paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/peerings") ? json({ value: [PEERING] }) : json(PEERING)
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "subid", resourceGroupName: "rg", crossConnectionName: "cc" };
    const list = await client.expressRouteCrossConnectionPeeringsList(base);
    expect(list.value).toEqual([PEERING]);
    const get = await client.expressRouteCrossConnectionPeeringsGet({
      ...base,
      peeringName: "AzurePrivatePeering",
    });
    expect(get.name).toBe("AzurePrivatePeering");
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteCrossConnections/cc/peerings/AzurePrivatePeering"
    );
  });

  test("peering createOrUpdate uses PUT and delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PEERING, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
    };
    const created = await client.expressRouteCrossConnectionPeeringsCreateOrUpdate(params, PEERING);
    expect(created.properties?.vlanId).toBe(200);
    expect(calls[0]?.method).toBe("PUT");
    const deleted = await client.expressRouteCrossConnectionPeeringsDelete(params);
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("diagnostic table operations POST to arpTables, routeTables and routeTablesSummary", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("/arpTables/")) return json(ARP_TABLE);
      if (url.pathname.includes("/routeTablesSummary/")) return json(ROUTES_SUMMARY);
      return json(ROUTES_TABLE);
    });
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    };
    expect(await client.expressRouteCrossConnectionsListArpTable(params)).toEqual(ARP_TABLE);
    expect(await client.expressRouteCrossConnectionsListRoutesTable(params)).toEqual(ROUTES_TABLE);
    expect(await client.expressRouteCrossConnectionsListRoutesTableSummary(params)).toEqual(ROUTES_SUMMARY);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteCrossConnections/cc/peerings/AzurePrivatePeering/routeTablesSummary/primary"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PEERING)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.expressRouteCrossConnectionPeeringsGet({
        subscriptionId: "s",
        resourceGroupName: "rg",
        crossConnectionName: "cc",
        peeringName: "AzurePrivatePeering",
      })
    ).resolves.toEqual(PEERING);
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
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections")
    ).toThrow("Unsupported protocol");
    expect(() => client.expressRouteCrossConnectionsList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.expressRouteCrossConnectionsListArpTable({
        subscriptionId: "s",
        resourceGroupName: "rg",
        crossConnectionName: "cc",
        peeringName: "p",
        devicePath: "",
      })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CROSS_CONNECTION));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nInjected: 1" });
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "subid" })).rejects.toThrow(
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
      client.expressRouteCrossConnectionsList({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_cross_connections_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CROSS_CONNECTION));
    expect(calls[0]?.method).toBe("GET");
  });

  test("peering create handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connection_peerings_create_or_update", {
      subscriptionId: "s",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_cross_connection_peerings_create_or_update", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
      body: PEERING,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("arp table tool posts and returns serialized data, unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ARP_TABLE)).fetch }));
    const ok = await server.callTool("express_route_cross_connections_list_arp_table", {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ARP_TABLE));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  test("delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connection_peerings_delete");
    if (!tool) {
      throw new Error("express_route_cross_connection_peerings_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("update tags handler forwards the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CROSS_CONNECTION, tags: { tag2: "value2" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_update_tags");
    if (!tool) {
      throw new Error("express_route_cross_connections_update_tags tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      body: { tags: { tag2: "value2" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });
});
