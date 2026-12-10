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
  etag: 'W/"c0e6477e-8150-4d4f-9bf6-bb10e6acb63a"',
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
  etag: 'W/"72090554-7e3b-43f2-80ad-99a9020dcb11"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>/peerings/AzurePrivatePeering",
  name: "AzurePrivatePeering",
  properties: {
    azureASN: 12076,
    peerASN: 200,
    peeringType: "AzurePrivatePeering",
    primaryPeerAddressPrefix: "192.168.16.252/30",
    provisioningState: "Succeeded",
    secondaryPeerAddressPrefix: "192.168.18.252/30",
    state: "Enabled",
    vlanId: 200,
  },
};

const BASE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "CrossConnection-SiliconValley",
  crossConnectionName: "circuit-key",
};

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
    const result = await client.expressRouteCrossConnectionsList({ subscriptionId: "sub" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/expressRouteCrossConnections");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup and get encode path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const client = createClient({ fetch });
    await client.expressRouteCrossConnectionsListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg one",
    });
    await client.expressRouteCrossConnectionsGet(BASE_PARAMS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20one/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/circuit-key"
    );
  });

  test("updateTags issues PATCH with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCrossConnectionsUpdateTags(BASE_PARAMS, {
      tags: { tag1: "value1" },
    });
    expect(result).toEqual(CROSS_CONNECTION);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("peerings list/get/createOrUpdate/delete use the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [PEERING] });
      if (call === 3) return json(PEERING, 201);
      if (call === 4) return new Response(null, { status: 204 });
      return json(PEERING);
    });
    const client = new OrchidClient({ fetch });
    const peeringParams = { ...BASE_PARAMS, peeringName: "AzurePrivatePeering" };
    const list = await client.expressRouteCrossConnectionPeeringsList(BASE_PARAMS);
    expect(list.value).toHaveLength(1);
    await client.expressRouteCrossConnectionPeeringsGet(peeringParams);
    const created = await client.expressRouteCrossConnectionPeeringsCreateOrUpdate(peeringParams, PEERING);
    expect(created.name).toBe("AzurePrivatePeering");
    const deleted = await client.expressRouteCrossConnectionPeeringsDelete(peeringParams);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/peerings")).toBe(true);
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/peerings/AzurePrivatePeering")).toBe(true);
  });

  test("arp/route table POST operations interpolate the device path", async () => {
    const arp = {
      value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254", macAddress: "885a.9269.9110" }],
    };
    const routes = { value: [{ network: "10.6.0.0/16", nextHop: "10.6.1.12", path: "65514", weight: 0 }] };
    const summary = {
      value: [{ asn: 65514, neighbor: "10.6.1.112", stateOrPrefixesReceived: "Active", upDown: "1d14h" }],
    };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json(arp);
      if (call === 2) return json(routes);
      return json(summary);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...BASE_PARAMS, peeringName: "AzurePrivatePeering", devicePath: "primary" };
    expect(await client.expressRouteCrossConnectionsListArpTable(params)).toEqual(arp);
    expect(await client.expressRouteCrossConnectionsListRoutesTable(params)).toEqual(routes);
    expect(await client.expressRouteCrossConnectionsListRoutesTableSummary(params)).toEqual(summary);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/arpTables/primary")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/routeTables/primary")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/routeTablesSummary/primary")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CROSS_CONNECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCrossConnectionsGet(BASE_PARAMS)).resolves.toEqual(CROSS_CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .expressRouteCrossConnectionsList({ subscriptionId: "sub" })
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

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections")
    ).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.expressRouteCrossConnectionsGet({ ...BASE_PARAMS, crossConnectionName: "" })
    ).toThrow("Missing required path parameter");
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
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_cross_connections_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_get");
    if (!tool) {
      throw new Error("express_route_cross_connections_get tool missing");
    }
    const result = await tool.handler(BASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CROSS_CONNECTION));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connections_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_cross_connections_list", { subscriptionId: "sub" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("returns serialized data for table tools and errors for unknown tools", async () => {
    const summary = { value: [{ asn: 65514, neighbor: "10.6.1.112", upDown: "1d14h" }] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(summary)).fetch }));
    const ok = await server.callTool("express_route_cross_connections_list_routes_table_summary", {
      ...BASE_PARAMS,
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(summary));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  test("peering delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connection_peerings_delete");
    if (!tool) {
      throw new Error("express_route_cross_connection_peerings_delete tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, peeringName: "AzurePrivatePeering" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("update tags handler forwards the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_cross_connections_update_tags", {
      ...BASE_PARAMS,
      body: { tags: { tag1: "value1", tag2: "value2" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1", tag2: "value2" } });
  });
});
