import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  toSystemQuery,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1beta3/projects/{projectId}:allocateIds",
      "POST /v1beta3/projects/{projectId}:beginTransaction",
      "POST /v1beta3/projects/{projectId}:commit",
      "POST /v1beta3/projects/{projectId}:lookup",
      "POST /v1beta3/projects/{projectId}:reserveIds",
      "POST /v1beta3/projects/{projectId}:rollback",
      "POST /v1beta3/projects/{projectId}:runAggregationQuery",
      "POST /v1beta3/projects/{projectId}:runQuery",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("datastore.projects."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("beginTransaction posts JSON to the project path with bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ transaction: "dHgtMQ==" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.beginTransaction("proj-a", { transactionOptions: { readWrite: {} } });
    expect(result).toEqual({ transaction: "dHgtMQ==" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://datastore.googleapis.com/v1beta3/projects/proj-a:beginTransaction");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ transactionOptions: { readWrite: {} } });
  });

  test("lookup encodes the project id and forwards system query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ found: [], missing: [] }));
    const client = createClient({
      fetch,
      apiKey: "client-key",
      systemParams: { prettyPrint: true, alt: "json" },
    });
    await client.lookup("my project", { keys: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta3/projects/my%20project:lookup");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("per-call system params override client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, systemParams: { quotaUser: "default", xgafv: "1" } });
    await client.runQuery("p", {}, { systemParams: { quotaUser: "override" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("quotaUser")).toBe("override");
    expect(url.searchParams.get("$.xgafv")).toBe("1");
  });

  test("every SDK endpoint method reaches its operation path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.allocateIds("p");
    await client.beginTransaction("p");
    await client.commit("p");
    await client.lookup("p");
    await client.reserveIds("p");
    await client.rollback("p");
    await client.runAggregationQuery("p");
    await client.runQuery("p");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v1beta3/projects/p:allocateIds",
      "/v1beta3/projects/p:beginTransaction",
      "/v1beta3/projects/p:commit",
      "/v1beta3/projects/p:lookup",
      "/v1beta3/projects/p:reserveIds",
      "/v1beta3/projects/p:rollback",
      "/v1beta3/projects/p:runAggregationQuery",
      "/v1beta3/projects/p:runQuery",
    ]);
    expect(new Set(calls.map((c) => c.method))).toEqual(new Set(["POST"]));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ keys: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.commit("p", {})).resolves.toEqual({ keys: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.reserveIds("p", {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.rollback("p", {})).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.runAggregationQuery("p", {})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.lookup("p", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty project ids", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta3/projects/p:lookup")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().projectPath("", "lookup")).toThrow("projectId must be a non-empty string");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.commit("p", {})).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("toSystemQuery maps camelCase fields to wire names", () => {
    expect(toSystemQuery({ xgafv: "2", uploadProtocol: "raw", prettyPrint: false })).toEqual({
      "$.xgafv": "2",
      access_token: undefined,
      alt: undefined,
      callback: undefined,
      fields: undefined,
      key: undefined,
      oauth_token: undefined,
      prettyPrint: false,
      quotaUser: undefined,
      upload_protocol: "raw",
      uploadType: undefined,
    });
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ projectId: "" }).success).toBe(false);
    }
  });

  test("run_query handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ batch: { entityResults: [] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "datastore_projects_run_query");
    if (!tool) {
      throw new Error("run_query tool missing");
    }
    const result = await tool.handler({ projectId: "p", body: { query: { limit: 1 } } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"batch\":{\"entityResults\":[]}}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta3/projects/p:runQuery");
  });

  test("commit handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("datastore_projects_commit", { body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("datastore_projects_commit", { projectId: "p", body: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
