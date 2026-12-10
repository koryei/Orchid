import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /records.{format}",
      "GET /records/{record_id}.{format}",
      "GET /records/{record_id}/more_like_this.{format}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchRecords expands repeated filters and facets", async () => {
    const payload = { page: 1, per_page: 20, result_count: 1, records: [{ id: 1 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchRecords({
      text: "moustache",
      category: ["Images", "Audio"],
      title: ["Pukeko"],
      without: { primary_collection: "Papers Past" },
      or: { subject: ["cat", "cats"] },
      facets: ["category", "year"],
      page: 2,
      perPage: 50,
      sort: "date",
      direction: "desc",
      hasLatLng: true,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe("https://api.digitalnz.org/v3/records.json");
    expect(url.searchParams.getAll("and[category][]")).toEqual(["Images", "Audio"]);
    expect(url.searchParams.get("and[title][]")).toBe("Pukeko");
    expect(url.searchParams.get("without[primary_collection]")).toBe("Papers Past");
    expect(url.searchParams.getAll("and[or][subject][]")).toEqual(["cat", "cats"]);
    expect(url.searchParams.get("facets")).toBe("category,year");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("50");
    expect(url.searchParams.get("and[has_lat_lng]")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("application/json");
  });

  test("sends the API key as the Authentication-Token header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1788754, title: "Election night crowd" }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const record = await client.getRecord(1788754);
    expect(record.title).toBe("Election night crowd");
    expect(calls[0]?.headers.get("Authentication-Token")).toBe("secret-key");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/records/1788754.json");
  });

  test("getRecord honours the xml format and fields whitelist", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response("<hash><id>1</id></hash>", { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const body = await client.getRecord("abc", { format: "xml", fields: "id,title", apiKey: "k" });
    expect(body as unknown).toBe("<hash><id>1</id></hash>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/records/abc.xml");
    expect(url.searchParams.get("fields")).toBe("id,title");
    expect(url.searchParams.get("api_key")).toBe("k");
  });

  test("moreLikeThis forwards mlt_fields and filtering", async () => {
    const payload = { page: 1, per_page: 5, result_count: 3, records: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.moreLikeThis(35806021, {
      mltFields: "title,subject",
      filtering: "and[category]=Images",
    });
    expect(result.result_count).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/records/35806021/more_like_this.json");
    expect(url.searchParams.get("mlt_fields")).toBe("title,subject");
    expect(url.searchParams.get("filtering")).toBe("and[category]=Images");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ records: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchRecords({ text: "", facets: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: "slow down" }, 429, { "Retry-After": "0" }) : json({ records: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchRecords({ text: "kiwi" })).resolves.toEqual({ records: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the DigitalNZ error envelope", async () => {
    const { fetch } = mockFetch(() => json({ errors: "Invalid API Key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getRecord(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ errors: "Invalid API Key" });
    }
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: ["No field configured"] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchRecords()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchRecords()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchRecords({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/records.json")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.searchRecords()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /records.{format}",
      "GET /records/{record_id}.{format}",
      "GET /records/{record_id}/more_like_this.{format}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_records handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ result_count: 0, records: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_records");
    if (!tool) {
      throw new Error("search_records tool missing");
    }
    const result = await tool.handler({ text: "kiwi", perPage: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"result_count":0,"records":[]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("per_page")).toBe("10");
  });

  test("get_record validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: "Record with ID 9 was not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_record", { recordId: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("get_record", { recordId: 9 });
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("more_like_this forwards mlt fields and filtering", async () => {
    const { fetch, calls } = mockFetch(() => json({ result_count: 1, records: [{ id: 2 }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("more_like_this", {
      recordId: 42,
      mltFields: "title",
      filtering: "and[collection]=Puke Ariki",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/records/42/more_like_this.json");
    expect(url.searchParams.get("mlt_fields")).toBe("title");
    expect(url.searchParams.get("filtering")).toBe("and[collection]=Puke Ariki");
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(server.listTools().map((entry) => entry.name)).toEqual([
      "search_records",
      "get_record",
      "more_like_this",
    ]);
  });
});
