import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
  OPERATIONS,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

describe("SDK endpoint manifest", () => {
  test("declares one entry per operation with unique ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(Object.keys(OPERATIONS).length);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.method.length > 0 && e.path.startsWith("/"))).toBe(true);
  });

  test("includes representative Azure resource operations", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /providers");
    expect(keys).toContain("PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}"
    );
    expect(keys).toContain("PATCH /{scope}/providers/Microsoft.Resources/tags/default");
    expect(keys).toContain("HEAD /{resourceId}");
  });

  test("derives path and query parameter metadata from templates", () => {
    const get = OPERATIONS["Deployments_Get"];
    expect(get?.pathParams).toEqual(["subscriptionId", "resourceGroupName", "deploymentName"]);
    const list = OPERATIONS["Resources_ListByResourceGroup"];
    expect(list?.queryParams).toEqual(["$filter", "$expand", "$top"]);
    expect(OPERATIONS["Deployments_CreateOrUpdate"]?.acceptsBody).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sends api-version by default and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/subs/1", name: "rg" }));
    const client = new OrchidClient({ fetch });
    const result = await client.call<{ name: string }>("ResourceGroups_Get", {
      path: { subscriptionId: "sub 1", resourceGroupName: "rg/one" },
    });
    expect(result.name).toBe("rg");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%201/resourcegroups/rg%2Fone");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serialises JSON bodies and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus" }, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test" });
    const body = { location: "eastus" };
    await client.call("ResourceGroups_CreateOrUpdate", {
      path: { subscriptionId: "s1", resourceGroupName: "rg1" },
      query: { $top: 5 },
      body,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("rejects a missing path parameter before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("ResourceGroups_Get", { path: { subscriptionId: "s1" } })).rejects.toThrow(
      "Missing required path parameter: resourceGroupName"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects unknown operation ids", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("Nope_Missing")).rejects.toThrow("Unknown operation: Nope_Missing");
  });

  test("omits empty query values but keeps explicit ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.call("Providers_List", {
      path: { subscriptionId: "s1" },
      query: { $top: undefined, $expand: "", apiVersion: "2020-01-01" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["api-version"]);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [{ id: "x" }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<{ value: unknown[] }>("Providers_ListAtTenantScope");
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("Providers_List", { path: { subscriptionId: "s1" } })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("handles a 204 No Content response without parsing a body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("ResourceGroups_Delete", { path: { subscriptionId: "s1", resourceGroupName: "rg1" } })
    ).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("Operations_List")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("Operations_List", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl("//evil.test/providers")
    ).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.call("Operations_List")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain("GET /providers");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("resource_groups_get");
    expect(names.every((name) => /^[a-z0-9_]+$/.test(name))).toBe(true);
  });

  test("resource_groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "myGroup", location: "eastus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "resource_groups_get");
    if (!tool) {
      throw new Error("resource_groups_get tool missing");
    }
    const result = await tool.handler({ path: { subscriptionId: "s1", resourceGroupName: "myGroup" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "myGroup", location: "eastus" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/s1/resourcegroups/myGroup");
  });

  test("resource_groups_update validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rg1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("resource_groups_update", { path: { subscriptionId: "s1" } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("resource_groups_update", {
      path: { subscriptionId: "s1", resourceGroupName: "rg1" },
      body: { tags: { env: "test" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { env: "test" } }));
  });

  test("maps camelCase query fields back to OpenAPI names", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("resources_list", {
      path: { subscriptionId: "s1" },
      query: { filter: "location eq 'eastus'", top: 10 },
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("location eq 'eastus'");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "InternalServerError" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
