import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /domains/search",
      "GET /domains/tld/{zone_id}",
      "GET /domains/tld/{zone_id}/download",
      "GET /domains/tld/{zone_id}/search",
      "GET /domains/updates/added",
      "GET /domains/updates/added/download",
      "GET /domains/updates/deleted",
      "GET /domains/updates/deleted/download",
      "GET /domains/updates/list",
      "GET /info/api",
      "GET /info/stat/",
      "GET /info/stat/{zone}",
      "GET /info/tld/",
      "GET /info/tld/{zone}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchDomains forwards every filter and the client API key", async () => {
    const payload = { time: "0.01", total: 1, next_page: "2", domains: [{ domain: "example.com" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.searchDomains({
      domain: "example",
      zone: "com",
      country: "US",
      isDead: true,
      limit: 25,
      page: "3",
      date: "2023-01-31",
      A: "10.0.0.1",
      NS: "ns1",
      CNAME: "cname",
      MX: "mx",
      TXT: "txt",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.domainsdb.info");
    expect(url.pathname).toBe("/v1/domains/search");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(url.searchParams.get("domain")).toBe("example");
    expect(url.searchParams.get("zone")).toBe("com");
    expect(url.searchParams.get("country")).toBe("US");
    expect(url.searchParams.get("isDead")).toBe("true");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("date")).toBe("2023-01-31");
    expect(url.searchParams.get("A")).toBe("10.0.0.1");
    expect(url.searchParams.get("NS")).toBe("ns1");
    expect(url.searchParams.get("CNAME")).toBe("cname");
    expect(url.searchParams.get("MX")).toBe("mx");
    expect(url.searchParams.get("TXT")).toBe("txt");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ time: "0.1", domains: [] }));
    const client = new OrchidClient({ fetch });
    await client.getTldDomainItem("co.uk", { limit: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/domains/tld/co.uk");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("api_key")).toBeNull();
  });

  test("rejects unsafe path parameters before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.getStatisticsItem("../admin")).toThrow("Unsafe path parameter");
    expect(() => client.getTldItem("")).toThrow("Path parameter must not be empty");
    expect(calls).toHaveLength(0);
  });

  test("download endpoints return raw text bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response("com,example.com\n", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const dump = await client.downloadTldDataset("com", { date: "2023-01-31" });
    expect(dump).toBe("com,example.com\n");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/domains/tld/com/download");
  });

  test("info endpoints decode typed payloads", async () => {
    const stats = { time: "0.2", statistics: [{ date: "2023-01-31", dec: 1, inc: 2, total: 3, zone: "com" }] };
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/info/stat/")) return json([stats]);
      if (url.pathname.endsWith("/info/tld/")) return json([{ zone: "com", type: "generic" }]);
      if (url.pathname.endsWith("/info/api")) return json({ success: "true", license: "open" });
      return json(stats);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.getStatisticsCollection({ limit: 1 })).toEqual([stats]);
    expect(await client.getTldCollection()).toEqual([{ zone: "com", type: "generic" }]);
    expect(await client.getApiInfo()).toEqual({ success: "true", license: "open" });
    expect(await client.getStatisticsItem("com")).toEqual(stats);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/info/stat/",
      "/v1/info/tld/",
      "/v1/info/api",
      "/v1/info/stat/com",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const payload = { time: "0.3", domains: [{ domain: "new.com" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAddedDomains()).resolves.toEqual(payload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDeletedDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listUpdates()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTldCollection()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listUpdates({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/info/api")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getApiInfo()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_domains handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ time: "0.1", domains: [{ domain: "example.com" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_domains");
    if (!tool) {
      throw new Error("search_domains tool missing");
    }
    const result = await tool.handler({ domain: "example", limit: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"time":"0.1","domains":[{"domain":"example.com"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("domain")).toBe("example");
  });

  test("path-parameter tools forward the zone and validate input", async () => {
    const { fetch, calls } = mockFetch(() => json({ zone: "com", type: "generic" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("get_tld_item", { zone: "com", limit: 2 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/info/tld/com");
    const invalid = await server.callTool("get_tld_item", { zone: "../etc" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_updates", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
