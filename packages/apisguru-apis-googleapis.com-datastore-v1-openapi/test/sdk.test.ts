import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListIndexesResponse,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(18);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("POST /v1/projects/{projectId}:runQuery");
  });
});

describe("OrchidClient", () => {
  test("listIndexes encodes path and query params and sends the bearer token", async () => {
    const payload: ListIndexesResponse = { indexes: [{ kind: "Task", state: "READY" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-123", apiKey: "api-key" });
    const result = await client.listIndexes("my-project", { filter: "kind:Task", pageSize: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/projects/my-project/indexes");
    expect(url.searchParams.get("filter")).toBe("kind:Task");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("commit posts a JSON body to the project commit endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ commitTime: "2024-01-01T00:00:00Z", indexUpdates: 2 }));
    const client = createClient({ fetch });
    const body = { mode: "NON_TRANSACTIONAL" as const, mutations: [{ delete: { path: [{ kind: "Task" }] } }] };
    const response = await client.commit("proj", body);
    expect(response.indexUpdates).toBe(2);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/proj:commit");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("getIndex and deleteIndex fill the indexId path template", async () => {
    const { fetch, calls } = mockFetch(() => json({ indexId: "idx-1" }));
    const client = new OrchidClient({ fetch });
    await client.getIndex("proj", "idx-1");
    await client.deleteIndex("proj", "idx-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/proj/indexes/idx-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.body).toBeUndefined();
  });

  test("operation helpers hit /v1/{name} and /v1/{name}:cancel", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/operations/o1", done: true }));
    const client = new OrchidClient({ fetch });
    await client.getOperation("projects/p/operations/o1");
    await client.cancelOperation("projects/p/operations/o1");
    await client.listOperations("projects/p", { pageSize: 10 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/operations/o1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/projects/p/operations/o1:cancel");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1/projects/p/operations");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("pageSize")).toBe("10");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ keys: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.allocateIds("proj", { keys: [] })).resolves.toEqual({ keys: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.runQuery("proj", {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.lookup("proj", { keys: [] })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.beginTransaction("proj", {})).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: "x" })).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("/v1/{name}")).toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const specKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(specKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_index handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ indexId: "idx-9", kind: "Task" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_index");
    if (!tool) {
      throw new Error("get_index tool missing");
    }
    const result = await tool.handler({ projectId: "proj", indexId: "idx-9" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ indexId: "idx-9", kind: "Task" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/proj/indexes/idx-9");
  });

  test("run_query handler forwards the body and common query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ batch: { moreResults: "NO_MORE_RESULTS" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("run_query", {
      projectId: "proj",
      body: { query: { kind: [{ name: "Task" }] } },
      prettyPrint: true,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/proj:runQuery");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: { kind: [{ name: "Task" }] } });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("lookup", { projectId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("lookup", { projectId: "proj", body: { keys: [] } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
