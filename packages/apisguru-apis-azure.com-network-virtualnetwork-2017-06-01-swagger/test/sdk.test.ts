import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkClient,
  createClient,
  type FetchLike,
  type Subnet,
  type VirtualNetwork,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const VNET = "test-vnet";
const SUBNET = "subnet1";
const PEERING = "peer";

const vnetBase = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks`;

const EXPECTED_ENDPOINTS = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
];

function sorted(entries: readonly string[]): string[] {
  return [...entries].sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sorted(actual)).toEqual(sorted(EXPECTED_ENDPOINTS));
    expect(new Set(actual).size).toBe(actual.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VirtualNetworkClient", () => {
  test("listAllVirtualNetworks targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: VNET, location: "westus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VirtualNetworkClient({ fetch, token: "secret-token" });
    const result = await client.listAllVirtualNetworks(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/virtualNetworks`);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getVirtualNetwork forwards $expand and keeps path segments encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VNET }));
    const client = createClient({ fetch });
    await client.getVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET, "subnets");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${vnetBase}/${VNET}`);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
  });

  test("createOrUpdateVirtualNetwork sends the body and deleteVirtualNetwork reports status", async () => {
    const body: VirtualNetwork = {
      location: "eastus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(body, 201) : new Response(null, { status: 202 })
    );
    const client = new VirtualNetworkClient({ fetch });
    const created = await client.createOrUpdateVirtualNetwork(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      VNET,
      body
    );
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const deleted = await client.deleteVirtualNetwork(SUBSCRIPTION, RESOURCE_GROUP, VNET);
    expect(deleted.status).toBe(202);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("checkIPAddressAvailability and listSubnets hit their documented paths", async () => {
    const availability = { available: false, availableIPAddresses: ["10.0.1.5"] };
    const subnets = { value: [{ name: SUBNET, properties: { addressPrefix: "10.0.0.0/24" } }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(availability) : json(subnets)
    );
    const client = createClient({ fetch });
    await expect(
      client.checkIPAddressAvailability(SUBSCRIPTION, RESOURCE_GROUP, VNET, "10.0.1.4")
    ).resolves.toEqual(availability);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${vnetBase}/${VNET}/CheckIPAddressAvailability`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("ipAddress")).toBe("10.0.1.4");

    await expect(client.listSubnets(SUBSCRIPTION, RESOURCE_GROUP, VNET)).resolves.toEqual(subnets);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${vnetBase}/${VNET}/subnets`);
  });

  test("createOrUpdateSubnet and listVirtualNetworkUsage round-trip payloads", async () => {
    const subnet: Subnet = { name: SUBNET, properties: { addressPrefix: "10.0.0.0/24" } };
    const usages = { value: [{ currentValue: 2, limit: 3, unit: "Count" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(subnet) : json(usages)
    );
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdateSubnet(SUBSCRIPTION, RESOURCE_GROUP, VNET, SUBNET, subnet)
    ).resolves.toEqual(subnet);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${vnetBase}/${VNET}/subnets/${SUBNET}`);

    await expect(client.listVirtualNetworkUsage(SUBSCRIPTION, RESOURCE_GROUP, VNET)).resolves.toEqual(
      usages
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${vnetBase}/${VNET}/usages`);
  });

  test("peering operations map to GET, PUT and DELETE", async () => {
    const peering = { name: PEERING, properties: { peeringState: "Initiated" as const } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(peering)
    );
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdateVirtualNetworkPeering(SUBSCRIPTION, RESOURCE_GROUP, VNET, PEERING, peering)
    ).resolves.toEqual(peering);
    await expect(
      client.getVirtualNetworkPeering(SUBSCRIPTION, RESOURCE_GROUP, VNET, PEERING)
    ).resolves.toEqual(peering);
    await expect(
      client.deleteVirtualNetworkPeering(SUBSCRIPTION, RESOURCE_GROUP, VNET, PEERING)
    ).resolves.toEqual({ status: 204 });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${vnetBase}/${VNET}/virtualNetworkPeerings/${PEERING}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new VirtualNetworkClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllVirtualNetworks(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new VirtualNetworkClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAllVirtualNetworks(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, cross-origin base URLs and CRLF header values", async () => {
    const traversal = new VirtualNetworkClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSubnet(SUBSCRIPTION, RESOURCE_GROUP, VNET, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getVirtualNetwork(SUBSCRIPTION, "..", VNET)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new VirtualNetworkClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAllVirtualNetworks(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new VirtualNetworkClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const headerInjection = new VirtualNetworkClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(headerInjection.listAllVirtualNetworks(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(sorted(toolKeys)).toEqual(sorted(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    expect(MCP_TOOLS.every((tool) => tool.inputSchema.safeParse({ unexpected: true }).success === false)).toBe(
      true
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("virtual_networks_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: VNET }] }));
    const tools = createMcpTools(new VirtualNetworkClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list_all");
    if (!tool) {
      throw new Error("virtual_networks_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${VNET}"}]}`);
  });

  test("subnets_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SUBNET }));
    const server = createMcpServer(new VirtualNetworkClient({ fetch }));
    const result = await server.callTool("subnets_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
      subnetName: SUBNET,
      body: { properties: { addressPrefix: "10.0.0.0/24" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { addressPrefix: "10.0.0.0/24" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("virtual_networks_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new VirtualNetworkClient({ fetch }));
    const invalid = await server.callTool("virtual_networks_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_networks_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("virtual_network_peerings_delete returns the long-running status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new VirtualNetworkClient({ fetch }));
    const result = await server.callTool("virtual_network_peerings_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET,
      virtualNetworkPeeringName: PEERING,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":202}");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
