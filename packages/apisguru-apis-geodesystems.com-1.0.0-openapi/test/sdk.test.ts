import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { ENDPOINT_BY_KEY } from "../src/endpoints";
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

const SEARCH = "/repository/search/type/any";
const EXTRACT = "/repository/entry/show";

describe("SDK endpoint manifest", () => {
  test("covers every operation with unique keys and operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(241);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(ENDPOINT_BY_KEY.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("declares the documented operations and their query parameters", () => {
    const search = ENDPOINT_BY_KEY.get(`GET ${SEARCH}`);
    expect(search?.operationId).toBe("search_any");
    expect(search?.params).toContain("text");
    expect(search?.params).toContain("maxlongitude");
    expect(search?.required).toEqual([]);

    const extract = ENDPOINT_BY_KEY.get(`GET ${EXTRACT}`);
    expect(extract?.operationId).toBe("media_tabular_extractsheet");
    expect(extract?.required).toEqual(["output", "entryid"]);
  });
});

describe("OrchidClient", () => {
  test("call issues a GET request with encoded query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const body = await client.call("GET", SEARCH, { text: "boulder crime", max: 10 });
    expect(body).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://geodesystems.com");
    expect(url.pathname).toBe(SEARCH);
    expect(url.searchParams.get("text")).toBe("boulder crime");
    expect(url.searchParams.get("max")).toBe("10");
  });

  test("omits undefined and empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("GET", SEARCH, { text: "", name: undefined, skip: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.entries()]).toEqual([["skip", "0"]]);
  });

  test("rejects unknown endpoints and unsupported parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("GET", "/nope", {})).rejects.toThrow("Unknown endpoint");
    await expect(client.call("GET", SEARCH, { bogus: 1 })).rejects.toThrow('Unsupported parameter "bogus"');
    expect(calls).toHaveLength(0);
  });

  test("enforces required parameters of the extract sheet operation", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("GET", EXTRACT, { output: "media_tabular_extractsheet" })).rejects.toThrow(
      'Missing required parameter "entryid"'
    );
    await client.call("GET", EXTRACT, { output: "media_tabular_extractsheet", entryid: "42", arg1: "sheet1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("entryid")).toBe("42");
    expect(url.searchParams.get("arg1")).toBe("sheet1");
  });

  test("honours a custom base URL and preserves the path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.call("GET", SEARCH, { text: "jazz" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api${SEARCH}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ hits: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", SEARCH, {})).resolves.toEqual({ hits: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", SEARCH, {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", SEARCH, {})).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", SEARCH, {})).rejects.toThrow("Malformed JSON response");
  });

  test("returns the raw status and body via callRaw", async () => {
    const { fetch } = mockFetch(() => json({ entries: [] }, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.callRaw("GET", SEARCH, {});
    expect(result.status).toBe(200);
    expect(result.body).toEqual({ entries: [] });
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("GET", SEARCH, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SEARCH)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.call("GET", SEARCH, {})).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("search_any handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ entries: [{ title: "Boulder" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_any", { text: "boulder", max: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"entries":[{"title":"Boulder"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("text")).toBe("boulder");
  });

  test("media_tabular_extractsheet validates its required parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ sheet: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "media_tabular_extractsheet");
    if (!tool) {
      throw new Error("media_tabular_extractsheet tool missing");
    }
    const invalid = await tool.handler({ output: "media_tabular_extractsheet" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await tool.handler({ output: "media_tabular_extractsheet", entryid: "abc" });
    expect(ok.isError).toBeUndefined();
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_any", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-geodesystems.com-1.0.0-openapi");
  });
});
