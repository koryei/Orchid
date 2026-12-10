import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp.js";
import { jsonResponse, makeFetch, rawResponse } from "./patch-snippet.js";

const CROSS_CONNECTION = {
  etag: 'W/"c0e6477e-8150-4d4f-9bf6-bb10e6acb63a"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>",
  location: "brazilsouth",
  name: "<circuitServiceKey>",
  type: "Microsoft.Network/expressRouteCrossConnections",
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
};

const PEERING = {
  etag: 'W/"72090554-7e3b-43f2-80ad-99a9020dcb11"',
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>/peerings/AzurePrivatePeering",
  name: "AzurePrivatePeering",
  properties: {
    azureASN: 12076,
    gatewayManagerEtag: "",
    peerASN: 200,
    peeringType: "AzurePrivatePeering",
    primaryAzurePort: "",
    primaryPeerAddressPrefix: "192.168.16.252/30",
    provisioningState: "Succeeded",
    secondaryAzurePort: "",
    secondaryPeerAddressPrefix: "192.168.18.252/30",
    state: "Enabled",
    vlanId: 200,
  },
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS declares all 12 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}"
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(12);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("OrchidClient", () => {
  test("builds the subscription-wide list URL with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [CROSS_CONNECTION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.expressRouteCrossConnectionsList({ subscriptionId: "subid" });

    expect(result.value?.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/expressRouteCrossConnections");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("lists by resource group with an encoded resource group name", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new OrchidClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.expressRouteCrossConnectionsListByResourceGroup({
      subscriptionId: "subid",
      resourceGroupName: "Cross Connection",
      apiVersion: "2019-07-01",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/Cross%20Connection/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("gets a single cross connection", async () => {
    const mock = makeFetch([jsonResponse(CROSS_CONNECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.expressRouteCrossConnectionsGet({
      subscriptionId: "subid",
      resourceGroupName: "CrossConnection-SiliconValley",
      crossConnectionName: "<circuitServiceKey>",
    });

    expect(result.properties?.peeringLocation).toBe("SiliconValley");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/%3CcircuitServiceKey%3E"
    );
  });

  test("patches tags with a JSON body", async () => {
    const mock = makeFetch([jsonResponse({ ...CROSS_CONNECTION, tags: { tag1: "value1", tag2: "value2" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.expressRouteCrossConnectionsUpdateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      body: { tags: { tag1: "value1", tag2: "value2" } },
    });

    expect(result.tags?.tag2).toBe("value2");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ tags: { tag1: "value1", tag2: "value2" } });
  });

  test("puts a cross connection body", async () => {
    const mock = makeFetch([jsonResponse(CROSS_CONNECTION)]);
    const client = createClient({ fetch: mock.fetch });
    await client.expressRouteCrossConnectionsCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      body: { location: "brazilsouth", properties: { bandwidthInMbps: 1000 } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(JSON.parse(call?.body ?? "{}").properties.bandwidthInMbps).toBe(1000);
  });

  test("lists peerings under a cross connection", async () => {
    const mock = makeFetch([jsonResponse({ value: [PEERING] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.expressRouteCrossConnectionPeeringsList({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
    });

    expect(result.value?.[0]?.name).toBe("AzurePrivatePeering");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/peerings");
  });

  test("gets, creates and deletes a peering", async () => {
    const mock = makeFetch([
      jsonResponse(PEERING),
      jsonResponse(PEERING, 201),
      new Response(null, { status: 204 }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const base = {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
    };

    const fetched = await client.expressRouteCrossConnectionPeeringsGet(base);
    expect(fetched.properties?.vlanId).toBe(200);

    const created = await client.expressRouteCrossConnectionPeeringsCreateOrUpdate({
      ...base,
      body: { properties: { peeringType: "AzurePrivatePeering", vlanId: 200 } },
    });
    expect(created.properties?.peeringType).toBe("AzurePrivatePeering");

    const deleted = await client.expressRouteCrossConnectionPeeringsDelete(base);
    expect(deleted).toBeUndefined();
    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("posts ARP table, routes table and routes table summary diagnostics", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254" }] }),
      jsonResponse({ value: [{ network: "10.6.0.0/16", nextHop: "10.6.1.12", weight: 0 }] }),
      jsonResponse({ value: [{ asn: 65514, neighbor: "10.6.1.112", upDown: "1d14h" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const base = {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    };

    const arp = await client.expressRouteCrossConnectionsListArpTable(base);
    expect(arp.value?.[0]?.ipAddress).toBe("192.116.14.254");

    const routes = await client.expressRouteCrossConnectionsListRoutesTable(base);
    expect(routes.value?.[0]?.nextHop).toBe("10.6.1.12");

    const summary = await client.expressRouteCrossConnectionsListRoutesTableSummary(base);
    expect(summary.value?.[0]?.asn).toBe(65514);

    expect(mock.calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith(
      "/peerings/AzurePrivatePeering/arpTables/primary"
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith(
      "/peerings/AzurePrivatePeering/routeTables/primary"
    );
    expect(new URL(mock.calls[2]?.url ?? "").pathname).toEndWith(
      "/peerings/AzurePrivatePeering/routeTablesSummary/primary"
    );
  });

  test("sends the bearer token and custom headers", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({
      fetch: mock.fetch,
      accessToken: "token-value",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.expressRouteCrossConnectionsList({ subscriptionId: "subid" });

    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers.authorization).toBe("Bearer token-value");
    expect(mock.calls[0]?.headers["x-ms-client-request-id"]).toBe("abc");
    expect(mock.calls[0]?.headers.accept).toBe("application/json");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [CROSS_CONNECTION] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.expressRouteCrossConnectionsList({ subscriptionId: "subid" });

    expect(result.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.expressRouteCrossConnectionsList({ subscriptionId: "subid" });
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.expressRouteCrossConnectionsGet({
        subscriptionId: "subid",
        resourceGroupName: "rg",
        crossConnectionName: "missing",
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "subid" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects an empty path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("buildUrl blocks cross-origin paths", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    const url = client.buildUrl("/subscriptions/a/providers/Microsoft.Network/expressRouteCrossConnections", {
      "api-version": "2019-07-01",
    });
    expect(url.origin).toBe("https://management.azure.com");
  });
});

describe("MCP tool handlers", () => {
  test("get tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(CROSS_CONNECTION)]);
    const tools = createMcpTools(createClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "ExpressRouteCrossConnections_Get");
    expect(tool).toBeDefined();

    const parsed = tool?.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
    });
    expect(parsed?.success).toBe(true);
    if (!parsed || !parsed.success || !tool) return;

    const result = await tool.handler(parsed.data);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("SiliconValley");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject missing required path parameters and unknown properties", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "ExpressRouteCrossConnectionPeerings_Get");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        crossConnectionName: "cc",
        peeringName: "p",
        unexpected: true,
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        crossConnectionName: "cc",
        peeringName: "p",
      }).success
    ).toBe(true);
  });

  test("create_or_update tool requires a body", async () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.operationId === "ExpressRouteCrossConnectionPeerings_CreateOrUpdate"
    );
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        crossConnectionName: "cc",
        peeringName: "p",
      }).success
    ).toBe(false);

    const mock = makeFetch([jsonResponse(PEERING)]);
    const tools = createMcpTools(createClient({ fetch: mock.fetch }));
    const bound = tools.find(
      (entry) => entry.operationId === "ExpressRouteCrossConnectionPeerings_CreateOrUpdate"
    );
    const result = await bound?.handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
      body: { properties: { vlanId: 200 } },
    });
    expect(result?.isError).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("handler returns an isError result for API failures", async () => {
    const mock = makeFetch([jsonResponse({ error: "boom" }, 404)]);
    const tools = createMcpTools(createClient({ fetch: mock.fetch, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.operationId === "ExpressRouteCrossConnections_List");

    const result = await tool?.handler({ subscriptionId: "subid" });
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("404");
  });

  test("handler returns an isError result for invalid input", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "ExpressRouteCrossConnections_List");
    const result = await tool?.handler({ subscriptionId: "" });
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("Invalid input");
  });

  test("MCP server lists and dispatches tools by name", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const server = createMcpServer(createClient({ fetch: mock.fetch }));

    expect(server.name).toBe(
      "apisguru-apis-azure.com-network-expressroutecrossconnection-2019-07-01-swagger"
    );
    expect(server.listTools().length).toBe(12);

    const ok = await server.callTool("express_route_cross_connections_list", { subscriptionId: "subid" });
    expect(ok.isError).toBeUndefined();

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(MCP_SERVER.tools.length).toBe(12);
  });
});
