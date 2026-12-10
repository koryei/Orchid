import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const BASE = "https://developers.apideck.com";

function envelope<T>(data: T, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { status_code: 200, status: "OK", data, ...extra };
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain("GET /ecosystems/{ecosystem_id}");
    expect(keys).toContain("GET /ecosystems/{ecosystem_id}/listings/{id}");
    expect(keys).toContain("GET /ecosystems/{ecosystem_id}/products/{id}/listings");
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEcosystem fetches the ecosystem path and decodes the envelope", async () => {
    const payload = envelope({ id: "1", name: "Main", slug: "main", is_published: true });
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getEcosystem("main");
    expect(result.data.slug).toBe("main");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/ecosystems/main`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listCategories serializes cursor and limit query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope([])));
    const client = createClient({ fetch });
    await client.listCategories("main", { cursor: "em9oby1jcm06", limit: 25 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ecosystems/main/categories");
    expect(url.searchParams.get("cursor")).toBe("em9oby1jcm06");
    expect(url.searchParams.get("limit")).toBe("25");
  });

  test("omits empty query params and interpolates path params with encoding", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ id: "a/b", name: "N", slug: "s", visible: true })));
    const client = new OrchidClient({ fetch });
    await client.listCollections("main", { cursor: null, limit: undefined });
    expect(calls[0]?.url).toBe(`${BASE}/ecosystems/main/collections`);
    const second = await client.getCollection("main", "a/b");
    expect(second.data.slug).toBe("s");
    expect(calls[1]?.url).toBe(`${BASE}/ecosystems/main/collections/a%2Fb`);
  });

  test("listListings forwards the external_id filter", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope([{ id: "1", name: "L", slug: "l" }])));
    const client = new OrchidClient({ fetch });
    const result = await client.listListings("main", { external_id: "ext-42", limit: 10 });
    expect(result.data).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ecosystems/main/listings");
    expect(url.searchParams.get("external_id")).toBe("ext-42");
  });

  test("nested resource endpoints target the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope([])));
    const client = new OrchidClient({ fetch });
    await client.listCategoryListings("main", "cat-1");
    await client.listCollectionListings("main", "col-1", { limit: 5 });
    await client.listProductListings("main", "prod-1");
    expect(calls[0]?.url).toBe(`${BASE}/ecosystems/main/categories/cat-1/listings`);
    expect(calls[1]?.url).toBe(`${BASE}/ecosystems/main/collections/col-1/listings?limit=5`);
    expect(calls[2]?.url).toBe(`${BASE}/ecosystems/main/products/prod-1/listings`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(envelope([]))
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProducts("main")).resolves.toEqual(envelope([]) as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 502/503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json({ message: "down" }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getListing("main", "1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCategory("main", "missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProduct("main", "1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEcosystem("main", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/ecosystems/main")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json(envelope([]))).fetch,
      headers: { "X-Test": "a\r\nb" },
    });
    await expect(injected.listProducts("main")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  test("get_ecosystem handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ id: "1", name: "Main", slug: "main", is_published: true })));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "get_ecosystem");
    if (!entry) {
      throw new Error("get_ecosystem tool missing");
    }
    const result = await entry.handler({ ecosystem_id: "main" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"slug\":\"main\"");
    expect(calls[0]?.url).toBe(`${BASE}/ecosystems/main`);
  });

  test("list_listings handler forwards paging and the external_id filter", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope([])));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_listings", { ecosystem_id: "main", external_id: "ext-1", limit: 5 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("external_id")).toBe("ext-1");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_category", { ecosystem_id: "", id: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_category", { ecosystem_id: "main", id: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(envelope([]))).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
