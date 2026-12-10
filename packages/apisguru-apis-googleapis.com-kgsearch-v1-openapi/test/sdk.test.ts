import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KnowledgeGraphClient,
  SDK_ENDPOINTS,
  createClient,
  toQueryEntries,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, searchEntitiesSchema } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const sampleResponse = {
  "@context": { "@vocab": "http://schema.org/" },
  "@type": "ItemList",
  itemListElement: [
    {
      "@type": "EntitySearchResult",
      result: { "@id": "kg:/m/05z1_", name: "Taylor Swift", "@type": ["Person"] },
      resultScore: 1234.5,
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/entities:search",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("kgsearch.entities.search");
  });
});

describe("KnowledgeGraphClient", () => {
  test("searchEntities hits /v1/entities:search with the query string", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new KnowledgeGraphClient({ fetch });
    const result = await client.searchEntities({ query: "Taylor Swift", limit: 3 });
    expect(result.itemListElement?.[0]?.resultScore).toBe(1234.5);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://kgsearch.googleapis.com");
    expect(url.pathname).toBe("/v1/entities:search");
    expect(url.searchParams.get("query")).toBe("Taylor Swift");
    expect(url.searchParams.get("limit")).toBe("3");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("repeats array parameters and skips empty values", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = createClient({ fetch });
    await client.searchEntities({
      ids: ["/m/01", "/m/02"],
      languages: ["en", "de"],
      types: ["Person", "Organization"],
      prefix: false,
      indent: undefined,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("ids")).toEqual(["/m/01", "/m/02"]);
    expect(url.searchParams.getAll("languages")).toEqual(["en", "de"]);
    expect(url.searchParams.getAll("types")).toEqual(["Person", "Organization"]);
    expect(url.searchParams.get("prefix")).toBe("false");
    expect(url.searchParams.has("indent")).toBe(false);
  });

  test("injects constructor api key and access token unless overridden", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new KnowledgeGraphClient({ fetch, apiKey: "key-1", accessToken: "tok-1" });
    await client.searchEntities({ query: "x" });
    await client.searchEntities({ query: "x", apiKey: "key-2" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.searchParams.get("key")).toBe("key-1");
    expect(first.searchParams.get("access_token")).toBe("tok-1");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("key")).toBe("key-2");
  });

  test("honours a custom base URL and keeps the origin", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new KnowledgeGraphClient({ fetch, baseUrl: "https://example.test/kg/" });
    await client.searchEntities({ query: "y" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/kg/v1/entities:search");
    expect(() =>
      new KnowledgeGraphClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/entities:search")
    ).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/{missing}")).toThrow("Missing required path parameter");
  });

  test("rejects path traversal and control characters in inputs", async () => {
    const client = new KnowledgeGraphClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1/{id}", { id: "../secret" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{id}", { id: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/x", {}, [["query", "bad\r\nvalue"]])).toThrow(
      "Invalid control character"
    );
    expect(toQueryEntries({ query: "ok", indent: undefined, limit: 0 })).toEqual([
      ["limit", 0],
      ["query", "ok"],
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" })
        : json(sampleResponse)
    );
    const client = new KnowledgeGraphClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.searchEntities({ query: "q" });
    expect(result["@type"]).toBe("ItemList");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new KnowledgeGraphClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchEntities({ query: "q" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
      expect(error.name).toBe("ApiError");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 403));
    const client = new KnowledgeGraphClient({ fetch, maxRetries: 3 });
    await expect(client.searchEntities({ query: "q" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KnowledgeGraphClient({ fetch, maxRetries: 0 });
    await expect(client.searchEntities({ query: "q" })).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new KnowledgeGraphClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.searchEntities({ query: "q" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new KnowledgeGraphClient({
      fetch: mockFetch(() => json(sampleResponse)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.searchEntities({ query: "q" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(searchEntitiesSchema.safeParse({ limit: 0 }).success).toBe(false);
    expect(searchEntitiesSchema.safeParse({ query: "ok" }).success).toBe(true);
  });

  test("search_entities handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const tools = createMcpTools(new KnowledgeGraphClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_entities");
    if (!tool) {
      throw new Error("search_entities tool missing");
    }
    const result = await tool.handler({ query: "Taylor Swift", languages: ["en"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleResponse);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("query")).toBe("Taylor Swift");
    expect(url.searchParams.getAll("languages")).toEqual(["en"]);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new KnowledgeGraphClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search_entities", { limit: "many" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("search_entities", { query: "x\r\ny" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("search_entities", { query: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new KnowledgeGraphClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-kgsearch-v1-openapi");
    expect(server.version).toBe("v1");
    expect(server.tools).toHaveLength(1);
  });
});
