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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const RG = "rg1";
const VNET = "test-vnet";
const VNET_PATH = `/subscriptions/subid/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks`;
const VNET_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(16);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/"))).toBe(true);
  });

  test("manifest keys are unique METHOD + path pairs covering the spec", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(`GET ${VNET_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${VNET_TEMPLATE}/{virtualNetworkName}/subnets/{subnetName}`);
    expect(keys).toContain(
      `PUT ${VNET_TEMPLATE}/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`
    );
  });
});

describe("OrchidClient", () => {
  test("virtualNetworksListAll hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: VNET }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksListAll({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe(VNET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/virtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualNetworksGet forwards $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VNET }));
    const client = createClient({ fetch, accessToken: "token-1" });
    await client.virtualNetworksGet({
      subscriptionId: "subid",
      resourceGroupName: "rg 1",
      virtualNetworkName: VNET,
      expand: "subnets",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworks/${VNET}`
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("virtualNetworksCreateOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VNET }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.virtualNetworksCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: RG, virtualNetworkName: VNET },
      { location: "eastus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } }
    );
    expect(created.name).toBe(VNET);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    });
  });

  test("virtualNetworksUpdateTags issues PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.virtualNetworksUpdateTags(
      { subscriptionId: "subid", resourceGroupName: RG, virtualNetworkName: VNET },
      { tags: { tag1: "value1" } }
    );
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("virtualNetworksCheckIpAddressAvailability passes the ipAddress query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ available: false, availableIPAddresses: ["10.0.1.5"] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIpAddressAvailability({
      subscriptionId: "subid",
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      ipAddress: "10.0.1.4",
    });
    expect(result.available).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnetsList and subnetsGet target the subnet collection", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/subnet1")
        ? json({ name: "subnet1", properties: { addressPrefix: "10.0.0.0/24" } })
        : json({ value: [{ name: "subnet1" }] })
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "subid", resourceGroupName: RG, virtualNetworkName: VNET };
    const list = await client.subnetsList(base);
    expect(list.value).toHaveLength(1);
    const subnet = await client.subnetsGet({ ...base, subnetName: "subnet1" });
    expect(subnet.properties?.addressPrefix).toBe("10.0.0.0/24");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(`${VNET_PATH}/${VNET}/subnets/subnet1`);
  });

  test("subnetsDelete resolves with no payload on 200 with empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.subnetsDelete({
        subscriptionId: "subid",
        resourceGroupName: RG,
        virtualNetworkName: VNET,
        subnetName: "subnet1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("virtualNetworkPeeringsCreateOrUpdate PUTs the peering body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peer" }, 200));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "subid",
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      virtualNetworkPeeringName: "peer",
    };
    const peering = await client.virtualNetworkPeeringsCreateOrUpdate(params, {
      properties: { allowForwardedTraffic: true },
    });
    expect(peering.name).toBe("peer");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${VNET_PATH}/${VNET}/virtualNetworkPeerings/peer`
    );
  });

  test("virtualNetworksListUsage returns usage stats", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [{ currentValue: 2, limit: 3, unit: "Count" }] })
    );
    const client = new OrchidClient({ fetch });
    const usage = await client.virtualNetworksListUsage({
      subscriptionId: "subid",
      resourceGroupName: RG,
      virtualNetworkName: VNET,
    });
    expect(usage.value?.[0]?.limit).toBe(3);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworksListAll({ subscriptionId: "subid" })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .virtualNetworksList({ subscriptionId: "subid", resourceGroupName: RG })
      .catch((err: unknown) => err);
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
    await expect(client.virtualNetworksListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 401"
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

  test("aborts via caller signal", async () => {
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

  test("rejects unsupported protocols and SSRF origin mismatches", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const evil = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => evil.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects empty path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.virtualNetworksListAll({ subscriptionId: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nX-Injected: 1" },
    });
    await expect(client.virtualNetworksListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("MCP tool keys match the SDK endpoint manifest", () => {
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("virtual_networks_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: VNET }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list_all");
    if (!tool) {
      throw new Error("virtual_networks_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: VNET }] });
  });

  test("subnets_create_or_update handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subnets_create_or_update", { subnetName: "subnet1" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("subnets_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      subnetName: "subnet1",
      body: { properties: { addressPrefix: "10.0.0.0/24" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { addressPrefix: "10.0.0.0/24" },
    });
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("virtual_networks_get", {
      subscriptionId: "subid",
      resourceGroupName: RG,
      virtualNetworkName: VNET,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-azure.com-network-virtualnetwork-2017-11-01-swagger");
  });
});
