import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers all 27 OpenAPI operations with unique method/path keys", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(27);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /v1/{parent}/views");
    expect(keys).toContain("POST /v1/{name}:undeploy");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("contactcenterinsights."))).toBe(true);
  });

  test("MCP tool catalogue matches the SDK manifest one-to-one", () => {
    const sdk = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    const mcp = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(mcp).toEqual(sdk);
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("expandPath", () => {
  test("substitutes and encodes path parameters", () => {
    expect(expandPath("/v1/{parent}/views", { parent: "projects/p/locations/l" })).toBe(
      "/v1/projects/p/locations/l/views"
    );
    expect(expandPath("/v1/{name}:cancel", { name: "operations/op 1" })).toBe(
      "/v1/operations/op%201:cancel"
    );
  });

  test("throws when a required path parameter is missing", () => {
    expect(() => expandPath("/v1/{name}", {})).toThrow("Missing path parameter: name");
  });
});

describe("OrchidClient", () => {
  test("get view issues GET against the templated path with query params", async () => {
    const payload = { name: "projects/p/locations/l/views/v", displayName: "Agent view" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.projectsLocationsViewsGet(
      { name: "projects/p/locations/l/views/v" },
      { query: { view: "FULL", prettyPrint: true, filter: undefined } }
    );
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://contactcenterinsights.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/views/v");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("filter")).toBeNull();
  });

  test("create conversation posts a JSON body and forwards conversationId", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/conversations/c1" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.projectsLocationsConversationsCreate(
      { parent: "projects/p/locations/l" },
      { query: { conversationId: "c1" }, body: { medium: "PHONE_CALL", languageCode: "en-US" } }
    );
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/projects/p/locations/l/conversations");
    expect(url.searchParams.get("conversationId")).toBe("c1");
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ medium: "PHONE_CALL", languageCode: "en-US" });
  });

  test("delete view sends DELETE with the force query flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.projectsLocationsViewsDelete(
      { name: "projects/p/locations/l/views/v" },
      { query: { force: false } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("force")).toBe("false");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("sends the OAuth bearer token and the API key query param", async () => {
    const { fetch, calls } = mockFetch(() => json({ views: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123", apiKey: "api-key" });
    await client.projectsLocationsViewsList({ parent: "projects/p/locations/l" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ issueModels: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.projectsLocationsIssueModelsList({ parent: "projects/p/locations/l" })).resolves.toEqual({
      issueModels: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.projectsLocationsViewsList({ parent: "p" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.projectsLocationsViewsGet({ name: "v" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.projectsLocationsViewsList({ parent: "p" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.projectsLocationsViewsList({ parent: "p" }, { options: { signal: controller.signal } })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/views")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.projectsLocationsViewsList({ parent: "p" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("call() escape hatch works for any templated operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("POST", "/v1/{name}:deploy", { name: "issueModels/m1" }, { body: { name: "m1" } });
    expect(result).toEqual({ done: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/issueModels/m1:deploy");
    expect(calls[0]?.method).toBe("POST");
  });
});

describe("MCP server", () => {
  test("get_view tool executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "views/v1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_view");
    if (!tool) {
      throw new Error("get_view tool missing");
    }
    const result = await tool.handler({ name: "projects/p/locations/l/views/v1", view: "BASIC" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"views/v1"}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("view")).toBe("BASIC");
  });

  test("schemas are strict and required path params are enforced", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpectedField: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
    const listViews = MCP_TOOLS.find((tool) => tool.name === "list_views");
    expect(listViews?.inputSchema.safeParse({ parent: "p", pageSize: 5 }).success).toBe(true);
    expect(listViews?.inputSchema.safeParse({ parent: "p", pageSize: "five" }).success).toBe(false);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("list_views", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_views", { parent: "projects/p/locations/l" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools exposes all 27", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
    expect(server.name).toBe("apisguru-apis-googleapis.com-contactcenterinsights-v1-openapi");
  });

  test("create_analysis forwards the body to POST /v1/{parent}/analyses", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_analysis", {
      parent: "projects/p/locations/l/conversations/c1",
      body: { name: "projects/p/locations/l/conversations/c1/analyses/a1" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/projects/p/locations/l/conversations/c1/analyses"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "projects/p/locations/l/conversations/c1/analyses/a1",
    });
  });
});
