import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkClient,
  createClient,
} from "../src/client.js";
import { MCP_SERVER, MCP_TOOLS, createMcpTools } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | null;
}

const SUBSCRIPTION = "subid";
const RESOURCE_GROUP = "rg1";
const VNET = "test-vnet";

const VNET_SAMPLE = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/${VNET}`,
  location: "westus",
  name: VNET,
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    dhcpOptions: { dnsServers: ["8.8.8.8"] },
    provisioningState: "Succeeded",
    subnets: [],
    virtualNetworkPeerings: [],
  },
  type: "Microsoft.Network/virtualNetworks",
};

const SUBNET_SAMPLE = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/${VNET}/subnets/subnet1`,
  name: "subnet1",
  properties: { addressPrefix: "10.0.0.0/16", provisioningState: "Succeeded" },
};

const PEERING_SAMPLE = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/${VNET}/virtualNetworkPeerings/peer`,
  name: "peer",
  properties: {
    allowForwardedTraffic: true,
    allowVirtualNetworkAccess: true,
    peeringState: "Initiated",
    provisioningState: "Succeeded",
    remoteVirtualNetwork: {
      id: "/subscriptions/subid/resourceGroups/peerTest/providers/Microsoft.Network/virtualNetworks/vnet2",
    },
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 204): Response {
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
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 16 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(16);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks")
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
      )
    ).toBe(true);
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes one tool per endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(16);
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect([...sdkKeys].every((key) => toolKeys.has(key))).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(MCP_SERVER.tools.length).toBe(16);
    expect(MCP_SERVER.listTools().length).toBe(16);
  });
});

describe("VirtualNetworkClient", () => {
  test("lists all virtual networks in a subscription with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [VNET_SAMPLE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllVirtualNetworks(SUBSCRIPTION);

    expect(result.value?.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/virtualNetworks`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
  });

  test("gets a virtual network with the $expand query parameter", async () => {
    const mock = makeFetch([jsonResponse(VNET_SAMPLE)]);
    const client = new VirtualNetworkClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET, {
      expand: "subnets",
    });

    expect(result.name).toBe(VNET);
    expect(result.properties?.addressSpace?.addressPrefixes).toEqual(["10.0.0.0/16"]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("creates or updates a virtual network with a JSON body and bearer token", async () => {
    const mock = makeFetch([jsonResponse(VNET_SAMPLE, 201)]);
    const client = createClient({ fetch: mock.fetch, token: "bearer-token" });
    const result = await client.createOrUpdateVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET, {
      location: "westus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    });

    expect(result.location).toBe("westus");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    const body = JSON.parse(call?.body ?? "{}");
    expect(body.location).toBe("westus");
  });

  test("updates virtual network tags with PATCH", async () => {
    const mock = makeFetch([jsonResponse({ ...VNET_SAMPLE, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateVirtualNetworkTags(SUBSCRIPTION, RESOURCE_GROUP, VNET, {
      tags: { tag1: "value1" },
    });

    expect(result.tags?.tag1).toBe("value1");
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("deletes a virtual network and tolerates an empty 204 body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET);

    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("checks IP address availability with the ipAddress query", async () => {
    const mock = makeFetch([
      jsonResponse({ available: false, availableIPAddresses: ["10.0.1.5", "10.0.1.6"] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkIpAddressAvailability(SUBSCRIPTION, RESOURCE_GROUP, VNET, {
      ipAddress: "10.0.1.4",
    });

    expect(result.available).toBe(false);
    expect(result.availableIPAddresses).toContain("10.0.1.5");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("lists and creates subnets", async () => {
    const mock = makeFetch([jsonResponse({ value: [SUBNET_SAMPLE] }), jsonResponse(SUBNET_SAMPLE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const listed = await client.listSubnets(SUBSCRIPTION, RESOURCE_GROUP, VNET);
    expect(listed.value?.[0]?.name).toBe("subnet1");

    const created = await client.createOrUpdateSubnet(SUBSCRIPTION, RESOURCE_GROUP, VNET, "subnet1", {
      properties: { addressPrefix: "10.0.0.0/16" },
    });
    expect(created.properties?.addressPrefix).toBe("10.0.0.0/16");
    expect(mock.calls[1]?.method).toBe("PUT");
  });

  test("lists virtual network usages", async () => {
    const mock = makeFetch([
      jsonResponse({
        value: [
          {
            currentValue: 2,
            id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnetName/subnets/newSubnet",
            limit: 3,
            name: { localizedValue: "Subnet size and usage", value: "SubnetSpace" },
            unit: "Count",
          },
        ],
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listVirtualNetworkUsage(SUBSCRIPTION, RESOURCE_GROUP, VNET);

    expect(result.value?.[0]?.limit).toBe(3);
    expect(result.value?.[0]?.name?.value).toBe("SubnetSpace");
  });

  test("gets and creates virtual network peerings", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [PEERING_SAMPLE] }),
      jsonResponse(PEERING_SAMPLE),
      jsonResponse(PEERING_SAMPLE, 201),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const listed = await client.listVirtualNetworkPeerings(SUBSCRIPTION, RESOURCE_GROUP, VNET);
    expect(listed.value?.length).toBe(1);

    const got = await client.getVirtualNetworkPeering(SUBSCRIPTION, RESOURCE_GROUP, VNET, "peer");
    expect(got.properties?.peeringState).toBe("Initiated");

    const created = await client.createOrUpdateVirtualNetworkPeering(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      VNET,
      "peer",
      { properties: { allowVirtualNetworkAccess: true } }
    );
    expect(created.name).toBe("peer");
    expect(mock.calls[2]?.method).toBe("PUT");
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(VNET_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET);

    expect(result.name).toBe(VNET);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SUBNET_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getSubnet(SUBSCRIPTION, RESOURCE_GROUP, VNET, "subnet1");

    expect(result.name).toBe("subnet1");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET)).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET)).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(VNET_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getVirtualNetwork(SUBSCRIPTION, "", VNET)).rejects.toThrow(
      "Missing path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a path traversal segment", async () => {
    const mock = makeFetch([jsonResponse(VNET_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF sequence in a header value", async () => {
    const mock = makeFetch([jsonResponse(VNET_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Tenant": "a\r\nInjected: 1" } });

    await expect(client.getVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-HTTP base URL protocol", () => {
    const client = createClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/virtualNetworks")).toThrow("Unsupported protocol");
  });

  test("buildUrl keeps the configured origin and appends api-version", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/virtualNetworks", {
      "api-version": "2018-07-01",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
  });
});

describe("MCP tool handlers", () => {
  test("virtual_networks_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(VNET_SAMPLE)]);
    const tools = createMcpTools(new VirtualNetworkClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "VirtualNetworks_Get");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
      expand: "subnets",
    });
    expect(parsed.success).toBe(true);
    const result = await tool.handler(parsed.success ? parsed.data : {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain(VNET);
    expect(mock.calls.length).toBe(1);
  });

  test("virtual_networks_create_or_update handler forwards the request body", async () => {
    const mock = makeFetch([jsonResponse(VNET_SAMPLE, 201)]);
    const tools = createMcpTools(new VirtualNetworkClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "VirtualNetworks_CreateOrUpdate");
    if (!tool) return;

    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
      body: { location: "westus" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").location).toBe("westus");
  });

  test("subnets_delete handler returns a null payload for an empty 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createMcpTools(new VirtualNetworkClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "Subnets_Delete");
    if (!tool) return;

    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
      subnetName: "subnet1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("the check IP availability tool dispatches and MCP_SERVER reports unknown tools", async () => {
    const mock = makeFetch([jsonResponse({ available: true })]);
    const serverTools = createMcpTools(new VirtualNetworkClient({ fetch: mock.fetch }));
    const target = serverTools.find(
      (entry) => entry.operationId === "VirtualNetworks_CheckIPAddressAvailability"
    );
    if (!target) return;

    const ok = await target.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
      ipAddress: "10.0.1.4",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("available");

    const unknown = await MCP_SERVER.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("tool schemas reject missing or unknown properties", () => {
    const tools = createMcpTools(new VirtualNetworkClient());
    const listAll = tools.find((entry) => entry.operationId === "VirtualNetworks_ListAll");
    if (!listAll) return;
    expect(listAll.inputSchema.safeParse({}).success).toBe(false);
    expect(listAll.inputSchema.safeParse({ subscriptionId: "" }).success).toBe(false);
    expect(listAll.inputSchema.safeParse({ subscriptionId: "s", unexpected: 1 }).success).toBe(false);
    expect(listAll.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(true);
  });

  test("invalid tool input yields an isError result without a network call", async () => {
    const mock = makeFetch([jsonResponse(VNET_SAMPLE)]);
    const tools = createMcpTools(new VirtualNetworkClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.operationId === "VirtualNetworks_Get");
    if (!tool) return;

    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBe(true);
    expect(mock.calls.length).toBe(0);
  });

  test("a failing SDK call is surfaced as an isError result", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const tools = createMcpTools(new VirtualNetworkClient({ fetch: mock.fetch, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.operationId === "VirtualNetworkPeerings_Get");
    if (!tool) return;

    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
      virtualNetworkPeeringName: "peer",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("404");
  });
});
