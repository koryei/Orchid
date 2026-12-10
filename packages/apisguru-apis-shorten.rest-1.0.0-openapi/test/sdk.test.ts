import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
      "DELETE /aliases",
      "GET /aliases",
      "POST /aliases",
      "PUT /aliases",
      "GET /aliases/all",
      "GET /clicks",
      "POST /clicks/pg",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAlias sends alias query params and the x-api-key header", async () => {
    const payload = { name: "aBcDe012", domainName: "short.fyi", destinations: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const alias = await client.getAlias({ aliasName: "aBcDe012" });
    expect(alias).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.shorten.rest");
    expect(url.pathname).toBe("/aliases");
    expect(url.searchParams.get("aliasName")).toBe("aBcDe012");
    expect(url.searchParams.has("domainName")).toBe(false);
  });

  test("createAlias posts a JSON body and returns the short URL", async () => {
    const payload = {
      aliasName: "promo",
      domainName: "your.domain.com",
      shortUrl: "https://your.domain.com/promo",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const created = await client.createAlias(
      { domainName: "your.domain.com", aliasName: "promo" },
      { destinations: [{ url: "https://example.com", country: "US" }] }
    );
    expect(created.shortUrl).toBe("https://your.domain.com/promo");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      destinations: [{ url: "https://example.com", country: "US" }],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("aliasName")).toBe("promo");
    expect(url.searchParams.get("domainName")).toBe("your.domain.com");
  });

  test("updateAlias PUTs to /aliases and tolerates an empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.updateAlias({ aliasName: "aBcDe012" }, { snippets: [{ id: "ga" }] })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("aliasName")).toBe("aBcDe012");
  });

  test("deleteAlias issues a DELETE with domainName", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteAlias({ aliasName: "aBcDe012", domainName: "your.domain.com" });
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/aliases");
    expect(url.searchParams.get("domainName")).toBe("your.domain.com");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("getAliases forwards limit and continueFrom to /aliases/all", async () => {
    const payload = { aliases: ["a", "b"], lastId: "1588788835614657618" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getAliases({ continueFrom: "42", limit: 100 });
    expect(result.lastId).toBe("1588788835614657618");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/aliases/all");
    expect(url.searchParams.get("limit")).toBe("100");
    expect(url.searchParams.get("continueFrom")).toBe("42");
  });

  test("getClicks and getStatistics hit the click endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ clicks: [{ alias: "a" }], lastId: "9" })
        : json({ id: 1, alias: "a", accountId: "acc" })
    );
    const client = new OrchidClient({ fetch });
    const clicks = await client.getClicks({ limit: 10 });
    expect(clicks.clicks?.[0]?.alias).toBe("a");
    const stats = await client.getStatistics({ domain: "short.fyi", lastId: 100 });
    expect(stats.accountId).toBe("acc");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/clicks/pg");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ domain: "short.fyi", lastId: 100 });
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ aliases: [] }));
    const client = new OrchidClient({ fetch });
    await client.getAliases({ domainName: undefined, continueFrom: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ aliases: ["a"] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAliases()).resolves.toEqual({ aliases: ["a"] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getClicks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAlias({ aliasName: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getClicks()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getClicks({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/aliases")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getClicks()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /aliases",
      "POST /aliases",
      "PUT /aliases",
      "DELETE /aliases",
      "GET /aliases/all",
      "GET /clicks",
      "POST /clicks/pg",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_alias handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ aliasName: "promo", domainName: "short.fyi", shortUrl: "https://short.fyi/promo" })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_alias");
    if (!tool) {
      throw new Error("create_alias tool missing");
    }
    const result = await tool.handler({
      aliasName: "promo",
      body: { destinations: [{ url: "https://example.com" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      aliasName: "promo",
      domainName: "short.fyi",
      shortUrl: "https://short.fyi/promo",
    });
    expect(calls[0]?.method).toBe("POST");
  });

  test("get_clicks handler validates input and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ clicks: [], lastId: "5" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_clicks", { limit: "ten" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_clicks", { limit: 10, continueFrom: "5" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("continueFrom")).toBe("5");
  });

  test("get_statistics handler posts the filter body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, domain: "short.fyi" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_statistics", { domain: "short.fyi", lastId: 100 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ domain: "short.fyi", lastId: 100 });
  });

  test("get_alias handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_alias", { aliasName: "aBcDe012" });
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

describe("update_alias schema", () => {
  test("requires aliasName because PUT has no @rnd default", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("update_alias", { body: { snippets: [{ id: "ga" }] } });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("update_alias", {
      aliasName: "aBcDe012",
      body: { snippets: [{ id: "ga" }] },
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("aliasName")).toBe("aBcDe012");
  });
});
