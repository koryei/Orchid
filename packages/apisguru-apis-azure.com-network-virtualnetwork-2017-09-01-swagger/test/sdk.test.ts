import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

const VNET_RESOURCE: VirtualNetwork = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet",
  location: "westus",
  name: "test-vnet",
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    provisioningState: "Succeeded",
    subnets: [],
    virtualNetworkPeerings: [],
  },
  type: "Microsoft.Network/virtualNetworks",
};

const SUBNET_RESOURCE: Subnet = {
  id: "/subscriptions/subid/resourceGroups/subnet-test/providers/Microsoft.Network/virtualNetworks/vnetname/subnets/subnet1",
  name: "subnet1",
  properties: { addressPrefix: "10.0.0.0/16", provisioningState: "Succeeded" },
};

const VNET_PARAMS = { subscriptionId: "subid", resourceGroupName: "rg1", virtualNetworkName: "test-vnet" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworksListAll hits the subscription path with api-version", async () => {
    const payload = { value: [VNET_RESOURCE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksListAll({ subscriptionId: "subid" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualNetworksGet encodes path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET_RESOURCE));
    const client = createClient({ fetch });
    const result = await client.virtualNetworksGet({
      ...VNET_PARAMS,
      resourceGroupName: "rg 1",
      $expand: "subnets",
    });
    expect(result).toEqual(VNET_RESOURCE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworks/test-vnet"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("virtualNetworksCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET_RESOURCE, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualNetworksCreateOrUpdate(VNET_PARAMS, VNET_RESOURCE);
    expect(result.name).toBe("test-vnet");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(VNET_RESOURCE);
  });

  test("virtualNetworksUpdateTags issues PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...VNET_RESOURCE, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksUpdateTags(VNET_PARAMS, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { tag1: "value1" } });
  });

  test("virtualNetworksDelete tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksDelete(VNET_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtualNetworksCheckIpAddressAvailability sends the ipAddress query", async () => {
    const payload = { available: false, availableIPAddresses: ["10.0.1.5"] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIpAddressAvailability({
      ...VNET_PARAMS,
      ipAddress: "10.0.1.4",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnets operations target the subnet paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/subnets") ? json({ value: [SUBNET_RESOURCE] }) : json(SUBNET_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    await client.subnetsList(VNET_PARAMS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/subnets"
    );
    await client.subnetsGet({ ...VNET_PARAMS, subnetName: "subnet1" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/subnets/subnet1"
    );
  });

  test("virtualNetworksListUsage returns usage entries", async () => {
    const payload = {
      value: [{ currentValue: 2, limit: 3, name: { value: "SubnetSpace" }, unit: "Count" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksListUsage(VNET_PARAMS);
    expect(result.value?.[0]?.unit).toBe("Count");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/usages")).toBe(true);
  });

  test("peerings list/get/create/delete use the peering paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/virtualNetworkPeerings")
        ? json({ value: [] })
        : json({ name: "peer", properties: { peeringState: "Initiated" } })
    );
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkPeeringsList(VNET_PARAMS);
    await client.virtualNetworkPeeringsGet({ ...VNET_PARAMS, virtualNetworkPeeringName: "peer" });
    await client.virtualNetworkPeeringsCreateOrUpdate(
      { ...VNET_PARAMS, virtualNetworkPeeringName: "peer" },
      { properties: { allowForwardedTraffic: true } }
    );
    const last = mockFetch(() => new Response(null, { status: 204 }));
    await new OrchidClient({ fetch: last.fetch }).virtualNetworkPeeringsDelete({
      ...VNET_PARAMS,
      virtualNetworkPeeringName: "peer",
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT"]);
    expect(last.calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/virtualNetworkPeerings/peer"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VNET_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworksGet(VNET_PARAMS)).resolves.toEqual(VNET_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .virtualNetworksListAll({ subscriptionId: "subid" })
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
    await expect(client.subnetsList(VNET_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subnetsList(VNET_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/x/providers/Microsoft.Network/virtualNetworks")
    ).toThrow("Unsupported protocol");
    expect(() => client.subnetsList({ ...VNET_PARAMS, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("keeps protocol-relative paths on the configured origin", () => {
    const client = new OrchidClient();
    const resolved = client.buildUrl("//evil.test/steal");
    expect(resolved.origin).toBe("https://management.azure.com");
    expect(resolved.hostname).toBe("management.azure.com");
  });

  test("rejects CRLF header injection before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET_RESOURCE));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.virtualNetworksGet(VNET_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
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
      client.virtualNetworksListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_list_all handler executes the SDK call", async () => {
    const payload = { value: [VNET_RESOURCE] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list_all");
    if (!tool) {
      throw new Error("virtual_networks_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("virtual_networks_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_networks_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_networks_get", VNET_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("body tools serialize input and hit PUT endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBNET_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subnets_create_or_update", {
      ...VNET_PARAMS,
      subnetName: "subnet1",
      body: { properties: { addressPrefix: "10.0.0.0/24" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SUBNET_RESOURCE));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      properties: { addressPrefix: "10.0.0.0/24" },
    });
  });

  test("delete tool serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_network_peerings_delete", {
      ...VNET_PARAMS,
      virtualNetworkPeeringName: "peer",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });

  test("virtual_networks_update_tags sends the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...VNET_RESOURCE, tags: { tag2: "value2" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_networks_update_tags", {
      ...VNET_PARAMS,
      tags: { tag2: "value2" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { tag2: "value2" } });
  });
});
