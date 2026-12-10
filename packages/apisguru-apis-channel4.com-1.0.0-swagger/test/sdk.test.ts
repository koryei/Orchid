import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const ATOM = '<?xml version="1.0"?><feed><title>Channel 4</title></feed>';

function atom(body: string = ATOM, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/atom+xml", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys.length).toBe(68);
    expect(new Set(keys).size).toBe(68);
    expect(keys).toContain("GET /{brand-web-safe-title}.atom");
    expect(keys).toContain("GET /tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom");
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("buildUrl fills path templates, appends query params and the API key", () => {
    const client = new OrchidClient({ apiKey: "secret" });
    const url = client.buildUrl("/categories/{category}/channel/{channel}/page-{pageno}.atom", {
      category: "comedy",
      channel: "e4",
      pageno: 3,
      platform: "ios",
    });
    expect(url.origin).toBe("http://channel4.com");
    expect(url.pathname).toBe("/pmlsd/categories/comedy/channel/e4/page-3.atom");
    expect(url.searchParams.get("platform")).toBe("ios");
    expect(url.searchParams.get("apikey")).toBe("secret");
    expect(url.searchParams.has("category")).toBe(false);
  });

  test("buildUrl rejects missing path params and unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/atoz/{start_letter}.atom", {})).toThrow("Missing path parameter");
    const bad = new OrchidClient({ baseUrl: "ftp://example.test/pmlsd" });
    expect(() => bad.buildUrl("/atoz.atom")).toThrow("Unsupported protocol");
  });

  test("request issues a GET with an Atom accept header", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const client = new OrchidClient({ fetch });
    const doc = await client.aToZ({ platform: "c4" });
    expect(doc.status).toBe(200);
    expect(doc.body).toBe(ATOM);
    expect(doc.contentType).toBe("application/atom+xml");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://channel4.com/pmlsd/atoz.atom?platform=c4");
    expect(calls[0]?.headers.get("Accept")).toContain("application/atom+xml");
  });

  test("typed helpers target their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const client = createClient({ fetch });
    await client.browseByDate({ yyyy: "2010", mm: "11", dd: "28" });
    await client.search({ q: "the it crowd" });
    await client.brandClip({ "brand-web-safe-title": "the-it-crowd", "clip-asset-id": "TCGS_CLIP_1" });
    await client.tvListingsChannel({ yyyy: "2010", mm: "11", dd: "28", channel: "4s" });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/pmlsd/4od/episode-list/date/2010/11/28.atom",
      "/pmlsd/search.atom",
      "/pmlsd/the-it-crowd/videos/TCGS_CLIP_1.atom",
      "/pmlsd/tv-listings/daily/2010/11/28/4s.atom",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("q")).toBe("the it crowd");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? atom("slow down", 429, { "Retry-After": "0" }) : atom()
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.comingSoon()).resolves.toMatchObject({ status: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => atom("down", 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.categories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => atom("bad key", 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.categories()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.aToZ({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => atom());
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.aToZ()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK call and return the Atom body", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "category_channel_page");
    if (!tool) {
      throw new Error("category_channel_page tool missing");
    }
    const result = await tool.handler({ category: "comedy", channel: "e4", pageno: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(ATOM);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pmlsd/categories/comedy/channel/e4/page-2.atom");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => atom("bad key", 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("a_to_z_letter", { start_letter: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("a_to_z_letter", { start_letter: "a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => atom()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-channel4.com-1.0.0-swagger");
  });
});
