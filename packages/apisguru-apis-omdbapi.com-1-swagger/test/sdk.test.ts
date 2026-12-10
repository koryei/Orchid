import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CombinedResult,
  type FetchLike,
} from "../src/client";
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

const inception: CombinedResult = {
  Response: "True",
  Title: "Inception",
  Year: "2010",
  imdbID: "tt1375666",
  Type: "movie",
  Plot: "A thief who steals corporate secrets through dream-sharing.",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("search hits the root path and decodes the combined result", async () => {
    const { fetch, calls } = mockFetch(() => json(inception));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.search({ t: "Inception" });
    expect(result).toEqual(inception);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.omdbapi.com");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("t")).toBe("Inception");
    expect(url.searchParams.get("apikey")).toBe("client-key");
    expect(url.searchParams.get("r")).toBe("json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("search forwards every optional filter as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Response: "True", Search: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.search({
      s: "star wars",
      y: 1977,
      type: "movie",
      plot: "full",
      tomatoes: true,
      r: "xml",
      v: 1,
      page: 2,
      callback: "cb",
      apikey: "call-key",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.searchParams.get("s")).toBe("star wars");
    expect(url.searchParams.get("y")).toBe("1977");
    expect(url.searchParams.get("type")).toBe("movie");
    expect(url.searchParams.get("plot")).toBe("full");
    expect(url.searchParams.get("tomatoes")).toBe("true");
    expect(url.searchParams.get("r")).toBe("xml");
    expect(url.searchParams.get("v")).toBe("1");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("apikey")).toBe("call-key");
  });

  test("search merges extra verbatim params and accepts an IMDb id lookup", async () => {
    const { fetch, calls } = mockFetch(() => json({ Response: "True", imdbID: "tt1375666" }));
    const client = new OrchidClient({ fetch });
    const result = await client.search({ i: "tt1375666", params: { season: 1 } });
    expect(result.imdbID).toBe("tt1375666");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("i")).toBe("tt1375666");
    expect(url.searchParams.get("season")).toBe("1");
    expect(url.searchParams.has("apikey")).toBe(false);
  });

  test("searchRaw returns the raw XML payload", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("<root response=\"True\" />", { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const text = await client.searchRaw({ t: "Inception" });
    expect(text).toBe("<root response=\"True\" />");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("r")).toBe("xml");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(inception)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.search({ t: "Inception" })).resolves.toEqual(inception);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.search({ t: "Inception" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Response: "False", Error: "Invalid API key!" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.search({ t: "Inception" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.search({ t: "Inception" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.search({ t: "Inception" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(inception));
    const injecting = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injecting.search({ t: "Inception" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("omdb_search handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(inception));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "omdb_search");
    if (!tool) {
      throw new Error("omdb_search tool missing");
    }
    const result = await tool.handler({ t: "Inception" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(inception));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("t")).toBe("Inception");
  });

  test("omdb_search handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Response: "False", Error: "Invalid API key!" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("omdb_search", { type: "documentary" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("omdb_search", { t: "Inception" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
