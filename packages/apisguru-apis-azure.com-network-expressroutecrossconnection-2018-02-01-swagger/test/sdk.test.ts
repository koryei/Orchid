import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteCrossConnectionClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  ExpressRouteCrossConnectionPeeringsCreateOrUpdateInput,
  ExpressRouteCrossConnectionsListInput,
  ExpressRouteCrossConnectionsUpdateTagsInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CROSS_CONNECTION = {
  etag: 'W/"c0e6477e-8150-4d4f-9bf6-bb10e6acb63a"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/circuitServiceKey",
  location: "brazilsouth",
  name: "circuitServiceKey",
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

const PEERING = {
  etag: 'W/"72090554-7e3b-43f2-80ad-99a9020dcb11"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/circuitServiceKey/peerings/AzurePrivatePeering",
  name: "AzurePrivatePeering",
  properties: {
    azureASN: 12076,
    gatewayManagerEtag: "",
    lastModifiedBy: "Customer",
    peerASN: 200,
    peeringType: "AzurePrivatePeering",
    primaryPeerAddressPrefix: "192.168.16.252/30",
    provisioningState: "Succeeded",
    secondaryPeerAddressPrefix: "192.168.18.252/30",
    state: "Enabled",
    vlanId: 200,
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 12 ExpressRouteCrossConnection operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(12);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}")).toBe(true);
    expect(keys.has("PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}")).toBe(true);
    expect(keys.has("PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings")).toBe(true);
    expect(keys.has("DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}")).toBe(true);
    expect(keys.has("PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}")).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("express_route_cross_connections_get")?.operationId).toBe(
      "ExpressRouteCrossConnections_Get"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ExpressRouteCrossConnectionClient", () => {
  test("list calls the subscription-wide endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [CROSS_CONNECTION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "subid" });

    expect(result?.value?.[0]?.name).toBe("circuitServiceKey");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/expressRouteCrossConnections");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("listByResourceGroup scopes the request to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByResourceGroup({ subscriptionId: "subid", resourceGroupName: "rg-1" });

    expect(result?.value).toEqual([]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg-1/providers/Microsoft.Network/expressRouteCrossConnections"
    );
  });

  test("get returns a single cross connection", async () => {
    const mock = makeFetch([jsonResponse(CROSS_CONNECTION)]);
    const client = new ExpressRouteCrossConnectionClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.get({
      subscriptionId: "subid",
      resourceGroupName: "CrossConnection-SiliconValley",
      crossConnectionName: "circuitServiceKey",
    });

    expect(result?.properties?.bandwidthInMbps).toBe(1000);
    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/"
    );
  });

  test("updateTags PATCHes the tags body", async () => {
    const mock = makeFetch([jsonResponse({ ...CROSS_CONNECTION, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      body: { tags: { tag1: "value1" } },
    });

    expect(result?.tags?.tag1).toBe("value1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("createOrUpdate PUTs the full resource", async () => {
    const mock = makeFetch([jsonResponse(CROSS_CONNECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      body: { location: "brazilsouth", properties: { bandwidthInMbps: 1000 } },
    });

    expect(result?.location).toBe("brazilsouth");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("brazilsouth");
  });

  test("listPeerings returns the peering collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [PEERING] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listPeerings({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
    });

    expect(result?.value?.[0]?.name).toBe("AzurePrivatePeering");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg-1/providers/Microsoft.Network/expressRouteCrossConnections/cc-1/peerings"
    );
  });

  test("deletePeering accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deletePeering({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith(
      "/expressRouteCrossConnections/cc-1/peerings/AzurePrivatePeering"
    );
  });

  test("getPeering returns a single peering", async () => {
    const mock = makeFetch([jsonResponse(PEERING)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getPeering({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
    });

    expect(result?.properties?.vlanId).toBe(200);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("createOrUpdatePeering PUTs the peering body", async () => {
    const mock = makeFetch([jsonResponse(PEERING, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdatePeering({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
      body: { properties: { peeringType: "AzurePrivatePeering", vlanId: 200 } },
    });

    expect(result?.name).toBe("AzurePrivatePeering");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("AzurePrivatePeering");
  });

  test("listArpTable POSTs to the arpTables device path", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254", macAddress: "885a.9269.9110" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listArpTable({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });

    expect(result?.value?.[0]?.macAddress).toBe("885a.9269.9110");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/arpTables/primary");
  });

  test("listRoutesTable POSTs and returns route entries", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ network: "10.6.0.0/16", nextHop: "10.6.1.12", path: "65514", weight: 0 }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRoutesTable({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });

    expect(result?.value?.[0]?.network).toBe("10.6.0.0/16");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/routeTables/primary");
  });

  test("listRoutesTableSummary POSTs and returns summary entries", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ asn: 65514, neighbor: "10.6.1.112", stateOrPrefixesReceived: "Active", upDown: "1d14h" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRoutesTableSummary({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });

    expect(result?.value?.[0]?.asn).toBe(65514);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/routeTablesSummary/primary");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [PEERING] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listPeerings({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
    });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.list({ subscriptionId: "subid" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get({ subscriptionId: "s", resourceGroupName: "r", crossConnectionName: "c" }))
      .rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.list({ subscriptionId: "subid" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.list({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.list({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.list({ subscriptionId: "subid" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("express_route_cross_connections_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [CROSS_CONNECTION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "express_route_cross_connections_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "subid" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("express_route_cross_connections_update_tags handler sends the tags body", async () => {
    const mock = makeFetch([jsonResponse({ ...CROSS_CONNECTION, tags: { tag2: "value2" } })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "express_route_cross_connections_update_tags");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      body: { tags: { tag2: "value2" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain("value2");
  });

  test("express_route_cross_connection_peerings_delete handler resolves a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "express_route_cross_connection_peerings_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("express_route_cross_connection_peerings_get handler returns the peering", async () => {
    const mock = makeFetch([jsonResponse(PEERING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "express_route_cross_connection_peerings_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
    });
    expect(result).toEqual(PEERING);
  });

  test("express_route_cross_connections_list_arp_table handler returns the ARP table", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ age: 0, interface: "Microsoft" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "express_route_cross_connections_list_arp_table");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });
    expect(result).toEqual({ value: [{ age: 0, interface: "Microsoft" }] });
  });

  test("express_route_cross_connections_list_routes_table_summary handler posts to the device path", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ asn: 65514 }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "express_route_cross_connections_list_routes_table_summary"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });
    expect(result).toEqual({ value: [{ asn: 65514 }] });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/routeTablesSummary/primary");
  });

  test("express_route_cross_connection_peerings_create_or_update handler PUTs the peering", async () => {
    const mock = makeFetch([jsonResponse(PEERING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "express_route_cross_connection_peerings_create_or_update"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg-1",
      crossConnectionName: "cc-1",
      peeringName: "AzurePrivatePeering",
      body: { properties: { vlanId: 200 } },
    });
    expect(mock.calls[0]?.method).toBe("PUT");
  });
});

describe("Zod schemas", () => {
  test("ExpressRouteCrossConnectionsListInput rejects unknown properties", () => {
    expect(ExpressRouteCrossConnectionsListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(
      false
    );
  });

  test("ExpressRouteCrossConnectionsListInput rejects an empty subscription id", () => {
    expect(ExpressRouteCrossConnectionsListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("ExpressRouteCrossConnectionsUpdateTagsInput requires the body", () => {
    expect(
      ExpressRouteCrossConnectionsUpdateTagsInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "r",
        crossConnectionName: "c",
      }).success
    ).toBe(false);
    expect(
      ExpressRouteCrossConnectionsUpdateTagsInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "r",
        crossConnectionName: "c",
        body: { tags: { a: "b" } },
      }).success
    ).toBe(true);
  });

  test("ExpressRouteCrossConnectionPeeringsCreateOrUpdateInput rejects an invalid peering type", () => {
    expect(
      ExpressRouteCrossConnectionPeeringsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "r",
        crossConnectionName: "c",
        peeringName: "p",
        body: { properties: { peeringType: "NotAPeeringType" } },
      }).success
    ).toBe(false);
    expect(
      ExpressRouteCrossConnectionPeeringsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "r",
        crossConnectionName: "c",
        peeringName: "p",
        body: { properties: { peeringType: "MicrosoftPeering" } },
      }).success
    ).toBe(true);
  });
});
