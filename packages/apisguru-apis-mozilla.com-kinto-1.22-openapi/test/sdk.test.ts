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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("POST /batch");
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("GET /buckets/{id}");
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("OrchidClient", () => {
  test("serverInfo hits the API root", async () => {
    const { fetch, calls } = mockFetch(() => json({ project_name: "remote-settings", capabilities: {} }));
    const client = new OrchidClient({ fetch });
    const info = await client.serverInfo();
    expect(info.project_name).toBe("remote-settings");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://firefox.settings.services.mozilla.com/v1/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBuckets forwards list query params and conditional headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ id: "main" }] }));
    const client = createClient({ fetch });
    const result = await client.getBuckets({
      _limit: 5,
      _sort: ["-last_modified", "id"],
      _since: 10,
      id: "main",
      ifNoneMatch: "\"42\"",
    });
    expect(result.data).toEqual([{ id: "main" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/buckets");
    expect(url.searchParams.get("_limit")).toBe("5");
    expect(url.searchParams.get("_sort")).toBe("-last_modified,id");
    expect(url.searchParams.get("_since")).toBe("10");
    expect(url.searchParams.get("id")).toBe("main");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("\"42\"");
  });

  test("getRecord builds a templated path and rejects path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "abc" }, permissions: { read: ["system"] } }));
    const client = new OrchidClient({ fetch });
    const record = await client.getRecord("main", "certificates", "abc", { _fields: ["id", "issuer"] });
    expect(record.data).toEqual({ id: "abc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/buckets/main/collections/certificates/records/abc");
    expect(url.searchParams.get("_fields")).toBe("id,issuer");
    expect(() => client.getRecord("main", "..", "abc")).toThrow("Unsafe path parameter");
    expect(() => client.getBucket("a/b")).toThrow("Unsafe path parameter");
  });

  test("getCollectionChangeset sends required _expected parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ changes: [], timestamp: 99 }));
    const client = new OrchidClient({ fetch });
    const changeset = await client.getCollectionChangeset("main", "crlite", { _expected: "1700", _limit: 3 });
    expect(changeset.timestamp).toBe(99);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/buckets/main/collections/crlite/changeset");
    expect(url.searchParams.get("_expected")).toBe("1700");
    expect(url.searchParams.get("_limit")).toBe("3");
  });

  test("batch posts a JSON payload with a content type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ responses: [{ status: 200, path: "/buckets", body: {} }] }));
    const client = new OrchidClient({ fetch });
    const response = await client.batch({ requests: [{ path: "/buckets", method: "GET" }] });
    expect(response.responses[0]?.status).toBe(200);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ requests: [{ path: "/buckets", method: "GET" }] });
  });

  test("createAttachment posts to the attachment endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { attachment: {} } }));
    const client = new OrchidClient({ fetch });
    await client.createAttachment("main", "certificates", "abc", { attachment: { filename: "a.pem" } });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/buckets/main/collections/certificates/records/abc/attachment"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGroups("main")).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, errno: 999, error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBucket("main").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, errno: 999, error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, errno: 104, error: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCollections("main")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns undefined for 304 not modified responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 304 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBuckets()).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGroups("main")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.serverInfo({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/buckets")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_buckets handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: [{ id: "main" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_buckets");
    if (!tool) {
      throw new Error("get_buckets tool missing");
    }
    const result = await tool.handler({ _limit: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":[{\"id\":\"main\"}]}");
  });

  test("get_record handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 404, errno: 110, error: "Not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_record", { bucket_id: "main", collection_id: "crlite" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_record", { bucket_id: "main", collection_id: "crlite", id: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
