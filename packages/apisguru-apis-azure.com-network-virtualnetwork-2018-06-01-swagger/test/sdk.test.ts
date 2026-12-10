import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

const SUB = "subid";
const RG = "rg1";
const VNET = "test-vnet";
const SUBNET = "subnet1";
const PEER = "peer";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`
    );
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`
    );
    expect(new Set(keys).size).toBe(16);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworksListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "vnet1", location: "westus" }], nextLink: "next" })
    );
    const client = new OrchidClient({
      fetch,
      accessToken: "token-123",
      headers: { "x-ms-client": "orchid" },
    });
    const result = await client.virtualNetworksListAll(SUB);
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/virtualNetworks`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("x-ms-client")).toBe("orchid");
  });

  test("virtualNetworksList scopes to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.virtualNetworksList(SUB, RG);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks`
    );
  });

  test("virtualNetworksGet forwards $expand and a per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VNET }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksGet(SUB, RG, VNET, {
      expand: "subnets",
      apiVersion: "2019-01-01",
    });
    expect(result.name).toBe(VNET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.pathname.endsWith(`/virtualNetworks/${VNET}`)).toBe(true);
  });

  test("virtualNetworksCreateOrUpdate sends a JSON PUT body", async () => {
    const payload = { location: "eastus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } };
    const { fetch, calls } = mockFetch(() => json({ id: "created", ...payload }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCreateOrUpdate(SUB, RG, VNET, payload);
    expect(result.id).toBe("created");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
  });

  test("virtualNetworksUpdateTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VNET, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksUpdateTags(SUB, RG, VNET, { tags: { tag1: "value1" } });
    expect(result.tags?.tag1).toBe("value1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("virtualNetworksDelete resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworksDelete(SUB, RG, VNET)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtualNetworksCheckIpAddressAvailability passes ipAddress as a query param", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ available: false, availableIPAddresses: ["10.0.1.5"] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIpAddressAvailability(SUB, RG, VNET, "10.0.1.4");
    expect(result.available).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("virtualNetworksListUsage and subnetsList hit distinct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.virtualNetworksListUsage(SUB, RG, VNET);
    await client.subnetsList(SUB, RG, VNET);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/usages")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/subnets")).toBe(true);
  });

  test("subnetsGet, subnetsCreateOrUpdate and subnetsDelete use the subnet path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: SUBNET })
    );
    const client = new OrchidClient({ fetch });
    await client.subnetsGet(SUB, RG, VNET, SUBNET);
    await client.subnetsCreateOrUpdate(SUB, RG, VNET, SUBNET, { properties: { addressPrefix: "10.0.1.0/24" } });
    await client.subnetsDelete(SUB, RG, VNET, SUBNET);
    const base = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/${VNET}/subnets/${SUBNET}`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("peering endpoints list, get, put and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: PEER, properties: {} })
    );
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkPeeringsList(SUB, RG, VNET);
    await client.virtualNetworkPeeringsGet(SUB, RG, VNET, PEER);
    await client.virtualNetworkPeeringsCreateOrUpdate(SUB, RG, VNET, PEER, { properties: { allowVirtualNetworkAccess: true } });
    await client.virtualNetworkPeeringsDelete(SUB, RG, VNET, PEER);
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    const last = new URL(calls[1]?.url ?? "");
    expect(last.pathname.endsWith(`/virtualNetworkPeerings/${PEER}`)).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworksListAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworksListAll(SUB).catch((err: unknown) => err);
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
    await expect(client.virtualNetworksGet(SUB, RG, VNET)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworksListAll(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualNetworksListAll(SUB, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUB })).toThrow(
      "Unsupported protocol"
    );
    const https = new OrchidClient();
    expect(() => https.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../escape" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => https.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-evil": "a\r\nb" } });
    await expect(client.virtualNetworksListAll(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: SUB }).success).toBe(
        tool.operationId === "VirtualNetworks_ListAll"
      );
    }
  });

  test("virtual_networks_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vnet1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list_all");
    if (!tool) {
      throw new Error("virtual_networks_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"vnet1\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_networks_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_networks_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("write tools forward bodies and path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "ok" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subnets_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      subnetName: SUBNET,
      body: { properties: { addressPrefix: "10.0.1.0/24" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/subnets/${SUBNET}`)).toBe(true);
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { addressPrefix: "10.0.1.0/24" } }));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
