import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  expandPath,
  pathParamNames,
  type FetchLike,
} from "../src/index";

interface Recorded {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: readonly MockResponse[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  let index = 0;
  const fetchFn: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    calls.push({
      method: init?.method ?? "GET",
      url,
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchFn, calls };
}

describe("SDK endpoint manifest", () => {
  test("exposes unique method/path pairs with operation ids", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/v0.1/")).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("sends the API token header and parses JSON", async () => {
    const mock = mockFetch([{ body: JSON.stringify([{ id: "app-1", name: "demo" }]) }]);
    const client = new OrchidClient({ apiToken: "secret-token", fetch: mock.fetch });
    const apps = await client.request<{ id: string; name: string }[]>("GET", "/v0.1/apps", {}, {
      query: { $orderBy: "name" },
    });
    expect(apps).toEqual([{ id: "app-1", name: "demo" }]);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://api.appcenter.ms/v0.1/apps?%24orderBy=name");
    expect(call?.headers.get("X-API-Token")).toBe("secret-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("expands path parameters and serializes JSON bodies", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ id: "app-1" }) }]);
    const client = new OrchidClient({ apiToken: "t", fetch: mock.fetch });
    await client.request(
      "PATCH",
      "/v0.1/apps/{owner_name}/{app_name}",
      { owner_name: "acme org", app_name: "demo-app" },
      { body: { display_name: "Demo" } }
    );
    const call = mock.calls[0];
    expect(call?.url).toBe("https://api.appcenter.ms/v0.1/apps/acme%20org/demo-app");
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ display_name: "Demo" }));
    expect(call?.headers.get("Content-Type")).toBe("application/json");
  });

  test("retries 429 responses honoring Retry-After", async () => {
    const mock = mockFetch([
      { status: 429, body: JSON.stringify({ error: { code: "TooManyRequests", message: "slow down" } }), headers: { "Retry-After": "0" } },
      { body: JSON.stringify({ ok: true }) },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.request<{ ok: boolean }>("GET", "/v0.1/user");
    expect(result).toEqual({ ok: true });
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError for non-retryable failures", async () => {
    const mock = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.request("GET", "/v0.1/orgs/{org_name}", { org_name: "nope" })).rejects.toBeInstanceOf(ApiError);
  });

  test("blocks traversal in path parameters and cross-origin bases", () => {
    expect(() => expandPath("/v0.1/apps/{app_name}", { app_name: "../admin" })).toThrow();
    expect(() => expandPath("/v0.1/apps/{app_name}", {})).toThrow();
    const client = new OrchidClient({ baseUrl: "https://api.appcenter.ms" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const client = new OrchidClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.request("GET", "/v0.1/user")).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchFn: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new OrchidClient({ fetch: fetchFn, maxRetries: 0 });
    const pending = client.request("GET", "/v0.1/apps", {}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("requires every path parameter declared by the template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/v0.1/apps/{owner_name}/{app_name}");
    expect(tool).toBeDefined();
    expect(pathParamNames(tool?.path ?? "")).toEqual(["owner_name", "app_name"]);
    expect(tool?.inputSchema.safeParse({ path: { owner_name: "acme" } }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ path: { owner_name: "acme", app_name: "demo" } }).success).toBe(true);
  });

  test("calls the SDK through a tool handler", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ id: "user-1", display_name: "Ada" }) }]);
    const server = createMcpServer(new OrchidClient({ apiToken: "t", fetch: mock.fetch }));
    const tool = server.tools.find((entry) => entry.method === "GET" && entry.path === "/v0.1/user");
    expect(tool).toBeDefined();
    const result = await server.callTool(tool?.name ?? "", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "user-1", display_name: "Ada" }));
    expect(mock.calls[0]?.url).toBe("https://api.appcenter.ms/v0.1/user");
  });

  test("returns an error result for invalid input and unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch([{ body: "{}" }]).fetch }));
    const tool = server.tools.find((entry) => entry.path === "/v0.1/apps/{owner_name}/{app_name}");
    const invalid = await server.callTool(tool?.name ?? "", { path: {} });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
