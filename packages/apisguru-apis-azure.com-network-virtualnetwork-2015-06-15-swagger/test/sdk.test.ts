import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const VNET = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualNetworks/vnet-1",
  location: "westus",
  name: "vnet-1",
  properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
};

const SUBNET = {
  id: `${VNET.id}/subnets/subnet-1`,
  name: "subnet-1",
  properties: { addressPrefix: "10.0.1.0/24" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualnetworks"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listVirtualNetworks builds the resource-group URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [VNET], nextLink: "next" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.listVirtualNetworks("rg-1");
    expect(result.value).toEqual([VNET]);
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualnetworks"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAllVirtualNetworks uses the subscription-scoped path and per-call subscription", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAllVirtualNetworks({ subscriptionId: "sub-9" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-9/providers/Microsoft.Network/virtualnetworks");
  });

  test("getVirtualNetwork forwards $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: "token-1" });
    const result = await client.getVirtualNetwork("rg 1", "vnet/1", "subnets");
    expect(result).toEqual(VNET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworks/vnet%2F1"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("createOrUpdateVirtualNetwork sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(VNET, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const created = await client.createOrUpdateVirtualNetwork("rg-1", "vnet-1", { location: "westus" });
    expect(created).toEqual(VNET);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("deleteSubnet tolerates an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(undefined, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(client.deleteSubnet("rg-1", "vnet-1", "subnet-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualnetworks/vnet-1/subnets/subnet-1"
    );
  });

  test("getSubnet and listSubnets decode subnet payloads", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/subnets") ? json({ value: [SUBNET] }) : json(SUBNET)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    expect(await client.getSubnet("rg-1", "vnet-1", "subnet-1")).toEqual(SUBNET);
    expect(await client.listSubnets("rg-1", "vnet-1")).toEqual({ value: [SUBNET] });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSubnets("rg-1", "vnet-1")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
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
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.listVirtualNetworks("rg-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("Missing required subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      headers: { "X-Test": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported base URL protocols", () => {
    const badProtocol = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => badProtocol.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.listAllVirtualNetworks({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(9);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const key of keys) {
      expect(sdkKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subnets_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SUBNET] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "subnets_list");
    if (!tool) {
      throw new Error("subnets_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg-1", virtualNetworkName: "vnet-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [SUBNET] });
    expect(calls).toHaveLength(1);
  });

  test("virtual_networks_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("virtual_networks_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_networks_get", {
      resourceGroupName: "rg-1",
      virtualNetworkName: "vnet-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("subnets_delete reports a successful deletion", async () => {
    const { fetch } = mockFetch(() => new Response(undefined, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const result = await server.callTool("subnets_delete", {
      resourceGroupName: "rg-1",
      virtualNetworkName: "vnet-1",
      subnetName: "subnet-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("unknown tools return an error result and listTools exposes all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
    expect(server.name.length).toBeGreaterThan(0);
  });
});
