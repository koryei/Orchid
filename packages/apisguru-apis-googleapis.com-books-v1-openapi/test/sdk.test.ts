import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  ValidationError,
  createClient,
  operationParts,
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
  test("covers every OpenAPI operation exactly once", () => {
    const specKeys = [
      "POST /books/v1/cloudloading/addBook",
      "POST /books/v1/cloudloading/deleteBook",
      "POST /books/v1/cloudloading/updateBook",
      "GET /books/v1/dictionary/listOfflineMetadata",
      "GET /books/v1/familysharing/getFamilyInfo",
      "POST /books/v1/familysharing/share",
      "POST /books/v1/familysharing/unshare",
      "GET /books/v1/myconfig/getUserSettings",
      "POST /books/v1/myconfig/releaseDownloadAccess",
      "POST /books/v1/myconfig/requestAccess",
      "POST /books/v1/myconfig/syncVolumeLicenses",
      "POST /books/v1/myconfig/updateUserSettings",
      "GET /books/v1/mylibrary/annotations",
      "POST /books/v1/mylibrary/annotations",
      "POST /books/v1/mylibrary/annotations/summary",
      "DELETE /books/v1/mylibrary/annotations/{annotationId}",
      "PUT /books/v1/mylibrary/annotations/{annotationId}",
      "GET /books/v1/mylibrary/bookshelves",
      "GET /books/v1/mylibrary/bookshelves/{shelf}",
      "POST /books/v1/mylibrary/bookshelves/{shelf}/addVolume",
      "POST /books/v1/mylibrary/bookshelves/{shelf}/clearVolumes",
      "POST /books/v1/mylibrary/bookshelves/{shelf}/moveVolume",
      "POST /books/v1/mylibrary/bookshelves/{shelf}/removeVolume",
      "GET /books/v1/mylibrary/bookshelves/{shelf}/volumes",
      "GET /books/v1/mylibrary/readingpositions/{volumeId}",
      "POST /books/v1/mylibrary/readingpositions/{volumeId}/setPosition",
      "GET /books/v1/notification/get",
      "GET /books/v1/onboarding/listCategories",
      "GET /books/v1/onboarding/listCategoryVolumes",
      "GET /books/v1/personalizedstream/get",
      "POST /books/v1/promooffer/accept",
      "POST /books/v1/promooffer/dismiss",
      "GET /books/v1/promooffer/get",
      "GET /books/v1/series/get",
      "GET /books/v1/series/membership/get",
      "GET /books/v1/users/{userId}/bookshelves",
      "GET /books/v1/users/{userId}/bookshelves/{shelf}",
      "GET /books/v1/users/{userId}/bookshelves/{shelf}/volumes",
      "GET /books/v1/volumes",
      "GET /books/v1/volumes/mybooks",
      "GET /books/v1/volumes/recommended",
      "POST /books/v1/volumes/recommended/rate",
      "GET /books/v1/volumes/useruploaded",
      "GET /books/v1/volumes/{volumeId}",
      "GET /books/v1/volumes/{volumeId}/associated",
      "GET /books/v1/volumes/{volumeId}/layers/{layerId}",
      "GET /books/v1/volumes/{volumeId}/layers/{layerId}/annotations/{annotationId}",
      "GET /books/v1/volumes/{volumeId}/layers/{layerId}/data",
      "GET /books/v1/volumes/{volumeId}/layers/{layerId}/data/{annotationDataId}",
      "GET /books/v1/volumes/{volumeId}/layersummary",
      "GET /books/v1/volumes/{volumeId}/layersummary/{summaryId}",
    ];
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(actual).toEqual(specKeys);
    expect(new Set(actual).size).toBe(actual.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(Object.keys(OPERATIONS)).toHaveLength(specKeys.length);
  });
});

describe("OrchidClient", () => {
  test("GET volumes.list sends the required q parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "books#volumes", items: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("books.volumes.list", { query: { q: "dune" } });
    expect(result).toEqual({ kind: "books#volumes", items: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://books.googleapis.com");
    expect(url.pathname).toBe("/books/v1/volumes");
    expect(url.searchParams.get("q")).toBe("dune");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("GET volumes.get encodes path params and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.call("books.volumes.get", {
      pathParams: { volumeId: "abc/def" },
      query: { projection: "FULL" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/books/v1/volumes/abc%2Fdef");
    expect(url.searchParams.get("projection")).toBe("FULL");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("POST operations with a body serialise JSON and set Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a1" }));
    const client = new OrchidClient({ fetch });
    const payload = { selectedText: "hello" };
    await client.call("books.mylibrary.annotations.insert", {
      query: { source: "test" },
      body: payload,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
  });

  test("array query values are appended one entry per element", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "books#series" }));
    const client = new OrchidClient({ fetch });
    await client.call("books.series.get", { query: { series_id: ["s1", "s2"] } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("series_id")).toEqual(["s1", "s2"]);
  });

  test("bearer tokens are sent through the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "books#bookshelves" }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    await client.call("books.mylibrary.bookshelves.list", { query: { source: "android" } });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("CRLF sequences in header values are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.call("books.onboarding.listCategories", {})).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("required parameters are validated before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("books.volumes.list", {})).rejects.toBeInstanceOf(ValidationError);
    await expect(
      client.call("books.volumes.list", { query: { q: "dune", unknown: "x" } })
    ).rejects.toThrow('Unknown parameter "unknown"');
    await expect(
      client.call("books.cloudloading.updateBook", {})
    ).rejects.toThrow("Missing request body");
    expect(calls).toHaveLength(0);
  });

  test("path placeholders without values are rejected", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/books/v1/volumes/{volumeId}")).toThrow(
      'Missing path parameter "volumeId"'
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("books.onboarding.listCategories", {})).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("books.promooffer.get", {}).catch((err: unknown) => err);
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
    await expect(client.call("books.volumes.recommended.list", {})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("books.notification.get", { query: { notification_id: "n" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("books.familysharing.getFamilyInfo", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/books/v1/volumes")).toThrow("Unsupported protocol");
  });

  test("operationParts normalises absent descriptor keys", () => {
    const parts = operationParts({ method: "GET", path: "/x", summary: "s" });
    expect(parts.pathParams).toEqual({});
    expect(parts.queryParams).toEqual({});
    expect(parts.body).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("required parameters appear as required in the Zod schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "books.volumes.list");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ q: "dune", maxResults: 10 }).success).toBe(true);
  });

  test("volumes_get handler executes the SDK call with encoded paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "vol-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "books_volumes_get");
    if (!tool) {
      throw new Error("books_volumes_get tool missing");
    }
    const result = await tool.handler({ volumeId: "vol-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"vol-1"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/books/v1/volumes/vol-1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("books_volumes_list", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("books_volumes_list", { q: "dune" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("request bodies are forwarded from the body field", async () => {
    const { fetch, calls } = mockFetch(() => json({ volumeId: "v1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("books_cloudloading_update_book", {
      body: { volumeId: "v1", title: "T" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toBe('{"volumeId":"v1","title":"T"}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
