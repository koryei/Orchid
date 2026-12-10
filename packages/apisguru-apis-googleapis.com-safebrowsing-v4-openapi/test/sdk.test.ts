import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
      "GET /v4/encodedFullHashes/{encodedRequest}",
      "GET /v4/encodedUpdates/{encodedRequest}",
      "POST /v4/fullHashes:find",
      "POST /v4/threatHits",
      "POST /v4/threatListUpdates:fetch",
      "GET /v4/threatLists",
      "POST /v4/threatMatches:find",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listThreatLists hits the default base URL with common query params", async () => {
    const payload = { threatLists: [{ platformType: "ANY_PLATFORM", threatEntryType: "URL", threatType: "MALWARE" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listThreatLists({ key: "k-1", prettyPrint: true });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://safebrowsing.googleapis.com");
    expect(url.pathname).toBe("/v4/threatLists");
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("encodedFullHashes encodes the path parameter and forwards client metadata", async () => {
    const { fetch, calls } = mockFetch(() => json({ matches: [], minimumWaitDuration: "1s" }));
    const client = createClient({ fetch });
    const result = await client.encodedFullHashes({
      encodedRequest: "abc/def+ghi=",
      clientId: "orchid",
      clientVersion: "1.0.0",
      accessToken: "tok",
    });
    expect(result.minimumWaitDuration).toBe("1s");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/encodedFullHashes/abc%2Fdef%2Bghi%3D");
    expect(url.searchParams.get("clientId")).toBe("orchid");
    expect(url.searchParams.get("clientVersion")).toBe("1.0.0");
    expect(url.searchParams.get("access_token")).toBe("tok");
  });

  test("encodedUpdates returns the update response payload", async () => {
    const payload = { listUpdateResponses: [{ responseType: "FULL_UPDATE" }], minimumWaitDuration: "2s" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.encodedUpdates({ encodedRequest: "payload" });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v4/encodedUpdates/payload");
  });

  test("findFullHashes posts the JSON body with content type", async () => {
    const payload = { matches: [{ threatType: "MALWARE" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const body = { client: { clientId: "orchid" }, threatInfo: { threatTypes: ["MALWARE"] } };
    const result = await client.findFullHashes(body, { key: "k" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k");
  });

  test("createThreatHit posts to /v4/threatHits", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.createThreatHit({ threatType: "MALWARE", entry: { url: "http://evil.test" } });
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/threatHits");
    expect(calls[0]?.method).toBe("POST");
  });

  test("fetchThreatListUpdates and findThreatMatches use their canonical paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.fetchThreatListUpdates({ listUpdateRequests: [] });
    await client.findThreatMatches({ threatInfo: { threatEntries: [{ url: "http://x.test" }] } });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual(["/v4/threatListUpdates:fetch", "/v4/threatMatches:find"]);
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listThreatLists({ key: "", callback: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ threatLists: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listThreatLists()).resolves.toEqual({ threatLists: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listThreatLists().catch((err: unknown) => err);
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
    await expect(client.findFullHashes({})).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listThreatLists()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listThreatLists({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v4/threatLists")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listThreatLists()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v4/encodedFullHashes/{encodedRequest}",
      "GET /v4/encodedUpdates/{encodedRequest}",
      "POST /v4/fullHashes:find",
      "POST /v4/threatHits",
      "POST /v4/threatListUpdates:fetch",
      "GET /v4/threatLists",
      "POST /v4/threatMatches:find",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("threat_lists_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ threatLists: [{ threatType: "MALWARE" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "threat_lists_list");
    if (!tool) {
      throw new Error("threat_lists_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"threatLists\":[{\"threatType\":\"MALWARE\"}]}");
  });

  test("full_hashes_find handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ matches: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("full_hashes_find", { body: "not-an-object" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("full_hashes_find", { body: { threatInfo: { threatTypes: ["MALWARE"] } } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ threatInfo: { threatTypes: ["MALWARE"] } });
  });

  test("encoded_full_hashes_get handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("encoded_full_hashes_get", { encodedRequest: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
