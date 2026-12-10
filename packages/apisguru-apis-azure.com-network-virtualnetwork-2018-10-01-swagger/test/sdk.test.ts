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
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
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

const VNET: VirtualNetwork = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet",
  location: "westus",
  name: "test-vnet",
  tags: { tag1: "value1" },
  type: "Microsoft.Network/virtualNetworks",
  properties: {
    addressSpace: { addressPrefixes: ["10.0.0.0/16"] },
    provisioningState: "Succeeded",
    subnets: [],
  },
};

const SUBNET: Subnet = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/subnets/subnet1",
  name: "subnet1",
  properties: { addressPrefix: "10.0.1.0/24", provisioningState: "Succeeded" },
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

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  virtualNetworkName: "test-vnet",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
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
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualNetworksList encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.virtualNetworksList({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworks"
    );
  });

  test("virtualNetworksGet forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualNetworksGet({ ...BASE, expand: "subnets" });
    expect(result).toEqual(VNET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("virtualNetworksCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCreateOrUpdate({ ...BASE, body: VNET });
    expect(result).toEqual(VNET);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toEqual(VNET);
  });

  test("virtualNetworksUpdateTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET));
    const client = new OrchidClient({ fetch });
    await client.virtualNetworksUpdateTags({ ...BASE, body: { tags: { tag1: "value1" } } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toEqual({ tags: { tag1: "value1" } });
  });

  test("virtualNetworksDelete tolerates a 202 long-running response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworksDelete(BASE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtualNetworksCheckIPAddressAvailability sends the ipAddress query", async () => {
    const payload = { available: false, availableIPAddresses: ["10.0.1.5"] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIPAddressAvailability({
      ...BASE,
      ipAddress: "10.0.1.4",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("virtualNetworksListUsage returns usage stats", async () => {
    const payload = {
      value: [{ currentValue: 2, limit: 3, name: { value: "SubnetSpace" }, unit: "Count" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksListUsage(BASE);
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/usages")).toBe(true);
  });

  test("subnetsList returns the subnet collection", async () => {
    const payload = { value: [SUBNET] };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.subnetsList(BASE)).resolves.toEqual(payload);
  });

  test("subnetsGet expands referenced resources", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBNET));
    const client = new OrchidClient({ fetch });
    const result = await client.subnetsGet({
      ...BASE,
      subnetName: "subnet1",
      expand: "ipConfigurations",
    });
    expect(result).toEqual(SUBNET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/subnets/subnet1")).toBe(true);
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("subnetsCreateOrUpdate and subnetsDelete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SUBNET, 200) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.subnetsCreateOrUpdate({ ...BASE, subnetName: "subnet1", body: SUBNET })
    ).resolves.toEqual(SUBNET);
    await expect(client.subnetsDelete({ ...BASE, subnetName: "subnet1" })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("virtualNetworkPeeringsList and Get hit the peering paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [PEERING] }) : json(PEERING)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.virtualNetworkPeeringsList(BASE);
    expect(list.value).toHaveLength(1);
    const get = await client.virtualNetworkPeeringsGet({
      ...BASE,
      virtualNetworkPeeringName: "peer",
    });
    expect(get).toEqual(PEERING);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/virtualNetworkPeerings/peer")).toBe(true);
  });

  test("virtualNetworkPeeringsCreateOrUpdate and Delete complete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PEERING, 201) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.virtualNetworkPeeringsCreateOrUpdate({
        ...BASE,
        virtualNetworkPeeringName: "peer",
        body: PEERING,
      })
    ).resolves.toEqual(PEERING);
    await expect(
      client.virtualNetworkPeeringsDelete({ ...BASE, virtualNetworkPeeringName: "peer" })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VNET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworksGet(BASE)).resolves.toEqual(VNET);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworksGet(BASE).catch((err: unknown) => err);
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
    await expect(client.virtualNetworksGet(BASE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworksGet(BASE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/x/providers/Microsoft.Network/virtualNetworks")
    ).toThrow("Unsupported protocol");
    expect(() => client.virtualNetworksGet({ ...BASE, virtualNetworkName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(VNET));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.virtualNetworksGet(BASE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("nextPage follows an ARM nextLink and blocks foreign origins", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [VNET] }));
    const client = new OrchidClient({ fetch });
    const nextLink =
      "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/virtualNetworks?page=2";
    await expect(client.nextPage<VirtualNetwork>(nextLink)).resolves.toEqual({ value: [VNET] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("2");
    await expect(client.nextPage<VirtualNetwork>("https://evil.test/steal")).rejects.toThrow(
      "URL origin mismatch"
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
    await expect(client.virtualNetworksGet(BASE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler resolves without throwing", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const sampleInput = (path: string, method: string): Record<string, unknown> => {
      const input: Record<string, unknown> = {};
      for (const match of path.matchAll(/\{(\w+)\}/g)) {
        const name = match[1];
        if (name) {
          input[name] = "sample";
        }
      }
      if (path.endsWith("/CheckIPAddressAvailability")) {
        input.ipAddress = "10.0.1.4";
      }
      if (method === "PUT" || method === "PATCH" || method === "POST") {
        input.body = {};
      }
      return input;
    };
    for (const tool of tools) {
      const result = await tool.handler(sampleInput(tool.path, tool.method));
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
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
    const invalid = await server.callTool("subnets_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("subnets_get", { ...BASE, subnetName: "subnet1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("virtual_network_peerings_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PEERING)).fetch }));
    const ok = await server.callTool("virtual_network_peerings_get", {
      ...BASE,
      virtualNetworkPeeringName: "peer",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PEERING));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });

  test("subnets_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subnets_delete");
    if (!tool) {
      throw new Error("subnets_delete tool missing");
    }
    const result = await tool.handler({ ...BASE, subnetName: "subnet1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
