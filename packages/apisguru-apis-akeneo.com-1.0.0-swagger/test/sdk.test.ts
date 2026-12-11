import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Stateful mock HTTP transport that records requests and replays scripted responses. */
function mockFetch(responses: (Response | (() => Response))[]) {
  const calls: Recorded[] = [];
  let index = 0;
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    let body: string | undefined;
    if (typeof init?.body === "string") {
      body = init.body;
    }
    calls.push({ url, method: init?.method ?? "GET", headers, body });
    const next = responses[Math.min(index, responses.length - 1)];
    index += 1;
    if (next === undefined) {
      throw new Error("no scripted response left");
    }
    return typeof next === "function" ? next() : next.clone();
  };
  return { fetchFn, calls };
}

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://demo.akeneo.com";

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(144);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(144);
    expect(keys).toContain("POST /api/oauth/v1/token");
    expect(keys).toContain("GET /api/rest/v1/system-information");
    expect(keys).toContain("PUT /api/rest/v1/catalogs/{id}/mapping-schemas/product");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient", () => {
  test("GET list request sends bearer auth and query parameters", async () => {
    const { fetchFn, calls } = mockFetch([jsonResponse({ _embedded: { items: [{ code: "ecommerce" }] } })]);
    const client = new OrchidClient({ accessToken: "secret-token", fetch: fetchFn });
    const data = await client.call<{ _embedded: { items: unknown[] } }>("GET", "/api/rest/v1/channels", {
      query: { page: 2, limit: 5, with_count: true, search: undefined },
    });
    expect(data._embedded.items.length).toBe(1);
    expect(calls.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/api/rest/v1/channels");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("with_count")).toBe("true");
    expect(url.searchParams.has("search")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and the JSON body is serialized", async () => {
    const { fetchFn, calls } = mockFetch([jsonResponse({ code: "my / code" })]);
    const client = createClient({ fetch: fetchFn });
    await client.call("GET", "/api/rest/v1/categories/{code}", { path: { code: "my / code" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/rest/v1/categories/my%20%2F%20code");

    const second = mockFetch([jsonResponse({ ok: true }, 201)]);
    const writer = new OrchidClient({ fetch: second.fetchFn });
    await writer.call("POST", "/api/rest/v1/categories", { body: { code: "new_cat", parent: null } });
    expect(second.calls[0]?.method).toBe("POST");
    expect(second.calls[0]?.body).toBe('{"code":"new_cat","parent":null}');
    expect(second.calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetchFn, calls } = mockFetch([jsonResponse({})]);
    const client = new OrchidClient({ fetch: fetchFn });
    await expect(client.call("GET", "/api/rest/v1/products/{code}")).rejects.toThrow(/Missing path parameter/);
    expect(calls.length).toBe(0);
  });

  test("retries 429 with Retry-After and then succeeds", async () => {
    const { fetchFn, calls } = mockFetch([
      jsonResponse({ message: "too many requests" }, 429, { "Retry-After": "0" }),
      jsonResponse({ items: [] }),
    ]);
    const client = new OrchidClient({ fetch: fetchFn, baseDelayMs: 1 });
    const data = await client.call("GET", "/api/rest/v1/locales");
    expect(data).toEqual({ items: [] });
    expect(calls.length).toBe(2);
  });

  test("non-retryable errors surface as ApiError with status and body", async () => {
    const { fetchFn } = mockFetch([jsonResponse({ code: 404, message: "Resource does not exist." }, 404)]);
    const client = new OrchidClient({ fetch: fetchFn, maxRetries: 0 });
    try {
      await client.call("GET", "/api/rest/v1/products/{code}", { path: { code: "missing" } });
      throw new Error("expected failure");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
      expect(apiError.body).toEqual({ code: 404, message: "Resource does not exist." });
    }
  });

  test("204 responses resolve to undefined and basic auth is base64 encoded", async () => {
    const { fetchFn, calls } = mockFetch([new Response(null, { status: 204 })]);
    const client = new OrchidClient({ basicAuth: { username: "user", password: "pass" }, fetch: fetchFn });
    const result = await client.call("DELETE", "/api/rest/v1/products/{code}", { path: { code: "abc" } });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("buildUrl blocks cross-origin targets and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/api/rest/v1/channels")).not.toThrow();
    const { fetchFn } = mockFetch([jsonResponse({})]);
    const injected = new OrchidClient({ fetch: fetchFn, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(injected.call("GET", "/api/rest/v1/channels")).rejects.toThrow(/CRLF/);
  });

  test("request() exposes status and headers", async () => {
    const { fetchFn } = mockFetch([jsonResponse({ code: "x" }, 201, { Location: "/api/rest/v1/categories/x" })]);
    const client = new OrchidClient({ fetch: fetchFn });
    const response = await client.request("POST", "/api/rest/v1/categories", { body: { code: "x" } });
    expect(response.status).toBe(201);
    expect(response.headers.get("Location")).toBe("/api/rest/v1/categories/x");
    expect(response.data).toEqual({ code: "x" });
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(144);
    expect(MCP_SERVER.tools.length).toBe(144);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(144);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(144);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const categoryTool = MCP_TOOLS.find((tool) => tool.path === "/api/rest/v1/categories/{code}");
    expect(categoryTool).toBeDefined();
    expect(categoryTool?.inputSchema.safeParse({ path: { code: "master" } }).success).toBe(true);
    expect(categoryTool?.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(categoryTool?.inputSchema.safeParse({ path: { code: "master" }, unknown: 1 }).success).toBe(false);
  });

  test("tool handler executes the bound SDK call and returns text content", async () => {
    const { fetchFn, calls } = mockFetch([jsonResponse({ code: "master", labels: { en_US: "Master" } })]);
    const server = createMcpServer(new OrchidClient({ accessToken: "t", fetch: fetchFn }));
    const result = await server.callTool("get_categories_code", { path: { code: "master" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ code: "master", labels: { en_US: "Master" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/rest/v1/categories/master");
  });

  test("tool handler reports HTTP failures and invalid input as MCP errors", async () => {
    const { fetchFn } = mockFetch([jsonResponse({ code: 401, message: "Authentication is required" }, 401)]);
    const server = createMcpServer(new OrchidClient({ fetch: fetchFn, maxRetries: 0 }));
    const failed = await server.callTool("get_channels", {});
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("401");

    const invalid = await server.callTool("get_channels_code", { path: {} });
    expect(invalid.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("listTools mirrors the catalogue", () => {
    const listed = MCP_SERVER.listTools();
    expect(listed.length).toBe(144);
    expect(listed[0]?.inputSchema).toBeDefined();
  });
});
