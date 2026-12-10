import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  SubnetsCreateOrUpdateInput,
  VirtualNetworksListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const VIRTUAL_NETWORK = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet",
  location: "westus",
  name: "test-vnet",
  type: "Microsoft.Network/virtualNetworks",
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    provisioningState: "Succeeded",
    subnets: [],
    virtualNetworkPeerings: [],
  },
};

const SUBNET = {
  id: "/subscriptions/subid/resourceGroups/subnet-test/providers/Microsoft.Network/virtualNetworks/vnetname/subnets/subnet1",
  name: "subnet1",
  properties: { addressPrefix: "10.0.0.0/16", provisioningState: "Succeeded" },
};

const PEERING = {
  id: "/subscriptions/subid/resourceGroups/peerTest/providers/Microsoft.Network/virtualNetworks/vnet1/virtualNetworkPeerings/peer",
  name: "peer",
  properties: {
    allowForwardedTraffic: true,
    allowGatewayTransit: false,
    allowVirtualNetworkAccess: true,
    peeringState: "Initiated",
    provisioningState: "Succeeded",
    remoteAddressSpace: { addressPrefixes: ["12.0.0.0/8"] },
    remoteVirtualNetwork: {
      id: "/subscriptions/subid/resourceGroups/peerTest/providers/Microsoft.Network/virtualNetworks/vnet2",
    },
    useRemoteGateways: false,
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
  test("SDK_ENDPOINTS covers all 16 virtual network operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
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
    expect(findTool("subnets_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
        { subscriptionId: "sub-1", resourceGroupName: "rg-1" }
      )
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualNetworks");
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

describe("VirtualNetworkClient", () => {
  test("listAllVirtualNetworks calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [VIRTUAL_NETWORK] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllVirtualNetworks({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("test-vnet");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
  });

  test("listVirtualNetworks scopes to a resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [VIRTUAL_NETWORK] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listVirtualNetworks({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks"
    );
  });

  test("deleteVirtualNetwork accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteVirtualNetwork({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getVirtualNetwork forwards $expand", async () => {
    const mock = makeFetch([jsonResponse(VIRTUAL_NETWORK)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVirtualNetwork({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      expand: "subnets",
    });

    expect(result?.location).toBe("westus");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("subnets");
  });

  test("updateVirtualNetworkTags PATCHes the tags body", async () => {
    const mock = makeFetch([jsonResponse({ ...VIRTUAL_NETWORK, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateVirtualNetworkTags({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      body: { tags: { tag1: "value1" } },
    });

    expect(result?.tags?.tag1).toBe("value1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("createOrUpdateVirtualNetwork PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(VIRTUAL_NETWORK, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateVirtualNetwork({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      body: { location: "westus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } },
    });

    expect(result?.name).toBe("test-vnet");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("10.0.0.0/16");
  });

  test("checkIPAddressAvailability sends the ipAddress query parameter", async () => {
    const mock = makeFetch([jsonResponse({ available: false, availableIPAddresses: ["10.0.1.5"] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkIPAddressAvailability({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      ipAddress: "10.0.1.4",
    });

    expect(result?.available).toBe(false);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/CheckIPAddressAvailability"
    );
  });

  test("listSubnets returns the subnet list", async () => {
    const mock = makeFetch([jsonResponse({ value: [SUBNET] })]);
    const client = new VirtualNetworkClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listSubnets({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "vnetname",
    });

    expect(result?.value?.[0]?.name).toBe("subnet1");
    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnetname/subnets"
    );
  });

  test("deleteSubnet issues a DELETE", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteSubnet({
      subscriptionId: "sub-1",
      resourceGroupName: "subnet-test",
      virtualNetworkName: "vnetname",
      subnetName: "subnet1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getSubnet returns the subnet", async () => {
    const mock = makeFetch([jsonResponse(SUBNET)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSubnet({
      subscriptionId: "sub-1",
      resourceGroupName: "subnet-test",
      virtualNetworkName: "vnetname",
      subnetName: "subnet1",
    });

    expect(result?.properties?.addressPrefix).toBe("10.0.0.0/16");
  });

  test("createOrUpdateSubnet PUTs the subnet body", async () => {
    const mock = makeFetch([jsonResponse(SUBNET)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateSubnet({
      subscriptionId: "sub-1",
      resourceGroupName: "subnet-test",
      virtualNetworkName: "vnetname",
      subnetName: "subnet1",
      body: { properties: { addressPrefix: "10.0.0.0/16" } },
    });

    expect(result?.name).toBe("subnet1");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("listVirtualNetworkUsage returns usage entries", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ currentValue: 2, limit: 3, unit: "Count" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listVirtualNetworkUsage({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "vnetName",
    });

    expect(result?.value?.[0]?.limit).toBe(3);
  });

  test("listVirtualNetworkPeerings returns peerings", async () => {
    const mock = makeFetch([jsonResponse({ value: [PEERING] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listVirtualNetworkPeerings({
      subscriptionId: "sub-1",
      resourceGroupName: "peerTest",
      virtualNetworkName: "vnet1",
    });

    expect(result?.value?.[0]?.properties?.peeringState).toBe("Initiated");
  });

  test("deleteVirtualNetworkPeering issues a DELETE", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteVirtualNetworkPeering({
      subscriptionId: "sub-1",
      resourceGroupName: "peerTest",
      virtualNetworkName: "vnet1",
      virtualNetworkPeeringName: "peer",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getVirtualNetworkPeering returns the peering", async () => {
    const mock = makeFetch([jsonResponse(PEERING)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVirtualNetworkPeering({
      subscriptionId: "sub-1",
      resourceGroupName: "peerTest",
      virtualNetworkName: "vnet1",
      virtualNetworkPeeringName: "peer",
    });

    expect(result?.properties?.useRemoteGateways).toBe(false);
  });

  test("createOrUpdateVirtualNetworkPeering PUTs the peering body", async () => {
    const mock = makeFetch([jsonResponse(PEERING, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateVirtualNetworkPeering({
      subscriptionId: "sub-1",
      resourceGroupName: "peerTest",
      virtualNetworkName: "vnet1",
      virtualNetworkPeeringName: "peer",
      body: { properties: { allowVirtualNetworkAccess: true } },
    });

    expect(result?.name).toBe("peer");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("allowVirtualNetworkAccess");
  });

  test("listAllVirtualNetworksPaged follows the nextLink cursor", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [VIRTUAL_NETWORK], nextLink: "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.Network/virtualNetworks?page=2" }),
      jsonResponse({ value: [{ ...VIRTUAL_NETWORK, name: "vnet2" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const all = await client.listAllVirtualNetworksPaged({ subscriptionId: "sub-1" });

    expect(all.length).toBe(2);
    expect(all[1]?.name).toBe("vnet2");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [SUBNET] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listSubnets({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "vnetname",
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

    await expect(
      client.listSubnets({ subscriptionId: "sub-1", resourceGroupName: "rg1", virtualNetworkName: "vnetname" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAllVirtualNetworks({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAllVirtualNetworks({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllVirtualNetworks({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a path traversal attempt in a path parameter", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getVirtualNetwork({
        subscriptionId: "sub-1",
        resourceGroupName: "../../admin",
        virtualNetworkName: "vnet",
      })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAllVirtualNetworks({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAllVirtualNetworks({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP tool handlers", () => {
  test("virtual_networks_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [VIRTUAL_NETWORK] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "virtual_networks_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks"
    );
  });

  test("subnets_create_or_update handler sends the subnet body", async () => {
    const mock = makeFetch([jsonResponse(SUBNET)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "subnets_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const payload = {
      subscriptionId: "sub-1",
      resourceGroupName: "subnet-test",
      virtualNetworkName: "vnetname",
      subnetName: "subnet1",
      body: { properties: { addressPrefix: "10.0.0.0/16" } },
    };
    const parsed = entry.inputSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("10.0.0.0/16");
  });

  test("virtual_networks_delete handler resolves a 200", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "virtual_networks_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("virtual_networks_get handler returns the virtual network", async () => {
    const mock = makeFetch([jsonResponse(VIRTUAL_NETWORK)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "virtual_networks_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
    });
    expect(result).toEqual(VIRTUAL_NETWORK);
  });

  test("virtual_networks_update_tags handler patches the tags", async () => {
    const mock = makeFetch([jsonResponse({ ...VIRTUAL_NETWORK, tags: { tag2: "value2" } })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "virtual_networks_update_tags");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      body: { tags: { tag2: "value2" } },
    });
    expect(result).toBeDefined();
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("virtual_networks_check_ip_address_availability handler returns availability", async () => {
    const mock = makeFetch([jsonResponse({ available: true, availableIPAddresses: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "virtual_networks_check_ip_address_availability");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      ipAddress: "10.0.1.4",
    });
    expect(result).toEqual({ available: true, availableIPAddresses: [] });
  });

  test("virtual_network_peerings_create_or_update handler PUTs the peering", async () => {
    const mock = makeFetch([jsonResponse(PEERING)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "virtual_network_peerings_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "peerTest",
      virtualNetworkName: "vnet1",
      virtualNetworkPeeringName: "peer",
      body: { properties: { allowForwardedTraffic: true } },
    });
    expect(result).toBeDefined();
    expect(mock.calls[0]?.method).toBe("PUT");
  });
});

describe("Zod schemas", () => {
  test("VirtualNetworksListInput rejects unknown properties", () => {
    expect(
      VirtualNetworksListInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", unexpected: true }).success
    ).toBe(false);
  });

  test("VirtualNetworksListInput rejects an empty resource group", () => {
    expect(VirtualNetworksListInput.safeParse({ subscriptionId: "s", resourceGroupName: "" }).success).toBe(false);
  });

  test("SubnetsCreateOrUpdateInput requires the body", () => {
    expect(
      SubnetsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualNetworkName: "v",
        subnetName: "n",
      }).success
    ).toBe(false);
    expect(
      SubnetsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualNetworkName: "v",
        subnetName: "n",
        body: { properties: { addressPrefix: "10.0.0.0/16" } },
      }).success
    ).toBe(true);
  });
});
