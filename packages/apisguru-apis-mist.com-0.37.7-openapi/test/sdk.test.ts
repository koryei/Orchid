import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MistClient,
  SDK_ENDPOINTS,
  createClient,
  endpointsByPath,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, inputSchemaFor, pathParamNames } from "../src/mcp";
import { ENDPOINTS } from "../src/endpoints";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS).toEqual(ENDPOINTS);
  });

  test("groups endpoints by path template", () => {
    const grouped = endpointsByPath();
    expect(grouped.size).toBeGreaterThan(0);
    for (const endpoint of ENDPOINTS) {
      expect(grouped.get(endpoint.path)?.includes(endpoint.method)).toBe(true);
    }
  });

  test("expands path templates and rejects missing parameters", () => {
    expect(expandPath("/api/v1/orgs/{org_id}", { org_id: "abc" })).toBe("/api/v1/orgs/abc");
    expect(expandPath("/api/v1/orgs/{org_id}", { org_id: "a b/c" })).toBe("/api/v1/orgs/a%20b%2Fc");
    expect(() => expandPath("/api/v1/orgs/{org_id}")).toThrow("Missing path parameter");
    expect(pathParamNames("/api/v1/orgs/{org_id}/sites/{site_id}")).toEqual(["org_id", "site_id"]);
  });
});

describe("MistClient", () => {
  test("sends a GET with token auth and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "org-1", name: "Org" }));
    const client = new MistClient({ fetch, apiToken: "token-123" });
    const org = await client.request<{ id: string; name: string }>("GET", "/api/v1/orgs/{org_id}", {
      pathParams: { org_id: "org-1" },
    });
    expect(org).toEqual({ id: "org-1", name: "Org" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mist.com/api/v1/orgs/org-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serializes query params and JSON bodies for POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "abc" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.request("POST", "/api/v1/login", {
      query: { limit: 10, page: 1, empty: "", skip: undefined },
      body: { email: "user@example.com", password: "secret" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/login");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("skip")).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ email: "user@example.com", password: "secret" }));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "a" }])
    );
    const client = new MistClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/api/v1/const/alarm_defs")).resolves.toEqual([{ id: "a" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new MistClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/api/v1/const/alarm_defs").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "bad token" }, 401));
    const client = new MistClient({ fetch, maxRetries: 3 });
    await expect(client.request("GET", "/api/v1/const/alarm_defs")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MistClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/api/v1/const/alarm_defs")).rejects.toThrow(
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
    const client = new MistClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.request("GET", "/api/v1/const/alarm_defs", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects header injection and foreign origins", () => {
    const client = new MistClient({ headers: { "X-Test": "ok" } });
    expect(client.buildUrl("/api/v1/orgs/{org_id}", { org_id: "1" }).pathname).toBe(
      "/api/v1/orgs/1"
    );
    expect(() => client.buildUrl("//evil.test/api")).toThrow("URL origin mismatch");
    const injected = new MistClient({ headers: { "X-Test": "a\r\nb" } });
    return expect(
      injected.request("GET", "/api/v1/const/alarm_defs", {
        headers: {},
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters become required schema fields", () => {
    const endpoint = ENDPOINTS.find((e) => e.path.includes("{"));
    if (!endpoint) {
      throw new Error("expected at least one templated path");
    }
    const schema = inputSchemaFor(endpoint);
    const names = pathParamNames(endpoint.path);
    expect(names.length).toBeGreaterThan(0);
    const missing = schema.safeParse({});
    expect(missing.success).toBe(false);
    const filled = schema.safeParse({ [names[0] ?? ""]: "value" });
    expect(filled.success).toBe(true);
  });

  test("tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json([{ key: "device_down" }]));
    const tools = createMcpTools(new MistClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "listAlarmDefinitions");
    if (!tool) {
      throw new Error("listAlarmDefinitions tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"key":"device_down"}]');
    expect(calls[0]?.url).toBe("https://api.mist.com/api/v1/const/alarm_defs");
  });

  test("tool handler reports HTTP failures and invalid input as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "bad token" }, 401));
    const server = createMcpServer(new MistClient({ fetch }));
    const templated = ENDPOINTS.find((e) => e.path.includes("{"));
    if (!templated) {
      throw new Error("expected at least one templated path");
    }
    const invalid = await server.callTool(templated.operationId, {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("listAlarmDefinitions", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new MistClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
