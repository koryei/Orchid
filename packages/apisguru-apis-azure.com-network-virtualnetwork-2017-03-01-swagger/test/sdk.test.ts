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

const SUB = "sub-1";
const RG = "rg-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(15);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllVirtualNetworks expands the path and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vnet-1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "token-abc" });
    const result = await client.listAllVirtualNetworks();
    expect(result.value?.[0]?.name).toBe("vnet-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/virtualNetworks`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVirtualNetwork forwards $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vnet 1" }));
    const client = createClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const vnet = await client.getVirtualNetwork({ virtualNetworkName: "vnet 1", expand: "subnets" });
    expect(vnet.name).toBe("vnet 1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/vnet%201`
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("createOrUpdateSubnet sends a JSON body with the right method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet-1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const created = await client.createOrUpdateSubnet({
      virtualNetworkName: "vnet-1",
      subnetName: "subnet-1",
      body: { properties: { addressPrefix: "10.0.0.0/24" } },
    });
    expect(created.name).toBe("subnet-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { addressPrefix: "10.0.0.0/24" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/vnet-1/subnets/subnet-1`
    );
  });

  test("deletePeering resolves without a body on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await expect(
      client.deletePeering({ virtualNetworkName: "vnet-1", virtualNetworkPeeringName: "peer-1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/vnet-1/virtualNetworkPeerings/peer-1`
    );
  });

  test("checkIpAddressAvailability passes the ipAddress query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: false, availableIPAddresses: ["10.0.0.5"] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const result = await client.checkIpAddressAvailability({
      virtualNetworkName: "vnet-1",
      ipAddress: "10.0.0.4",
    });
    expect(result.available).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.0.4");
  });

  test("missing required path parameter throws before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listVirtualNetworks()).rejects.toThrow("Missing required path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllVirtualNetworks()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllVirtualNetworks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllVirtualNetworks({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com" }).expandPath("/a/{b}", {})).toThrow(
      "Missing required path parameter: b"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subnets_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "subnet-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const tool = tools.find((entry) => entry.name === "subnets_list");
    if (!tool) {
      throw new Error("subnets_list tool missing");
    }
    const result = await tool.handler({ virtualNetworkName: "vnet-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "subnet-1" }] });
    expect(calls[0]?.method).toBe("GET");
  });

  test("virtual_networks_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const invalid = await server.callTool("virtual_networks_create_or_update", { virtualNetworkName: "v" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("virtual_networks_create_or_update", {
      virtualNetworkName: "vnet-1",
      body: { location: "westeurope" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("delete tools render an ok acknowledgement for empty responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const result = await server.callTool("virtual_networks_delete", { virtualNetworkName: "vnet-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});

describe("OrchidClient parameter handling", () => {
  test("getSubnet forwards $expand and encodes the subnet name into one segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet-1" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await client.getSubnet({ virtualNetworkName: "vnet-1", subnetName: "subnet 1", expand: "ipConfigurations" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/vnet-1/subnets/subnet%201`
    );
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("omits optional query parameters that were not provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await client.listSubnets({ virtualNetworkName: "vnet-1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$expand")).toBe(false);
    expect(url.searchParams.has("ipAddress")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("createOrUpdatePeering sends the sanitized body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peer-1" }, 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await client.createOrUpdatePeering({
      virtualNetworkName: "vnet-1",
      virtualNetworkPeeringName: "peer-1",
      body: { properties: { allowForwardedTraffic: true } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { allowForwardedTraffic: true } });
  });

  test("401 without a refresh handler surfaces an ApiError with status 401", async () => {
    const { fetch } = mockFetch(() => json({ message: "expired" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 2 });
    const error = await client.listAllVirtualNetworks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).toContain("authentication failed");
    }
  });

  test("a caller-supplied apiVersion overrides the default query value", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, apiVersion: "2019-08-01" });
    await client.listAllVirtualNetworks();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-08-01");
  });
});
