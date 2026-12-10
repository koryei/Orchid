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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const VNET: VirtualNetwork = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1",
  location: "westus",
  name: "vnet1",
  type: "Microsoft.Network/virtualNetworks",
  properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] }, provisioningState: "Succeeded" },
};

const SUBNET: Subnet = {
  id: `${VNET.id}/subnets/subnet1`,
  name: "subnet1",
  properties: { addressPrefix: "10.0.1.0/24", provisioningState: "Succeeded" },
};

const PEERING: VirtualNetworkPeering = {
  id: `${VNET.id}/virtualNetworkPeerings/peer`,
  name: "peer",
  properties: {
    allowForwardedTraffic: true,
    peeringState: "Initiated",
    remoteVirtualNetwork: { id: "/subscriptions/sub/resourceGroups/peerTest/providers/Microsoft.Network/virtualNetworks/vnet2" },
  },
};

const SCOPED = { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkName: "vnet1" };

describe("SDK endpoint manifest", () => {
  test("covers all 19 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworksListAll hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [VNET] }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksListAll({ subscriptionId: "sub" });
    expect(result.value?.[0]?.name).toBe("vnet1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualNetworksGet interpolates and encodes path params, forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET));
    const client = createClient({ fetch });
    const result = await client.virtualNetworksGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      virtualNetworkName: "vnet/1",
      expand: "subnets",
    });
    expect(result.name).toBe("vnet1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworks/vnet%2F1"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("virtualNetworksCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualNetworksCreateOrUpdate(SCOPED, VNET);
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(VNET);
  });

  test("virtualNetworksUpdateTags issues PATCH with the tags payload", async () => {
    const tagged: VirtualNetwork = { ...VNET, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksUpdateTags(SCOPED, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("virtualNetworksDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksDelete(SCOPED);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtualNetworksCheckIpAddressAvailability sends ipAddress", async () => {
    const payload = { available: false, availableIPAddresses: ["10.0.1.5"] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIpAddressAvailability({ ...SCOPED, ipAddress: "10.0.1.4" });
    expect(result.available).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnetsList and virtualNetworksListUsage hit their collection paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/usages")
        ? json({ value: [{ currentValue: 2, limit: 3, unit: "Count" }] })
        : json({ value: [SUBNET] })
    );
    const client = new OrchidClient({ fetch });
    const subnets = await client.subnetsList(SCOPED);
    const usages = await client.virtualNetworksListUsage(SCOPED);
    expect(subnets.value?.[0]?.name).toBe("subnet1");
    expect(usages.value?.[0]?.limit).toBe(3);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/subnets")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/usages")).toBe(true);
  });

  test("subnet operations: get, create, delete and prepare network policies", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.endsWith("/PrepareNetworkPolicies")) {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json(SUBNET, init?.method === "PUT" ? 201 : 200);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...SCOPED, subnetName: "subnet1" };
    const fetched = await client.subnetsGet(params);
    expect(fetched.properties?.addressPrefix).toBe("10.0.1.0/24");
    await client.subnetsCreateOrUpdate(params, SUBNET);
    await client.subnetsPrepareNetworkPolicies(params, { serviceName: "Microsoft.Sql" });
    const deleted = await client.subnetsDelete(params);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "POST", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1/subnets/subnet1/PrepareNetworkPolicies"
    );
  });

  test("resource and service association links are listed", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/ResourceNavigationLinks")
        ? json({ value: [{ name: "redisCache_redis-tester" }] })
        : json({ value: [{ name: "acisal", properties: { allowDelete: true } }] })
    );
    const client = new OrchidClient({ fetch });
    const params = { ...SCOPED, subnetName: "subnet" };
    const resourceLinks = await client.resourceNavigationLinksList(params);
    const serviceLinks = await client.serviceAssociationLinksList(params);
    expect(resourceLinks.value?.[0]?.name).toBe("redisCache_redis-tester");
    expect(serviceLinks.value?.[0]?.properties?.allowDelete).toBe(true);
  });

  test("peering operations: list, get, create and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(PEERING, 201);
      }
      return json(init?.method === "GET" && calls.length === 1 ? { value: [PEERING] } : PEERING);
    });
    const client = new OrchidClient({ fetch });
    const peeringParams = { ...SCOPED, virtualNetworkPeeringName: "peer" };
    const listed = await client.virtualNetworkPeeringsList(SCOPED);
    expect(listed.value).toHaveLength(1);
    const got = await client.virtualNetworkPeeringsGet(peeringParams);
    expect(got.name).toBe("peer");
    const created = await client.virtualNetworkPeeringsCreateOrUpdate(peeringParams, PEERING);
    expect(created.properties?.peeringState).toBe("Initiated");
    const removed = await client.virtualNetworkPeeringsDelete(peeringParams);
    expect(removed).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VNET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworksGet(SCOPED)).resolves.toEqual(VNET);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworksListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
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
    await expect(client.virtualNetworksGet(SCOPED)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworksListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/virtualNetworks")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.virtualNetworksGet({ ...SCOPED, virtualNetworkName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", () => {
    const client = new OrchidClient({ accessToken: "bad\r\nX-Injected: 1" });
    expect(() => client.virtualNetworksGet(SCOPED)).toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualNetworksListAll({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(19);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_list_all handler executes the SDK call", async () => {
    const payload = { value: [VNET] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((tool) => tool.name === "virtual_networks_list_all");
    if (!entry) {
      throw new Error("virtual_networks_list_all tool missing");
    }
    const result = await entry.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("GET");
  });

  test("subnets_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subnets_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("subnets_get", { ...SCOPED, subnetName: "subnet1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("body tools forward payloads and unknown tools error", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json(PEERING, 201) : json(VNET)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("virtual_network_peerings_create_or_update", {
      ...SCOPED,
      virtualNetworkPeeringName: "peer",
      body: PEERING,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("peer");
    const patched = await server.callTool("virtual_networks_update_tags", {
      ...SCOPED,
      tags: { tag1: "value1" },
    });
    expect(patched.isError).toBeUndefined();
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });

  test("delete handler serializes an empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((tool) => tool.name === "virtual_network_peerings_delete");
    if (!entry) {
      throw new Error("virtual_network_peerings_delete tool missing");
    }
    const result = await entry.handler({ ...SCOPED, virtualNetworkPeeringName: "peer" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
