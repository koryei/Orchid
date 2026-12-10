import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IPAddressAvailabilityResult,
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

function noContent(): Response {
  return new Response(null, { status: 204 });
}

const VNET: VirtualNetwork = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet",
  location: "westus",
  name: "test-vnet",
  properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] }, provisioningState: "Succeeded" },
  type: "Microsoft.Network/virtualNetworks",
};

const SUBNET: Subnet = {
  id: `${VNET.id ?? ""}/subnets/subnet1`,
  name: "subnet1",
  properties: { addressPrefix: "10.0.1.0/24", provisioningState: "Succeeded" },
};

const PEERING: VirtualNetworkPeering = {
  id: `${VNET.id ?? ""}/virtualNetworkPeerings/peer`,
  name: "peer",
  properties: { allowForwardedTraffic: true, peeringState: "Initiated", provisioningState: "Succeeded" },
};

const IP_RESULT: IPAddressAvailabilityResult = {
  available: false,
  availableIPAddresses: ["10.0.1.5", "10.0.1.6"],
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
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworksListAll hits the subscription path with api-version", async () => {
    const payload = { value: [VNET] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksListAll({ subscriptionId: "sub" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualNetworksGet encodes path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET));
    const client = createClient({ fetch });
    const result = await client.virtualNetworksGet({
      subscriptionId: "sub",
      resourceGroupName: "rg 1",
      virtualNetworkName: "test-vnet",
      $expand: "subnets",
    });
    expect(result).toEqual(VNET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworks/test-vnet"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
  });

  test("virtualNetworksCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualNetworksCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkName: "test-vnet" },
      { location: "westus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } }
    );
    expect(result).toEqual(VNET);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("virtualNetworksUpdateTags issues PATCH and returns the updated resource", async () => {
    const tagged: VirtualNetwork = { ...VNET, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksUpdateTags(
      { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkName: "test-vnet" },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("virtualNetworksDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtualNetworksCheckIPAddressAvailability sends the ipAddress query param", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIPAddressAvailability({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      ipAddress: "10.0.1.4",
    });
    expect(result).toEqual(IP_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnet operations hit the subnet paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return noContent();
      }
      return url.pathname.endsWith("/subnets") ? json({ value: [SUBNET] }) : json(SUBNET);
    });
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkName: "test-vnet" };
    const list = await client.subnetsList(base);
    expect(list.value).toEqual([SUBNET]);
    const get = await client.subnetsGet({ ...base, subnetName: "subnet1" });
    expect(get).toEqual(SUBNET);
    const put = await client.subnetsCreateOrUpdate({ ...base, subnetName: "subnet1" }, { name: "subnet1" });
    expect(put).toEqual(SUBNET);
    const removed: void = await client.subnetsDelete({ ...base, subnetName: "subnet1" });
    expect(removed).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/subnets/subnet1"
    );
  });

  test("peering operations and usages hit the right paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return noContent();
      }
      if (url.pathname.endsWith("/usages")) {
        return json({ value: [{ currentValue: 2, limit: 3, unit: "Count" }] });
      }
      if (url.pathname.endsWith("/virtualNetworkPeerings")) {
        return json({ value: [PEERING] });
      }
      return json(PEERING);
    });
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkName: "test-vnet" };
    const usages = await client.virtualNetworksListUsage(base);
    expect(usages.value?.[0]?.limit).toBe(3);
    const list = await client.virtualNetworkPeeringsList(base);
    expect(list.value).toEqual([PEERING]);
    const get = await client.virtualNetworkPeeringsGet({ ...base, virtualNetworkPeeringName: "peer" });
    expect(get).toEqual(PEERING);
    const put = await client.virtualNetworkPeeringsCreateOrUpdate(
      { ...base, virtualNetworkPeeringName: "peer" },
      { name: "peer" }
    );
    expect(put).toEqual(PEERING);
    const removed: void = await client.virtualNetworkPeeringsDelete({
      ...base,
      virtualNetworkPeeringName: "peer",
    });
    expect(removed).toBeUndefined();
    expect(calls).toHaveLength(5);
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/virtualNetworkPeerings/peer")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VNET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.virtualNetworksGet({ subscriptionId: "s", resourceGroupName: "rg", virtualNetworkName: "v" })
    ).resolves.toEqual(VNET);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworksListAll({ subscriptionId: "s" }).catch((err: unknown) => err);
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
    await expect(client.virtualNetworksListAll({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworksListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, bad protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() => client.virtualNetworksListAll({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const injected = new OrchidClient({
      accessToken: "tok\r\nX-Evil: 1",
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(injected.virtualNetworksListAll({ subscriptionId: "s" })).rejects.toThrow("CRLF");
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
      client.virtualNetworksListAll({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_list handler executes the SDK call", async () => {
    const payload = { value: [VNET] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list");
    if (!tool) {
      throw new Error("virtual_networks_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg1" });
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
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkName: "v",
      subnetName: "sn",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("virtual_networks_check_ip_address_availability returns serialized data", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(IP_RESULT)).fetch }));
    const ok = await server.callTool("virtual_networks_check_ip_address_availability", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualNetworkName: "vnet",
      ipAddress: "10.0.1.4",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(IP_RESULT));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });

  test("virtual_network_peerings_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_peerings_delete");
    if (!tool) {
      throw new Error("virtual_network_peerings_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualNetworkName: "vnet",
      virtualNetworkPeeringName: "peer",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
