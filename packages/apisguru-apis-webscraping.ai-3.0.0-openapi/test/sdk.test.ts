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

function html(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/html" } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /account",
      "GET /html",
      "GET /selected",
      "GET /selected-multiple",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAccount decodes the quota payload and sends the client API key", async () => {
    const account = {
      remaining_api_calls: 200000,
      remaining_concurrency: 100,
      resets_at: 1617073667,
    };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await expect(client.getAccount()).resolves.toEqual(account);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://webscraping.ai");
    expect(url.pathname).toBe("/account");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json, text/html");
  });

  test("getHtml returns raw HTML and forwards every scrape parameter", async () => {
    const { fetch, calls } = mockFetch(() => html("<html><body>ok</body></html>"));
    const client = createClient({ fetch });
    const body = await client.getHtml({
      url: "https://example.com",
      headers: { Cookie: "session=some_id" },
      timeout: 10000,
      js: true,
      jsTimeout: 2000,
      proxy: "residential",
      country: "de",
      device: "mobile",
      errorOn404: true,
      errorOnRedirect: false,
      apiKey: "call-key",
    });
    expect(body).toBe("<html><body>ok</body></html>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/html");
    expect(url.searchParams.get("url")).toBe("https://example.com");
    expect(url.searchParams.get("headers")).toBe('{"Cookie":"session=some_id"}');
    expect(url.searchParams.get("timeout")).toBe("10000");
    expect(url.searchParams.get("js")).toBe("true");
    expect(url.searchParams.get("js_timeout")).toBe("2000");
    expect(url.searchParams.get("proxy")).toBe("residential");
    expect(url.searchParams.get("country")).toBe("de");
    expect(url.searchParams.get("device")).toBe("mobile");
    expect(url.searchParams.get("error_on_404")).toBe("true");
    expect(url.searchParams.get("error_on_redirect")).toBe("false");
    expect(url.searchParams.get("api_key")).toBe("call-key");
  });

  test("getSelected forwards the CSS selector", async () => {
    const { fetch, calls } = mockFetch(() => html("<h1>Example Domain</h1>"));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const selected = await client.getSelected({ url: "https://example.com", selector: "h1" });
    expect(selected).toBe("<h1>Example Domain</h1>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/selected");
    expect(url.searchParams.get("selector")).toBe("h1");
    expect(url.searchParams.get("url")).toBe("https://example.com");
  });

  test("getSelectedMultiple joins selectors and decodes a JSON array", async () => {
    const { fetch, calls } = mockFetch(() => json(["<a href='/test'>some link</a>", "Hello"]));
    const client = new OrchidClient({ fetch });
    const areas = await client.getSelectedMultiple({
      url: "https://example.com",
      selectors: ["a", "h1"],
    });
    expect(areas).toEqual(["<a href='/test'>some link</a>", "Hello"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/selected-multiple");
    expect(url.searchParams.get("selectors")).toBe("a,h1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "Too many concurrent requests" }, 429, { "Retry-After": "0" })
        : json({ remaining_api_calls: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccount()).resolves.toEqual({ remaining_api_calls: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 page errors and then surfaces ApiError when exhausted", async () => {
    const pageError = { status_code: 500, status_message: "Some website error" };
    const { fetch, calls } = mockFetch(() => json(pageError, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getHtml({ url: "https://example.com" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(pageError);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 wrong API key errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Wrong API key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAccount()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const brokenFetch: FetchLike = async () =>
      new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } });
    const broken = new OrchidClient({ fetch: brokenFetch, maxRetries: 0 });
    await expect(broken.getAccount()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccount({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/account")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" }, maxRetries: 0 });
    await expect(injected.getAccount()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /account", "GET /html", "GET /selected", "GET /selected-multiple"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ remaining_concurrency: 3 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_account");
    if (!tool) {
      throw new Error("get_account tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"remaining_concurrency":3}');
  });

  test("get_html handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Wrong API key" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_html", { url: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_html", { url: "https://example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("selected tools execute against the mock HTTP layer", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/selected" ? html("<h1>x</h1>") : json(["a", "b"])
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const single = await server.callTool("get_selected", {
      url: "https://example.com",
      selector: "h1",
    });
    expect(single.isError).toBeUndefined();
    expect(single.content[0]?.text).toBe("<h1>x</h1>");
    const multiple = await server.callTool("get_selected_multiple", {
      url: "https://example.com",
      selectors: ["a", "b"],
    });
    expect(multiple.isError).toBeUndefined();
    expect(multiple.content[0]?.text).toBe('["a","b"]');
    expect(calls).toHaveLength(2);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
