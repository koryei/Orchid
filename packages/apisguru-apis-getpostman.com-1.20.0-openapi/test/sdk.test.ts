import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /apis");
    expect(keys).toContain("POST /apis/{apiId}/versions/{apiVersionId}/relations");
    expect(keys).toContain("PUT /apis/{apiId}/versions/{apiVersionId}/{entityType}/{entityId}/syncWithSchema");
    expect(keys).toContain("POST /monitors/{monitor_uid}/run");
    expect(keys).toContain("PUT /workspaces/{workspace_id}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("apiKeyOwner sends X-Api-Key and decodes the JSON envelope", async () => {
    const payload = { user: { id: "631643", username: "janedoe" }, operations: [{ name: "api_usage" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "PMAK-test" });
    const me = await client.apiKeyOwner();
    expect(me.user?.username).toBe("janedoe");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.getpostman.com/me");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("PMAK-test");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAllApIs forwards filters and drops empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ apis: [] }));
    const client = createClient({ fetch });
    await client.getAllApIs({ workspace: "ws-1", name: "Sync", sort: "", direction: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apis");
    expect(url.searchParams.get("workspace")).toBe("ws-1");
    expect(url.searchParams.get("name")).toBe("Sync");
    expect(url.searchParams.has("sort")).toBe(false);
    expect(url.searchParams.has("direction")).toBe(false);
  });

  test("createApi sends a JSON body with the workspace query", async () => {
    const { fetch, calls } = mockFetch(() => json({ api: { id: "a1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.createApi({ api: { name: "Sync Service API" } }, { workspace: "ws-9" });
    expect(result).toEqual({ api: { id: "a1" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("workspace")).toBe("ws-9");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ api: { name: "Sync Service API" } });
  });

  test("path parameters are percent-encoded into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ schema: {} }));
    const client = new OrchidClient({ fetch });
    await client.getSchema({ apiId: "api 1", apiVersionId: "v 2", schemaId: "s:3" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apis/api%201/versions/v%202/schemas/s%3A3");
  });

  test("rejects traversal and missing path parameters", () => {
    expect(() => fillPath("/apis/{apiId}", { apiId: ".." })).toThrow("Unsafe path parameter");
    expect(() => fillPath("/apis/{apiId}", { apiId: "a/../b" })).toThrow("Unsafe path parameter");
    expect(() => fillPath("/apis/{apiId}", {})).toThrow("Missing path parameter");
    expect(() => fillPath("/apis/{apiId}", { apiId: "" })).toThrow("Empty path parameter");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { name: "rateLimitError" } }, 429, { "Retry-After": "0" }) : json({ mocks: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.allMocks()).resolves.toEqual({ mocks: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { name: "serviceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.allMonitors().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { name: "serviceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { name: "instanceNotFoundError" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.singleMock({ mock_uid: "m1" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.allCollections()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.allWorkspaces({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/me")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.allMocks()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_key_owner handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ user: { id: "1", username: "jane" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_key_owner");
    if (!tool) {
      throw new Error("api_key_owner tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ user: { id: "1", username: "jane" } });
    expect(calls[0]?.url).toBe("https://api.getpostman.com/me");
  });

  test("update_workspace validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ workspace: { id: "w1", name: "New Workspace updated" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_workspace", { workspace_id: "w1" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("update_workspace", {
      workspace_id: "w1",
      workspace: { name: "New Workspace updated" },
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/workspaces/w1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ workspace: { name: "New Workspace updated" } });
  });

  test("run_a_monitor reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { name: "serverError" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("run_a_monitor", { monitor_uid: "m1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
