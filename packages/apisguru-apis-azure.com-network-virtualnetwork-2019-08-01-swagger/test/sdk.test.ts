import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Subnet,
  type VirtualNetwork,
  type VirtualNetworkPeering,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const VNET: VirtualNetwork = {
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

const SUBNET: Subnet = {
  id: "/subscriptions/subid/resourceGroups/subnet-test/providers/Microsoft.Network/virtualNetworks/vnetname/subnets/subnet1",
  name: "subnet1",
  properties: { addressPrefix: "10.0.0.0/16", provisioningState: "Succeeded" },
};

const PEERING: VirtualNetworkPeering = {
  id: "/subscriptions/subid/resourceGroups/peerTest/providers/Microsoft.Network/virtualNetworks/vnet1/virtualNetworkPeerings/peer",
  name: "peer",
  properties: {
    allowForwardedTraffic: true,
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

const VNET_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(20);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks");
    expect(keys).toContain(`GET ${VNET_BASE}`);
    expect(keys).toContain(`DELETE ${VNET_BASE}/{virtualNetworkName}`);
    expect(keys).toContain(`GET ${VNET_BASE}/{virtualNetworkName}`);
    expect(keys).toContain(`PATCH ${VNET_BASE}/{virtualNetworkName}`);
    expect(keys).toContain(`PUT ${VNET_BASE}/{virtualNetworkName}`);
    expect(keys).toContain(`GET ${VNET_BASE}/{virtualNetworkName}/CheckIPAddressAvailability`);
    expect(keys).toContain(`GET ${VNET_BASE}/{virtualNetworkName}/subnets`);
    expect(keys).toContain(`DELETE ${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}`);
    expect(keys).toContain(`GET ${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}`);
    expect(keys).toContain(`PUT ${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}`);
    expect(keys).toContain(
      `POST ${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies`
    );
    expect(keys).toContain(
      `GET ${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}/ResourceNavigationLinks`
    );
    expect(keys).toContain(
      `GET ${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}/ServiceAssociationLinks`
    );
    expect(keys).toContain(
      `POST ${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}/UnprepareNetworkPolicies`
    );
    expect(keys).toContain(`GET ${VNET_BASE}/{virtualNetworkName}/usages`);
    expect(keys).toContain(`GET ${VNET_BASE}/{virtualNetworkName}/virtualNetworkPeerings`);
    expect(keys).toContain(
      `DELETE ${VNET_BASE}/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`
    );
    expect(keys).toContain(
      `GET ${VNET_BASE}/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`
    );
    expect(keys).toContain(
      `PUT ${VNET_BASE}/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworksListAll hits the subscription path with api-version", async () => {
    const payload = { value: [VNET] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksListAll({ subscriptionId: "subid" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualNetworksGet interpolates and encodes path parameters with $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET));
    const client = createClient({ fetch });
    const result = await client.virtualNetworksGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      expand: "subnets",
    });
    expect(result).toEqual(VNET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("virtualNetworksCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualNetworksCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", virtualNetworkName: "test-vnet" },
      VNET
    );
    expect(result).toEqual(VNET);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("virtualNetworksUpdateTags issues PATCH with the tags payload", async () => {
    const tagged: VirtualNetwork = { ...VNET, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksUpdateTags(
      { subscriptionId: "subid", resourceGroupName: "rg1", virtualNetworkName: "test-vnet" },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("virtualNetworksDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtualNetworksCheckIPAddressAvailability sends ipAddress query", async () => {
    const payload = { available: false, availableIPAddresses: ["10.0.1.5"] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIPAddressAvailability({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      ipAddress: "10.0.1.4",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/CheckIPAddressAvailability"
    );
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnetsGet and subnetsCreateOrUpdate use the subnet path", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBNET));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "subid",
      resourceGroupName: "subnet-test",
      virtualNetworkName: "vnetname",
      subnetName: "subnet1",
    };
    await client.subnetsGet(params);
    await client.subnetsCreateOrUpdate(params, SUBNET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/subnet-test/providers/Microsoft.Network/virtualNetworks/vnetname/subnets/subnet1"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
  });

  test("subnetsPrepareNetworkPolicies posts the intent policy body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.subnetsPrepareNetworkPolicies(
      {
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        virtualNetworkName: "test-vnet",
        subnetName: "subnet1",
      },
      { serviceName: "Microsoft.Sql", networkIntentPolicyConfigurations: [] }
    );
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/PrepareNetworkPolicies")).toBe(true);
  });

  test("virtualNetworkPeeringsCreateOrUpdate issues PUT on the peering path", async () => {
    const { fetch, calls } = mockFetch(() => json(PEERING));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkPeeringsCreateOrUpdate(
      {
        subscriptionId: "subid",
        resourceGroupName: "peerTest",
        virtualNetworkName: "vnet1",
        virtualNetworkPeeringName: "peer",
      },
      PEERING
    );
    expect(result).toEqual(PEERING);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/virtualNetworkPeerings/peer")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VNET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.virtualNetworksGet({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        virtualNetworkName: "test-vnet",
      })
    ).resolves.toEqual(VNET);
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
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.virtualNetworksListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworksListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() => client.virtualNetworksListAll({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const crlf = new OrchidClient({
      headers: { "X-Test": "a\r\nb" },
      fetch: async () => new Response("{}", { status: 200 }),
    });
    await expect(crlf.virtualNetworksListAll({ subscriptionId: "subid" })).rejects.toThrow(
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
      client.virtualNetworksListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(`GET ${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_list_all handler executes the SDK call", async () => {
    const payload = { value: [VNET] };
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

  test("subnets_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subnets_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("subnets_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualNetworkName: "vnet",
      subnetName: "subnet1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("virtual_network_peerings_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_peerings_delete");
    if (!tool) {
      throw new Error("virtual_network_peerings_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "peerTest",
      virtualNetworkName: "vnet1",
      virtualNetworkPeeringName: "peer",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtual_networks_create_or_update forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("virtual_networks_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      body: { location: "westus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(VNET));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
