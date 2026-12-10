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
      "GET /v1/ping.json",
      "GET /v1/scrape_emails.json",
      "GET /v1/scrape_store_links.json",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("ping hits /v1/ping.json and decodes the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ pong: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.ping<{ pong: boolean }>();
    expect(result).toEqual({ pong: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://scrapewebsite.email/v1/ping.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("scrapeEmails forwards website and must_include query params", async () => {
    const body = { emails: ["hello@soundflair.com"] };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = createClient({ fetch });
    const result = await client.scrapeEmails({
      website: "www.soundflair.com",
      mustInclude: "about|contact",
    });
    expect(result).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/scrape_emails.json");
    expect(url.searchParams.get("website")).toBe("www.soundflair.com");
    expect(url.searchParams.get("must_include")).toBe("about|contact");
  });

  test("scrapeEmails omits must_include when it is not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ emails: [] }));
    const client = new OrchidClient({ fetch });
    await client.scrapeEmails({ website: "example.com" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("website")).toBe("example.com");
    expect(url.searchParams.has("must_include")).toBe(false);
  });

  test("scrapeStoreLinks targets a custom base URL and passes website", async () => {
    const { fetch, calls } = mockFetch(() => json({ ios: "https://apps.apple.com/x", google: null }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.scrapeStoreLinks({ website: "www.soundflair.com" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/scrape_store_links.json");
    expect(url.searchParams.get("website")).toBe("www.soundflair.com");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ pong: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ping()).resolves.toEqual({ pong: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ping().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.scrapeEmails({ website: "example.com" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.ping()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.ping({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/ping.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ pong: true }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.ping()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1/ping.json",
      "GET /v1/scrape_emails.json",
      "GET /v1/scrape_store_links.json",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ping handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ pong: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ping");
    if (!tool) {
      throw new Error("ping tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"pong":true}');
  });

  test("scrape_emails handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "rate limited" }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("scrape_emails", { website: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("scrape_emails", { website: "example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("scrape_store_links handler returns the SDK payload", async () => {
    const { fetch } = mockFetch(() =>
      json({ google: "https://play.google.com/store/apps/details?id=x" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("scrape_store_links", { website: "www.soundflair.com" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("play.google.com");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
