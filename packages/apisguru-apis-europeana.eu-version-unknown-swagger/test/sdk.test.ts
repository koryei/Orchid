import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SearchRequest,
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

const recordEnvelope = { status: "200", viewName: "record", model: { title: "Jazz" } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /record/v2/opensearch.rss",
      "GET /record/v2/search.json",
      "POST /record/v2/search.json",
      "GET /record/v2/translateQuery.json",
      "GET /record/v2/{collectionId}/{recordId}.json",
      "GET /record/v2/{collectionId}/{recordId}.jsonld",
      "GET /record/v2/{collectionId}/{recordId}.rdf",
      "GET /record/v2/{collectionId}/{recordId}.schema.jsonld",
      "GET /record/v2/{collectionId}/{recordId}.ttl",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("openSearch returns raw RSS text and forwards search terms", async () => {
    const rss = "<rss><channel><title>europeana</title></channel></rss>";
    const { fetch, calls } = mockFetch(
      () => new Response(rss, { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.openSearch({ searchTerms: "jazz", count: 5, startIndex: 2 });
    expect(result).toBe(rss);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/record/v2/opensearch.rss");
    expect(url.searchParams.get("searchTerms")).toBe("jazz");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("startIndex")).toBe("2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
  });

  test("searchRecords forwards scalar and repeated query params", async () => {
    const { fetch, calls } = mockFetch(() => json(recordEnvelope));
    const client = createClient({ fetch });
    const result = await client.searchRecords({
      query: "painting",
      wskey: "secret",
      facet: ["LANGUAGE", "TYPE"],
      rows: 20,
      profile: "rich",
      thumbnail: true,
    });
    expect(result).toEqual(recordEnvelope as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/record/v2/search.json");
    expect(url.searchParams.get("query")).toBe("painting");
    expect(url.searchParams.get("wskey")).toBe("secret");
    expect(url.searchParams.getAll("facet")).toEqual(["LANGUAGE", "TYPE"]);
    expect(url.searchParams.get("rows")).toBe("20");
    expect(url.searchParams.get("thumbnail")).toBe("true");
  });

  test("searchRecordsPost sends a JSON body with the wskey query param", async () => {
    const { fetch, calls } = mockFetch(() => json(recordEnvelope, 201));
    const client = new OrchidClient({ fetch });
    const body: SearchRequest = { query: "claude monet", rows: 5, profile: ["rich"] };
    await client.searchRecordsPost({ wskey: "secret", body });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("wskey")).toBe("secret");
    expect(url.pathname).toBe("/record/v2/search.json");
  });

  test("translateQuery repeats languageCodes", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "200", model: { translated: "art" } }));
    const client = new OrchidClient({ fetch });
    await client.translateQuery({ term: "kunst", languageCodes: ["en", "fr"], wskey: "k" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/record/v2/translateQuery.json");
    expect(url.searchParams.getAll("languageCodes")).toEqual(["en", "fr"]);
    expect(url.searchParams.get("term")).toBe("kunst");
  });

  test("record endpoints encode path params and honour a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(recordEnvelope));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getSingleRecordJson(
      { collectionId: "90402", recordId: "item/1" },
      { wskey: "k", profile: "standard" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/record/v2/90402/item%2F1.json");
    expect(url.searchParams.get("wskey")).toBe("k");
    expect(url.searchParams.get("profile")).toBe("standard");
  });

  test("every single-record format endpoint hits its own path suffix", async () => {
    const { fetch, calls } = mockFetch(() => json(recordEnvelope));
    const client = new OrchidClient({ fetch });
    const path = { collectionId: "c", recordId: "r" };
    const params = { wskey: "k" };
    await client.getSingleRecordJsonLD(path, params);
    await client.getSingleRecordRDF(path, params);
    await client.getSingleRecordSchemaOrg(path, params);
    await client.getSingleRecordTurtle(path, params);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/record/v2/c/r.jsonld",
      "/record/v2/c/r.rdf",
      "/record/v2/c/r.schema.jsonld",
      "/record/v2/c/r.ttl",
    ]);
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(recordEnvelope));
    const client = new OrchidClient({ fetch });
    await client.searchRecords({ query: "jazz", wskey: "k", callback: undefined, sort: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["query", "wskey"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(recordEnvelope)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchRecords({ query: "jazz", wskey: "k" })).resolves.toEqual(
      recordEnvelope as never
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchRecords({ query: "jazz", wskey: "k" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchRecords({ query: "jazz", wskey: "bad" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchRecords({ query: "jazz", wskey: "k" })).rejects.toThrow(SyntaxError);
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
      client.searchRecords({ query: "jazz", wskey: "k" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/record/v2/search.json")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(recordEnvelope));
    const evilClient = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(evilClient.searchRecords({ query: "q", wskey: "k" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_records handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(recordEnvelope));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_records");
    if (!tool) {
      throw new Error("search_records tool missing");
    }
    const result = await tool.handler({ query: "jazz", wskey: "k", rows: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(recordEnvelope as never);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("rows")).toBe("3");
  });

  test("search_records_post handler validates the body schema", async () => {
    const { fetch, calls } = mockFetch(() => json(recordEnvelope, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_records_post", { wskey: "k", body: { rows: 2 } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("search_records_post", {
      wskey: "k",
      body: { query: "vermeer", rows: 2 },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: "vermeer", rows: 2 } as never);
  });

  test("get_single_record_turtle handler forwards path and query params", async () => {
    const { fetch, calls } = mockFetch(() => json(recordEnvelope));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_single_record_turtle", {
      collectionId: "2022702",
      recordId: "abc",
      wskey: "k",
      lang: "nl",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/record/v2/2022702/abc.ttl");
    expect(url.searchParams.get("lang")).toBe("nl");
  });

  test("open_search_rss handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("open_search_rss", { searchTerms: "jazz" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(recordEnvelope)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
