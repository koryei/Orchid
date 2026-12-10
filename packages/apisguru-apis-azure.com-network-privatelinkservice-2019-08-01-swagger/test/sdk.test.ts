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

const BASE = "https://management.azure.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility"
    );
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBySubscription hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "testPls1" }], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listBySubscription({ subscriptionId: "subId" });
    expect(result.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/subscriptions/subId/providers/Microsoft.Network/privateLinkServices");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAutoApprovedPrivateLinkServices encodes path params and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ privateLinkService: "id1" }] }));
    const client = createClient({ fetch, token: "secret-token" });
    const result = await client.listAutoApprovedPrivateLinkServices({
      subscriptionId: "sub 1",
      location: "westus",
    });
    expect(result.value?.[0]?.privateLinkService).toBe("id1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/providers/Microsoft.Network/locations/westus/autoApprovedPrivateLinkServices"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("checkPrivateLinkServiceVisibility POSTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ visible: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkPrivateLinkServiceVisibility({
      subscriptionId: "subId",
      location: "westus",
      body: { privateLinkServiceAlias: "ContosoService.{guid}.azure.privatelinkservice" },
    });
    expect(result.visible).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      privateLinkServiceAlias: "ContosoService.{guid}.azure.privatelinkservice",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subId/providers/Microsoft.Network/locations/westus/checkPrivateLinkServiceVisibility"
    );
  });

  test("listAutoApprovedPrivateLinkServicesByResourceGroup and visibility variant use the RG path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("checkPrivateLinkServiceVisibility")
        ? json({ visible: false })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, apiVersion: "2020-01-01" });
    await client.listAutoApprovedPrivateLinkServicesByResourceGroup({
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      location: "eastus",
    });
    const visibility = await client.checkPrivateLinkServiceVisibilityByResourceGroup({
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      location: "eastus",
      body: {},
    });
    expect(visibility.visible).toBe(false);
    expect(calls).toHaveLength(2);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(
      "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/locations/eastus/autoApprovedPrivateLinkServices"
    );
    expect(paths[1]).toBe(
      "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/locations/eastus/checkPrivateLinkServiceVisibility"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("list and get target the resource-group collection and item paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/testPls") ? json({ name: "testPls" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch });
    await client.list({ subscriptionId: "subId", resourceGroupName: "rg1" });
    const service = await client.get({
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      serviceName: "testPls",
      expand: "connections",
    });
    expect(service.name).toBe("testPls");
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/privateLinkServices"
    );
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(
      "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/privateLinkServices/testPls"
    );
    expect(second.searchParams.get("$expand")).toBe("connections");
  });

  test("createOrUpdate PUTs the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testPls", location: "eastus" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      serviceName: "testPls",
      body: { location: "eastus", properties: { fqdns: ["fqdn1"] } },
    });
    expect(created.location).toBe("eastus");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { fqdns: ["fqdn1"] },
    });
  });

  test("delete and deletePrivateEndpointConnection resolve without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ subscriptionId: "subId", resourceGroupName: "rg1", serviceName: "testPls" })
    ).resolves.toBeUndefined();
    await expect(
      client.deletePrivateEndpointConnection({
        subscriptionId: "subId",
        resourceGroupName: "rg1",
        serviceName: "testPls",
        peConnectionName: "testPlePeConnection",
      })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/privateLinkServices/testPls/privateEndpointConnections/testPlePeConnection"
    );
  });

  test("updatePrivateEndpointConnection PUTs the connection body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "testPlePeConnection", properties: { provisioningState: "Succeeded" } })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updatePrivateEndpointConnection({
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      serviceName: "testPls",
      peConnectionName: "testPlePeConnection",
      body: {
        properties: {
          privateLinkServiceConnectionState: { description: "approved", status: "Approved" },
        },
      },
    });
    expect(updated.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/privateEndpointConnections/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription({ subscriptionId: "subId" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .list({ subscriptionId: "subId", resourceGroupName: "rg1" })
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
    await expect(client.listBySubscription({ subscriptionId: "subId" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBySubscription({ subscriptionId: "subId" })).rejects.toThrow(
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
      client.listBySubscription({ subscriptionId: "subId" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "x" })).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() =>
      safe.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listBySubscription({ subscriptionId: "subId" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "testPls1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_private_link_services");
    if (!tool) {
      throw new Error("list_private_link_services tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subId", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "testPls1" }] });
    expect(calls).toHaveLength(1);
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_private_link_service", { subscriptionId: "subId" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_private_link_service", {
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      serviceName: "testPls",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete tool returns an ok envelope for empty responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_private_link_service", {
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      serviceName: "testPls",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
