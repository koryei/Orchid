import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SETTINGS_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/settings";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings/{settingsType}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "TenantSettings_ListByService",
      "TenantSettings_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listTenantSettings resolves path params and sends api-version", async () => {
    const payload = { value: [{ id: "public", properties: { settings: { Name: "apim" } } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: "token-1" });
    const result = await client.listTenantSettings("rg-1", "apim-1");
    expect(result).toEqual(payload as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SETTINGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("listTenantSettings forwards $filter and per-call overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    await client.listTenantSettings("rg 1", "apim-1", {
      filter: "name eq public",
      apiVersion: "2022-01-01",
      accessToken: "call-token",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%201/providers/Microsoft.ApiManagement/service/apim-1/settings"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq public");
    expect(url.searchParams.get("api-version")).toBe("2022-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer call-token");
  });

  test("getTenantSetting targets the settingsType segment", async () => {
    const entity = { id: "public", name: "public", properties: { settings: { SignUp: "true" } } };
    const { fetch, calls } = mockFetch(() => json(entity));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.getTenantSetting("rg-1", "apim-1", "public");
    expect(result).toEqual(entity as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SETTINGS_PATH}/public`);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("requires a subscription id before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listTenantSettings("rg-1", "apim-1")).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTenantSettings("rg-1", "apim-1")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTenantSetting("rg-1", "apim-1", "public").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.listTenantSettings("rg-1", "apim-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.getTenantSetting("rg-1", "apim-1", "public")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(client.listTenantSettings("rg-1", "apim-1")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/settings")).toThrow("Unsupported protocol");
  });

  test("iterateTenantSettings follows nextLink within the same origin", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ id: "b" }] })
        : json({
            value: [{ id: "a" }],
            nextLink: "https://management.azure.com/subscriptions/sub-1/settings?page=2",
          })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const seen: string[] = [];
    for await (const item of client.iterateTenantSettings("rg-1", "apim-1")) {
      seen.push(item.id ?? "");
    }
    expect(seen).toEqual(["a", "b"]);
    expect(calls).toHaveLength(2);
  });

  test("iterateTenantSettings blocks cross-origin nextLink (SSRF)", async () => {
    const { fetch } = mockFetch(() => json({ value: [], nextLink: "https://evil.test/steal" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const iterate = async (): Promise<void> => {
      for await (const _item of client.iterateTenantSettings("rg-1", "apim-1")) {
        // draining the generator triggers the nextLink fetch
      }
    };
    await expect(iterate()).rejects.toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("withSubscription rebinds the subscription while keeping fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.withSubscription("sub-2").listTenantSettings("rg-1", "apim-1");
    expect(new URL(calls[0]?.url ?? "").pathname.startsWith("/subscriptions/sub-2/")).toBe(true);
    expect(client.withSubscription(undefined)).toBe(client);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings/{settingsType}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_settings_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "public" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "tenant_settings_list_by_service");
    if (!tool) {
      throw new Error("tenant_settings_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg-1", serviceName: "apim-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"id":"public"}]}');
  });

  test("tenant_settings_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("tenant_settings_get", { resourceGroupName: "rg-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_settings_get", {
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      settingsType: "public",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
