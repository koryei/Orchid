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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-resource-group";
const SCOPE = "my-private-link-scope";
const SCOPE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/privateLinkScopes/${SCOPE}`;
const NESTED_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Insights/privateLinkScopes/${SCOPE}`;
const SCOPE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}";

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      `PUT ${SCOPE_TEMPLATE}`
    );
  });
});

describe("OrchidClient", () => {
  test("listPrivateLinkScopes sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: SCOPE_PATH, name: SCOPE, location: "Global", properties: {} }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listPrivateLinkScopes()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/microsoft.insights/privateLinkScopes`);
    expect(url.searchParams.get("api-version")).toBe("2019-10-17-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPrivateLinkScope addresses the scope path", async () => {
    const payload = { id: SCOPE_PATH, name: SCOPE, location: "Global", properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.getPrivateLinkScope(RG, SCOPE);
    expect(result.properties.provisioningState).toBe("Succeeded");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SCOPE_PATH);
  });

  test("createOrUpdatePrivateLinkScope PUTs the JSON body", async () => {
    const body = { location: "Global", properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json({ id: SCOPE_PATH, ...body }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdatePrivateLinkScope(RG, SCOPE, body);
    expect(result.location).toBe("Global");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SCOPE_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateTags PATCHes a tags-only resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: SCOPE_PATH, location: "Global", tags: { Tag1: "Value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.updateTags(RG, SCOPE, { tags: { Tag1: "Value1" } });
    expect(result.tags).toEqual({ Tag1: "Value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { Tag1: "Value1" } });
  });

  test("private endpoint connection helpers share the connection path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/privateEndpointConnections") || url.pathname.endsWith("/pec1")
        ? json({ value: [] })
        : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listPrivateEndpointConnections(RG, SCOPE);
    await client.getPrivateEndpointConnection(RG, SCOPE, "pec1");
    await client.createOrUpdatePrivateEndpointConnection(RG, SCOPE, "pec1", {
      properties: {
        privateLinkServiceConnectionState: { status: "Approved", description: "Auto-approved" },
      },
    });
    await client.deletePrivateEndpointConnection(RG, SCOPE, "pec1");
    const base = `${NESTED_PATH}/privateEndpointConnections`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/pec1`);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[3]?.method).toBe("DELETE");
  });

  test("scoped resource and private link resource helpers address nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("/privateLinkResources/") || url.pathname.includes("/scopedResources/")
        ? json({ id: "res", name: "res" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listPrivateLinkResources(RG, SCOPE);
    await client.getPrivateLinkResource(RG, SCOPE, "azuremonitor");
    await client.listScopedResources(RG, SCOPE);
    await client.getScopedResource(RG, SCOPE, "scoped-1");
    await client.createOrUpdateScopedResource(RG, SCOPE, "scoped-1", { properties: { linkedResourceId: "x" } });
    await client.deleteScopedResource(RG, SCOPE, "scoped-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NESTED_PATH}/privateLinkResources`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NESTED_PATH}/privateLinkResources/azuremonitor`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${NESTED_PATH}/scopedResources`);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${NESTED_PATH}/scopedResources/scoped-1`);
    expect(calls[4]?.method).toBe("PUT");
    expect(calls[5]?.method).toBe("DELETE");
  });

  test("listPrivateLinkScopesByResourceGroup and delete use the resource group path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${SCOPE}`) ? new Response(null, { status: 204 }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listPrivateLinkScopesByResourceGroup(RG);
    await client.deletePrivateLinkScope(RG, SCOPE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/privateLinkScopes`
    );
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(SCOPE_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.listPrivateLinkScopes()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.listPrivateLinkScopes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({
      fetch: unauthorized.fetch,
      maxRetries: 3,
      subscriptionId: SUB,
    });
    await expect(client.listPrivateLinkScopes()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(broken.listPrivateLinkScopes()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/{subscriptionId}/providers/microsoft.insights/privateLinkScopes"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listPrivateLinkScopes()).toThrow("subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("private_link_scopes_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: SCOPE_PATH, name: SCOPE, location: "Global" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "private_link_scopes_get");
    if (!tool) {
      throw new Error("private_link_scopes_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, scopeName: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: SCOPE_PATH, name: SCOPE, location: "Global" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SCOPE_PATH);
  });

  test("private_link_scopes_create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("private_link_scopes_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("private_link_scopes_create_or_update", {
      resourceGroupName: RG,
      scopeName: SCOPE,
      body: { location: "Global", properties: {} },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("delete tool resolves to an ok result for 202 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("private_endpoint_connections_delete", {
      resourceGroupName: RG,
      scopeName: SCOPE,
      privateEndpointConnectionName: "pec1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
