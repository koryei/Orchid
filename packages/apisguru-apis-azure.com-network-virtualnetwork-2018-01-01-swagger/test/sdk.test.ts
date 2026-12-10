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

const SUB = "subid";
const VNET = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet";

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("resolvePath fills subscription and resource parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const template = SDK_ENDPOINTS.find((entry) => entry.operationId === "Subnets_Get")?.path ?? "";
    expect(client.resolvePath(template, { resourceGroupName: "rg1", virtualNetworkName: "v1", subnetName: "s1" })).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/v1/subnets/s1"
    );
    expect(() => client.resolvePath(template, { resourceGroupName: "rg1" })).toThrow(
      "Missing required path parameter: virtualNetworkName"
    );
  });
});

describe("OrchidClient", () => {
  test("listVirtualNetworks sends GET with the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vnet1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listVirtualNetworks("rg1");
    expect(result.value?.[0]?.name).toBe("vnet1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdateVirtualNetwork serializes the body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "test-vnet", location: "eastus" }, 201));
    const client = createClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdateVirtualNetwork("rg1", "test-vnet", {
      location: "eastus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    });
    expect(created.location).toBe("eastus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet"
    );
  });

  test("checkIPAddressAvailability forwards the ipAddress query and decodes the result", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ available: false, availableIPAddresses: ["10.0.1.5", "10.0.1.6"] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.checkIPAddressAvailability("rg1", "test-vnet", "10.0.1.4");
    expect(result.available).toBe(false);
    expect(result.availableIPAddresses).toEqual(["10.0.1.5", "10.0.1.6"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("deleteSubnet resolves to DELETE with a 204 empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteSubnet("rg1", "test-vnet", "subnet1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VNET}/subnets/subnet1`);
  });

  test("updateVirtualNetworkTags uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "test-vnet", tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const updated = await client.updateVirtualNetworkTags("rg1", "test-vnet", { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllVirtualNetworks()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVirtualNetwork("rg1", "test-vnet").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listSubnets("rg1", "test-vnet")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listVirtualNetworkUsage("rg1", "test-vnet")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.listVirtualNetworkPeerings("rg1", "test-vnet", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(injected.listAllVirtualNetworks()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "test-vnet" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_get");
    if (!tool) {
      throw new Error("virtual_networks_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", virtualNetworkName: "test-vnet" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"test-vnet\"}");
    expect(calls).toHaveLength(1);
  });

  test("subnets_create_or_update validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("subnets_create_or_update", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("subnets_create_or_update", {
      resourceGroupName: "rg1",
      virtualNetworkName: "test-vnet",
      subnetName: "subnet1",
      body: { properties: { addressPrefix: "10.0.0.0/24" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { addressPrefix: "10.0.0.0/24" } });
  });

  test("reports HTTP failures as tool errors and lists all tools", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const failure = await server.callTool("virtual_networks_list", { resourceGroupName: "rg1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
