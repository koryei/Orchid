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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /queries",
      "POST /queries",
      "DELETE /queries/{queryId}",
      "GET /queries/{queryId}",
      "GET /queries/{queryId}/reports",
      "GET /queries/{queryId}/reports/{reportId}",
      "POST /queries/{queryId}:run",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listQueries sends paging and system params", async () => {
    const { fetch, calls } = mockFetch(() => json({ queries: [{ queryId: "1" }], nextPageToken: "n" }));
    const client = new OrchidClient({ fetch, apiKey: "k", accessToken: "t" });
    const result = await client.listQueries({ orderBy: "metadata.title desc", pageSize: 5, pageToken: "p" });
    expect(result.queries).toEqual([{ queryId: "1" }]);
    expect(result.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://doubleclickbidmanager.googleapis.com");
    expect(url.pathname).toBe("/v2/queries");
    expect(url.searchParams.get("orderBy")).toBe("metadata.title desc");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("p");
    expect(url.searchParams.get("key")).toBe("k");
    expect(url.searchParams.get("access_token")).toBe("t");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createQuery posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ queryId: "q1", metadata: { title: "T" } }));
    const client = createClient({ fetch });
    const created = await client.createQuery({ metadata: { title: "T" } });
    expect(created.queryId).toBe("q1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ metadata: { title: "T" } });
  });

  test("deleteQuery encodes the path id and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteQuery("a/b c")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/queries/a%2Fb%20c");
  });

  test("getQuery and getReport build nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reports/r1") ? json({ key: { reportId: "r1" } }) : json({ queryId: "q1" })
    );
    const client = new OrchidClient({ fetch });
    expect(await client.getQuery("q1")).toEqual({ queryId: "q1" });
    expect(await client.getReport("q1", "r1")).toEqual({ key: { reportId: "r1" } });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2/queries/q1/reports/r1");
  });

  test("listReports forwards paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ reports: [{ key: { reportId: "r" } }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listReports("q1", { pageSize: 2, orderBy: "key.reportId" });
    expect(result.reports).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/queries/q1/reports");
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("runQuery posts the request body with the synchronous flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ key: { reportId: "r2" } }));
    const client = new OrchidClient({ fetch });
    const report = await client.runQuery("q1", { dataRange: { range: "LAST_7_DAYS" } }, { synchronous: true });
    expect(report.key?.reportId).toBe("r2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/queries/q1:run");
    expect(url.searchParams.get("synchronous")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ dataRange: { range: "LAST_7_DAYS" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ queries: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQueries()).resolves.toEqual({ queries: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listQueries().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getQuery("q1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQueries()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listQueries({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/queries")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(client.listQueries()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("requires every path placeholder", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "queries_reports_get");
    if (!tool) {
      throw new Error("queries_reports_get tool missing");
    }
    const result = await tool.handler({ queryId: "q1" });
    expect(result.isError).toBe(true);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /queries",
      "POST /queries",
      "DELETE /queries/{queryId}",
      "GET /queries/{queryId}",
      "GET /queries/{queryId}/reports",
      "GET /queries/{queryId}/reports/{reportId}",
      "POST /queries/{queryId}:run",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("queries_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ queries: [{ queryId: "q9" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "queries_list");
    if (!tool) {
      throw new Error("queries_list tool missing");
    }
    const result = await tool.handler({ pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"queries\":[{\"queryId\":\"q9\"}]}");
  });

  test("queries_run validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("queries_run", { queryId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("queries_run", { queryId: "q1", synchronous: true });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("queries_delete returns an empty object result", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("queries_delete", { queryId: "q1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
