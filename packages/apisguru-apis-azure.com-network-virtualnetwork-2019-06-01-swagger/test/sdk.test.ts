import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", virtualNetworkName: "test-vnet" };
const subnetScope = { ...scope, subnetName: "subnet1" };
const peeringScope = { ...scope, virtualNetworkPeeringName: "peer" };
const vnetPath = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet";
const vnetTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";

describe("SDK endpoint manifest", () => {
  test("covers all 20 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(`GET ${vnetTemplate}`);
    expect(keys).toContain(`PUT ${vnetTemplate}`);
    expect(keys).toContain(`PATCH ${vnetTemplate}`);
    expect(keys).toContain(`DELETE ${vnetTemplate}`);
    expect(keys).toContain(`POST ${vnetTemplate}/subnets/{subnetName}/PrepareNetworkPolicies`);
    expect(keys).toContain(`GET ${vnetTemplate}/virtualNetworkPeerings/{virtualNetworkPeeringName}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient virtual networks", () => {
  test("virtualNetworksListAll hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vnet1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksListAll({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("vnet1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualNetworksList scopes to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.virtualNetworksList({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks"
    );
  });

  test("virtualNetworksGet forwards $expand and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "test-vnet", id: "id" }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const vnet = await client.virtualNetworksGet(scope, { expand: "subnets" });
    expect(vnet.name).toBe("test-vnet");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(vnetPath);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("virtualNetworksCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "test-vnet" }, 201));
    const client = new OrchidClient({ fetch });
    const body = { location: "eastus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } };
    await client.virtualNetworksCreateOrUpdate(scope, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("virtualNetworksUpdateTags sends a PATCH with tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "test-vnet", tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.virtualNetworksUpdateTags(scope, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("virtualNetworksDelete resolves for 202 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworksDelete(scope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(vnetPath);
  });

  test("virtualNetworksCheckIpAddressAvailability requires ipAddress", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: false, availableIPAddresses: ["10.0.1.5"] }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIpAddressAvailability(scope, { ipAddress: "10.0.1.4" });
    expect(result.available).toBe(false);
    expect(result.availableIPAddresses).toEqual(["10.0.1.5"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("virtualNetworksListUsage returns usage stats", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ currentValue: 2, limit: 3, unit: "Count" }] }));
    const client = new OrchidClient({ fetch });
    const usage = await client.virtualNetworksListUsage(scope);
    expect(usage.value?.[0]?.limit).toBe(3);
  });
});

describe("OrchidClient subnets", () => {
  test("subnetsList targets the subnets collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "subnet1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.subnetsList(scope);
    expect(result.value?.[0]?.name).toBe("subnet1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${vnetPath}/subnets`);
  });

  test("subnetsGet scopes to a subnet name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet1", properties: { addressPrefix: "10.0.0.0/16" } }));
    const client = new OrchidClient({ fetch });
    const subnet = await client.subnetsGet(subnetScope);
    expect(subnet.properties?.addressPrefix).toBe("10.0.0.0/16");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${vnetPath}/subnets/subnet1`);
  });

  test("subnetsCreateOrUpdate sends the subnet body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.subnetsCreateOrUpdate(subnetScope, { properties: { addressPrefix: "10.0.0.0/16" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { addressPrefix: "10.0.0.0/16" } });
  });

  test("subnetsDelete and subnet policy posts hit their operations", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.subnetsDelete(subnetScope);
    await client.subnetsPrepareNetworkPolicies(subnetScope, { serviceName: "svc" });
    await client.subnetsUnprepareNetworkPolicies(subnetScope, { serviceName: "svc" });
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `DELETE ${vnetPath}/subnets/subnet1`,
      `POST ${vnetPath}/subnets/subnet1/PrepareNetworkPolicies`,
      `POST ${vnetPath}/subnets/subnet1/UnprepareNetworkPolicies`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ serviceName: "svc" });
  });

  test("resourceNavigationLinksList and serviceAssociationLinksList decode payloads", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("ResourceNavigationLinks")
        ? json({ value: [{ name: "redisCache_redis-tester" }] })
        : json({ value: [{ name: "acisal", properties: { allowDelete: true } }] })
    );
    const client = new OrchidClient({ fetch });
    const navLinks = await client.resourceNavigationLinksList(subnetScope);
    const assocLinks = await client.serviceAssociationLinksList(subnetScope);
    expect(navLinks.value?.[0]?.name).toBe("redisCache_redis-tester");
    expect(assocLinks.value?.[0]?.properties?.allowDelete).toBe(true);
  });
});

describe("OrchidClient peerings", () => {
  test("virtualNetworkPeeringsList returns peerings", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "peer", properties: { peeringState: "Initiated" } }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkPeeringsList(scope);
    expect(result.value?.[0]?.properties?.peeringState).toBe("Initiated");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${vnetPath}/virtualNetworkPeerings`);
  });

  test("virtualNetworkPeeringsGet, create and delete hit the peering path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peer" }));
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkPeeringsGet(peeringScope);
    await client.virtualNetworkPeeringsCreateOrUpdate(peeringScope, {
      properties: { allowForwardedTraffic: true },
    });
    await client.virtualNetworkPeeringsDelete(peeringScope);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(`${vnetPath}/virtualNetworkPeerings/peer`);
    }
  });
});

describe("OrchidClient resilience and hardening", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworksList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworksList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.virtualNetworksGet(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworksList(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualNetworksList(scope, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/subid")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, headers: { "X-Test": "ok\r\nInjected: 1" } });
    await expect(client.virtualNetworksList(scope)).rejects.toThrow("CRLF");
  });

  test("expandPath encodes traversal sequences and rejects missing params", () => {
    expect(expandPath("/a/{id}/b/{name}", { id: "x", name: "../../etc" })).toBe("/a/x/b/..%2F..%2Fetc");
    expect(() => expandPath("/a/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("virtual_networks_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vnet1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list");
    if (!tool) {
      throw new Error("virtual_networks_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"vnet1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("create subnet handler validates input and serialises the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subnets_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      subnetName: "subnet1",
      body: { properties: { addressPrefix: 42 } },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("subnets_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      subnetName: "subnet1",
      body: { properties: { addressPrefix: "10.0.0.0/16" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { addressPrefix: "10.0.0.0/16" } });
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("virtual_networks_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tool reports OK for empty bodies and unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("virtual_network_peerings_delete", { ...peeringScope });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("OK");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
