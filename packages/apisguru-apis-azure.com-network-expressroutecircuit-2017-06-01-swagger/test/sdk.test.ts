import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteCircuitClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  ExpressRouteCircuitsGetInput,
  ExpressRouteCircuitsListArpTableInput,
  ExpressRouteCircuitPeeringsCreateOrUpdateInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CIRCUIT = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1",
  name: "circuit-1",
  type: "Microsoft.Network/expressRouteCircuits",
  location: "westus",
  sku: { name: "Standard_MeteredData", tier: "Standard", family: "MeteredData" },
  properties: {
    serviceKey: "service-key-1",
    circuitProvisioningState: "Enabled",
    serviceProviderProvisioningState: "Provisioned",
  },
};

const AUTHORIZATION = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1/authorizations/auth-1",
  name: "auth-1",
  properties: { authorizationKey: "key-1", authorizationUseStatus: "Available" },
};

const PEERING = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1/peerings/peering-1",
  name: "peering-1",
  properties: {
    peeringType: "AzurePrivatePeering",
    state: "Enabled",
    vlanId: 200,
    primaryPeerAddressPrefix: "192.168.16.252/30",
    secondaryPeerAddressPrefix: "192.168.18.252/30",
  },
};

const STATS = { primarybytesIn: 1, primarybytesOut: 2, secondarybytesIn: 3, secondarybytesOut: 4 };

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

const circuitScope = { subscriptionId: "sub-1", resourceGroupName: "rg", circuitName: "circuit-1" };
const peeringScope = { ...circuitScope, peeringName: "peering-1" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 19 ExpressRoute operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(19);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits")).toBe(
      true
    );
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats"
      )
    ).toBe(true);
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
    expect(findTool("expressroutecircuits_get_stats")?.operationId).toBe("ExpressRouteCircuits_GetStats");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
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

describe("ExpressRouteCircuitClient", () => {
  test("listAllCircuits calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [CIRCUIT], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllCircuits({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("circuit-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/expressRouteCircuits");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
  });

  test("listServiceProviders returns all bandwidths offered", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ properties: { peeringLocations: ["Amsterdam"], bandwidthsOffered: [] } }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listServiceProviders({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.properties?.peeringLocations).toEqual(["Amsterdam"]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Network/expressRouteServiceProviders"
    );
  });

  test("listCircuits scopes the request to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [CIRCUIT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listCircuits({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits"
    );
  });

  test("getCircuit returns the circuit resource", async () => {
    const mock = makeFetch([jsonResponse(CIRCUIT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCircuit(circuitScope);

    expect(result?.sku?.tier).toBe("Standard");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1"
    );
  });

  test("createOrUpdateCircuit PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(CIRCUIT, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateCircuit({ ...circuitScope, body: { location: "westus" } });

    expect(result?.name).toBe("circuit-1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "westus" }));
  });

  test("deleteCircuit accepts a 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = new ExpressRouteCircuitClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.deleteCircuit(circuitScope);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1"
    );
  });

  test("listAuthorizations returns the authorization list", async () => {
    const mock = makeFetch([jsonResponse({ value: [AUTHORIZATION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAuthorizations(circuitScope);

    expect(result?.value?.[0]?.properties?.authorizationUseStatus).toBe("Available");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1/authorizations"
    );
  });

  test("getAuthorization encodes the authorization name", async () => {
    const mock = makeFetch([jsonResponse(AUTHORIZATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAuthorization({ ...circuitScope, authorizationName: "auth-1" });

    expect(result?.name).toBe("auth-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1/authorizations/auth-1"
    );
  });

  test("createOrUpdateAuthorization sends the authorization body", async () => {
    const mock = makeFetch([jsonResponse(AUTHORIZATION)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdateAuthorization({
      ...circuitScope,
      authorizationName: "auth-1",
      body: { properties: { authorizationKey: "key-1" } },
    });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("key-1");
  });

  test("deleteAuthorization accepts a 200 with no body", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteAuthorization({ ...circuitScope, authorizationName: "auth-1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listPeerings and getPeering hit the peering endpoints", async () => {
    const mock = makeFetch([jsonResponse({ value: [PEERING] }), jsonResponse(PEERING)]);
    const client = createClient({ fetch: mock.fetch });

    const listed = await client.listPeerings(circuitScope);
    expect(listed?.value?.[0]?.properties?.vlanId).toBe(200);

    const fetched = await client.getPeering(peeringScope);
    expect(fetched?.properties?.peeringType).toBe("AzurePrivatePeering");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1/peerings/peering-1"
    );
  });

  test("createOrUpdatePeering and deletePeering use PUT and DELETE", async () => {
    const mock = makeFetch([jsonResponse(PEERING), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });

    await client.createOrUpdatePeering({ ...peeringScope, body: { properties: { vlanId: 200 } } });
    await client.deletePeering(peeringScope);

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[1]?.method).toBe("DELETE");
  });

  test("listArpTable posts to the arpTables endpoint", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ macAddress: "00-11-22-33-44-55", age: 3 }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listArpTable({ ...peeringScope, devicePath: "primary" });

    expect(result?.value?.[0]?.age).toBe(3);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuit-1/peerings/peering-1/arpTables/primary"
    );
  });

  test("listRoutesTable and listRoutesTableSummary post to their endpoints", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ network: "10.0.0.0/8", nextHop: "10.0.0.1" }] }),
      jsonResponse({ value: [{ neighbor: "10.0.0.1", as: 12076 }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const routes = await client.listRoutesTable({ ...peeringScope, devicePath: "secondary" });
    expect(routes?.value?.[0]?.nextHop).toBe("10.0.0.1");

    const summary = await client.listRoutesTableSummary({ ...peeringScope, devicePath: "secondary" });
    expect(summary?.value?.[0]?.as).toBe(12076);

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/routeTables/secondary");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/routeTablesSummary/secondary");
  });

  test("getPeeringStats and getCircuitStats return stats", async () => {
    const mock = makeFetch([jsonResponse(STATS), jsonResponse(STATS)]);
    const client = createClient({ fetch: mock.fetch });

    const peeringStats = await client.getPeeringStats(peeringScope);
    expect(peeringStats?.primarybytesIn).toBe(1);

    const circuitStats = await client.getCircuitStats(circuitScope);
    expect(circuitStats?.secondarybytesOut).toBe(4);

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/peerings/peering-1/stats");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/circuit-1/stats");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(CIRCUIT)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCircuit(circuitScope);

    expect(result?.name).toBe("circuit-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up with ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getCircuit(circuitScope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCircuit(circuitScope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCircuit(circuitScope)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllCircuits({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAllCircuits({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAllCircuits({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("expressroutecircuits_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(CIRCUIT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "expressroutecircuits_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(circuitScope);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(CIRCUIT);
    expect(mock.calls.length).toBe(1);
  });

  test("expressroutecircuitpeerings_create_or_update handler sends the peering body", async () => {
    const mock = makeFetch([jsonResponse(PEERING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "expressroutecircuitpeerings_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...peeringScope, body: { properties: { vlanId: 200 } } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("200");
  });

  test("expressroutecircuits_delete handler reports deletion", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "expressroutecircuits_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(circuitScope);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("expressroutecircuits_list_arp_table handler posts with the device path", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "expressroutecircuits_list_arp_table");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ ...peeringScope, devicePath: "primary" });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/arpTables/primary");
  });

  test("expressroutecircuits_get_stats handler returns circuit stats", async () => {
    const mock = makeFetch([jsonResponse(STATS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "expressroutecircuits_get_stats");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(circuitScope);
    expect(result).toEqual(STATS);
  });
});

describe("Zod schemas", () => {
  test("ExpressRouteCircuitsGetInput rejects unknown properties", () => {
    expect(ExpressRouteCircuitsGetInput.safeParse({ ...circuitScope, unexpected: true }).success).toBe(false);
  });

  test("ExpressRouteCircuitsGetInput rejects an empty circuit name", () => {
    expect(
      ExpressRouteCircuitsGetInput.safeParse({ ...circuitScope, circuitName: "" }).success
    ).toBe(false);
  });

  test("ExpressRouteCircuitsListArpTableInput requires the device path", () => {
    expect(ExpressRouteCircuitsListArpTableInput.safeParse(peeringScope).success).toBe(false);
    expect(
      ExpressRouteCircuitsListArpTableInput.safeParse({ ...peeringScope, devicePath: "primary" }).success
    ).toBe(true);
  });

  test("ExpressRouteCircuitPeeringsCreateOrUpdateInput requires the body", () => {
    expect(ExpressRouteCircuitPeeringsCreateOrUpdateInput.safeParse(peeringScope).success).toBe(false);
    expect(
      ExpressRouteCircuitPeeringsCreateOrUpdateInput.safeParse({ ...peeringScope, body: { properties: {} } })
        .success
    ).toBe(true);
  });
});
