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

function noContent(): Response {
  return new Response(null, { status: 204 });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("POST /automation/v4/actions/callbacks/complete");
    expect(keys).toContain("GET /automation/v4/actions/{appId}/{definitionId}/revisions/{revisionId}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getActionDefinitionsPage builds the path and forwards paging params", async () => {
    const payload = { results: [{ id: "1" }], paging: { next: { after: "abc" } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "dev-key" });
    const result = await client.getActionDefinitionsPage(42, { limit: 5, after: "xyz", archived: false });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.hubapi.com");
    expect(url.pathname).toBe("/automation/v4/actions/42");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("after")).toBe("xyz");
    expect(url.searchParams.get("archived")).toBe("false");
    expect(url.searchParams.get("hapikey")).toBe("dev-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createActionDefinition posts a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "def-1" }, 201));
    const client = createClient({ fetch, accessToken: "oauth-token" });
    const created = await client.createActionDefinition(7, { actionUrl: "https://example.test/hook" });
    expect(created).toEqual({ id: "def-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ actionUrl: "https://example.test/hook" });
  });

  test("archiveActionDefinition handles an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const client = new OrchidClient({ fetch });
    await expect(client.archiveActionDefinition(1, "def-9")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/automation/v4/actions/1/def-9");
  });

  test("createOrReplaceActionFunctionByType sends the plain-text function source", async () => {
    const { fetch, calls } = mockFetch(() => json({ functionType: "PRE_ACTION_EXECUTION", id: "fn-1" }));
    const client = new OrchidClient({ fetch });
    const identifier = await client.createOrReplaceActionFunctionByType(
      3,
      "def-1",
      "PRE_ACTION_EXECUTION",
      "exports.main = async () => ({ ok: true });"
    );
    expect(identifier.id).toBe("fn-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain");
    expect(calls[0]?.body).toBe("exports.main = async () => ({ ok: true });");
  });

  test("getActionRevisionById interpolates every path parameter", async () => {
    const revision = { createdAt: "2024-01-01T00:00:00Z", definition: {}, id: "r-1", revisionId: "rev-1" };
    const { fetch, calls } = mockFetch(() => json(revision));
    const client = new OrchidClient({ fetch });
    const result = await client.getActionRevisionById(11, "def-2", "rev-1");
    expect(result).toEqual(revision);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/automation/v4/actions/11/def-2/revisions/rev-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ results: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getActionDefinitionsPage(1)).resolves.toEqual({ results: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getActionDefinitionsPage(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getActionDefinitionsPage(1)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getActionDefinitionsPage(1)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getActionDefinitionsPage(1, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/automation/v4/actions/1")).toThrow("Unsupported protocol");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/automation/v4/actions/{appId}", { appId: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/automation/v4/actions/{appId}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getActionDefinitionsPage(1)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_action_definitions_page handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ id: "1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_action_definitions_page");
    if (!tool) {
      throw new Error("get_action_definitions_page tool missing");
    }
    const result = await tool.handler({ appId: 5, limit: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"results\":[{\"id\":\"1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("1");
  });

  test("complete_callback handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("complete_callback", { callbackId: "c-1", outputFields: { a: 1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("complete_callback", { callbackId: "c-1", outputFields: { a: "b" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("function tools forward path parameters and plain-text source", async () => {
    const { fetch, calls } = mockFetch(() => json({ functionType: "POST_FETCH_OPTIONS", id: "fn-2" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_or_replace_action_function", {
      appId: 9,
      definitionId: "def-3",
      functionType: "POST_FETCH_OPTIONS",
      functionId: "fn-2",
      functionSource: "exports.main = () => ({});",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/automation/v4/actions/9/def-3/functions/POST_FETCH_OPTIONS/fn-2"
    );
    expect(calls[0]?.body).toBe("exports.main = () => ({});");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
