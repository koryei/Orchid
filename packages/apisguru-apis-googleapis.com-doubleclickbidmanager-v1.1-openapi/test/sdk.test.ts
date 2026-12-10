import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const BASE = "https://doubleclickbidmanager.googleapis.com/doubleclickbidmanager/v1.1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /queries",
      "GET /queries/{queryId}/reports",
      "POST /query",
      "DELETE /query/{queryId}",
      "GET /query/{queryId}",
      "POST /query/{queryId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("doubleclickbidmanager."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listQueries hits GET /queries with paging and common params", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "doubleclickbidmanager#listQueriesResponse", queries: [] }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listQueries({ pageSize: 25, pageToken: "tok" }, { query: { prettyPrint: true } });
    expect(result.kind).toBe("doubleclickbidmanager#listQueriesResponse");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe(`${BASE}/queries`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listReports encodes the queryId path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ reports: [{ key: { reportId: "7" } }] }));
    const client = createClient({ fetch });
    const result = await client.listReports("a/b c");
    expect(result.reports?.[0]?.key?.reportId).toBe("7");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/doubleclickbidmanager/v1.1/queries/a%2Fb%20c/reports");
  });

  test("createQuery posts a JSON body and the asynchronous flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ queryId: "42", kind: "doubleclickbidmanager#query" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createQuery(
      { queryId: "42", metadata: { title: "Report" } },
      { asynchronous: true }
    );
    expect(created.queryId).toBe("42");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ queryId: "42", metadata: { title: "Report" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/doubleclickbidmanager/v1.1/query");
    expect(url.searchParams.get("asynchronous")).toBe("true");
  });

  test("getQuery and deleteQuery target GET/DELETE /query/{queryId}", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ queryId: "9" })
    );
    const client = new OrchidClient({ fetch });
    const query = await client.getQuery("9");
    expect(query.queryId).toBe("9");
    await client.deleteQuery("9");
    expect(calls.map((c) => c.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/doubleclickbidmanager/v1.1/query/9",
      "/doubleclickbidmanager/v1.1/query/9",
    ]);
  });

  test("runQuery posts the RunQueryRequest body and tolerates an empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.runQuery("5", { dataRange: "LAST_7_DAYS", timezoneCode: "America/New_York" }, { asynchronous: false })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      dataRange: "LAST_7_DAYS",
      timezoneCode: "America/New_York",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("asynchronous")).toBe("false");
  });

  test("sends the OAuth bearer token in the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "oauth-token" });
    await client.listQueries();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ queries: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQueries()).resolves.toEqual({ queries: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getQuery("1").catch((err: unknown) => err);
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
    await expect(client.listReports("1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQueries()).rejects.toThrow("Malformed JSON response");
  });

  test("propagates a caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listQueries({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/queries")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const bad = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(bad.listQueries()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /queries",
      "GET /queries/{queryId}/reports",
      "POST /query",
      "DELETE /query/{queryId}",
      "GET /query/{queryId}",
      "POST /query/{queryId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("queries_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ queries: [{ queryId: "1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "queries_list");
    if (!tool) {
      throw new Error("queries_list tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ queries: [{ queryId: "1" }] });
  });

  test("queries_create validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ queryId: "77" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("queries_create", { body: { metadata: { format: "PDF" } } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("queries_create", { body: { metadata: { title: "T" } } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ metadata: { title: "T" } });
  });

  test("delete and run handlers report success text", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("queries_delete", { queryId: "3" })).content[0]?.text).toBe("deleted");
    expect((await server.callTool("queries_run", { queryId: "3", body: { dataRange: "CURRENT_DAY" } })).content[0]?.text).toBe(
      "started"
    );
  });

  test("HTTP failures surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "nope" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("queries_get", { queryId: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
