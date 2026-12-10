import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkClient,
  createClient,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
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

const empty = (): Response => new Response(null, { status: 204 });

const vnetPath = { subscriptionId: "subid", resourceGroupName: "rg1", virtualNetworkName: "vnet1" };
const subnetPath = { ...vnetPath, subnetName: "subnet1" };
const peeringPath = { ...vnetPath, virtualNetworkPeeringName: "peer1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("VirtualNetworkClient", () => {
  test("listAllVirtualNetworks hits the subscription path with api-version", async () => {
    const payload = { value: [{ id: "/subscriptions/subid/vnet1", name: "vnet1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VirtualNetworkClient({ fetch });
    const result = await client.listAllVirtualNetworks("subid");
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVirtualNetwork forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vnet1" }));
    const client = createClient({ fetch, token: "secret-token" });
    await client.getVirtualNetwork(vnetPath, "subnets");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateVirtualNetwork PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vnet1" }, 201));
    const client = new VirtualNetworkClient({ fetch });
    await client.createOrUpdateVirtualNetwork(vnetPath, {
      location: "eastus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    });
  });

  test("updateVirtualNetworkTags PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vnet1", tags: { a: "b" } }));
    const client = new VirtualNetworkClient({ fetch });
    const result = await client.updateVirtualNetworkTags(vnetPath, { tags: { a: "b" } });
    expect(result.tags).toEqual({ a: "b" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteVirtualNetwork tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new VirtualNetworkClient({ fetch });
    await expect(client.deleteVirtualNetwork(vnetPath)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("checkIPAddressAvailability sends the ipAddress query parameter", async () => {
    const payload = { available: false, availableIPAddresses: ["10.0.1.5"] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VirtualNetworkClient({ fetch });
    const result = await client.checkIPAddressAvailability(vnetPath, "10.0.1.4");
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnet and peering helpers target the nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new VirtualNetworkClient({ fetch });
    await client.listSubnets(vnetPath);
    await client.getSubnet(subnetPath);
    await client.listVirtualNetworkPeerings(vnetPath);
    await client.getVirtualNetworkPeering(peeringPath);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1/subnets"
    );
    expect(paths[1]).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1/subnets/subnet1"
    );
    expect(paths[2]).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1/virtualNetworkPeerings"
    );
    expect(paths[3]).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1/virtualNetworkPeerings/peer1"
    );
  });

  test("prepareNetworkPolicies POSTs the intent policy body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new VirtualNetworkClient({ fetch });
    await client.prepareNetworkPolicies(subnetPath, {
      serviceName: "Microsoft.Storage",
      resourceGroupName: "rg1",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/PrepareNetworkPolicies")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      serviceName: "Microsoft.Storage",
      resourceGroupName: "rg1",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new VirtualNetworkClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSubnets(vnetPath)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new VirtualNetworkClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSubnets(vnetPath).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new VirtualNetworkClient({ fetch, maxRetries: 3 });
    await expect(client.listAllVirtualNetworks("subid")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VirtualNetworkClient({ fetch, maxRetries: 0 });
    await expect(client.listSubnets(vnetPath)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new VirtualNetworkClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSubnets(vnetPath, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new VirtualNetworkClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new VirtualNetworkClient({ baseUrl: "https://example.test" });
    expect(() => safe.listSubnets({ ...vnetPath, resourceGroupName: ".." })).toThrow(
      "Path traversal segment rejected"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subnets_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "subnet1" }] }));
    const tools = createMcpTools(new VirtualNetworkClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subnets_list");
    if (!tool) {
      throw new Error("subnets_list tool missing");
    }
    const result = await tool.handler(vnetPath);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "subnet1" }] });
  });

  test("virtual_networks_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const server = createMcpServer(new VirtualNetworkClient({ fetch }));
    const invalid = await server.callTool("virtual_networks_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_networks_get", vnetPath);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutating tools forward their body and delete tools return null", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/CheckIPAddressAvailability")
        ? json({ available: true })
        : url.pathname.includes("/virtualNetworkPeerings/peer1")
          ? json({ name: "peer1" })
          : empty()
    );
    const server = createMcpServer(new VirtualNetworkClient({ fetch }));
    const created = await server.callTool("virtual_network_peerings_create_or_update", {
      ...peeringPath,
      body: { properties: { allowForwardedTraffic: true } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { allowForwardedTraffic: true },
    });
    const deleted = await server.callTool("virtual_network_peerings_delete", peeringPath);
    expect(deleted.content[0]?.text).toBe("null");
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new VirtualNetworkClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
    expect(server.name).toBe("apisguru-apis-azure.com-network-virtualnetwork-2018-12-01-swagger");
  });
});
