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

const DB = "projects/demo/databases/(default)";
const PARENT = `${DB}/documents`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method and path", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("POST /v1beta1/{database}/documents:batchGet");
    expect(keys).toContain("DELETE /v1beta1/{name}");
    expect(keys).toContain("GET /v1beta1/{name}");
    expect(keys).toContain("PATCH /v1beta1/{name}");
    expect(keys).toContain("GET /v1beta1/{parent}/{collectionId}");
    expect(keys).toContain("POST /v1beta1/{parent}:runQuery");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("firestore.projects.databases."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDocuments encodes the parent as path segments and forwards query params", async () => {
    const payload = { documents: [{ name: `${PARENT}/rooms/r1` }], nextPageToken: "tok" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listDocuments(PARENT, "rooms", {
      pageSize: 5,
      orderBy: "priority desc",
      maskFieldPaths: ["title", "author"],
      showMissing: true,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://firestore.googleapis.com");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/rooms`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("orderBy")).toBe("priority desc");
    expect(url.searchParams.getAll("mask.fieldPaths")).toEqual(["title", "author"]);
    expect(url.searchParams.get("showMissing")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("runQuery posts a JSON body with the right content type", async () => {
    const { fetch, calls } = mockFetch(() => json([{ document: { name: `${PARENT}/rooms/r1` } }]));
    const client = createClient({ fetch });
    const body = { structuredQuery: { from: [{ collectionId: "rooms" }] } };
    await client.runQuery(PARENT, body, { prettyPrint: false, key: "api-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}:runQuery`);
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("getIndex sends array query params repeated and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/databases/(default)/indexes/i1" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/firestore/" });
    const index = await client.getIndex("projects/demo/databases/(default)/indexes/i1", {
      maskFieldPaths: ["state", "fields"],
      readTime: "2024-01-01T00:00:00Z",
    });
    expect(index.name).toBe("projects/demo/databases/(default)/indexes/i1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/firestore/v1beta1/projects/demo/databases/(default)/indexes/i1");
    expect(url.searchParams.getAll("mask.fieldPaths")).toEqual(["state", "fields"]);
    expect(url.searchParams.get("readTime")).toBe("2024-01-01T00:00:00Z");
  });

  test("encodes multi-segment values of single-segment params and rejects empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.createDocument(PARENT, "rooms/team", { fields: {} });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/rooms%2Fteam`);
    await expect(client.createDocument(PARENT, "", {})).rejects.toThrow("Empty path parameter: collectionId");
  });

  test("rejects traversal segments in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getIndex("projects/demo/databases/../secrets")).rejects.toThrow("Invalid path segment");
    expect(calls).toHaveLength(0);
  });

  test("patchDocument forwards preconditions and update masks", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: `${PARENT}/rooms/r1` }));
    const client = new OrchidClient({ fetch });
    await client.patchDocument(`${PARENT}/rooms/r1`, { fields: { title: { stringValue: "hi" } } }, {
      currentDocumentExists: true,
      updateMaskFieldPaths: ["title"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("currentDocument.exists")).toBe("true");
    expect(url.searchParams.getAll("updateMask.fieldPaths")).toEqual(["title"]);
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.commit(DB, undefined, { key: "", callback: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ transaction: "abc" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.beginTransaction(DB)).resolves.toEqual({ transaction: "abc" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.runQuery(PARENT, {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400, message: "bad request" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteIndex("projects/demo/databases/(default)/indexes/i1")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.batchGetDocuments(DB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.write(DB, undefined, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/{name}")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listIndexes(DB)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("run_query handler validates input and calls the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json([{ document: {} }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "run_query");
    if (!tool) {
      throw new Error("run_query tool missing");
    }
    const invalid = await tool.handler({ parent: PARENT, body: { structuredQuery: {} }, pageSize: 2 });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({ parent: PARENT, body: { structuredQuery: { from: [{ collectionId: "rooms" }] } } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("[{\"document\":{}}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${PARENT}:runQuery`);
  });

  test("list_documents handler forwards masks and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ documents: [], nextPageToken: "" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_documents", {
      parent: PARENT,
      collectionId: "rooms",
      pageSize: 10,
      maskFieldPaths: ["title"],
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.getAll("mask.fieldPaths")).toEqual(["title"]);
  });

  test("delete_index handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("delete_index", { name: "projects/demo/databases/(default)/indexes/i1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("rejects traversal segments in resource names before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("export_documents", { name: "projects/demo/databases/../secrets" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
