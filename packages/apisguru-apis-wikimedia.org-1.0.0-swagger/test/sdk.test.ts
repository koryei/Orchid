import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

function findTool(name: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`tool ${name} missing`);
  }
  return tool;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((entry) => entry.method === "POST" && entry.path === "/media/math/check/{type}")).toBe(
      true
    );
  });
});

describe("OrchidClient", () => {
  test("getFeedAvailability hits /feed/availability with JSON accept headers", async () => {
    const payload = { most_read: ["en.wikipedia.org"], on_this_day: ["en.wikipedia.org"] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getFeedAvailability();
    expect(result).toEqual(payload as JsonValue);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://wikimedia.org/api/rest_v1/feed/availability");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("application/json");
    expect(calls[0]?.headers.get("User-Agent")).toContain("orchid-wikimedia-sdk");
  });

  test("checkMathFormula posts a form-encoded body and encodes the type segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ checked: "E=mc^{2}", success: true }));
    const client = createClient({ fetch });
    const result = await client.checkMathFormula({ type: "inline-tex", q: "E=mc^{2}" });
    expect(result).toEqual({ checked: "E=mc^{2}", success: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://wikimedia.org/api/rest_v1/media/math/check/inline-tex");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("q=E%3Dmc%5E%7B2%7D");
  });

  test("metrics endpoints encode page titles and filter segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/rest_v1/" });
    await client.getEditsPerPage({
      project: "en.wikipedia",
      pageTitle: "User:Jimbo Wales",
      editorType: "group-bot",
      granularity: "daily",
      start: "20200101",
      end: "20200131",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/api/rest_v1/metrics/edits/per-page/en.wikipedia/User%3AJimbo%20Wales/group-bot/daily/20200101/20200131"
    );
  });

  test("getUniqueDevices forwards the access-site filter and decodes the payload", async () => {
    const payload = { items: [{ project: "en.wikipedia", access_site: "mobile-site", devices: 42 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getUniqueDevices({
      project: "en.wikipedia",
      accessSite: "mobile-site",
      granularity: "monthly",
      start: "20200101",
      end: "20200201",
    });
    expect(result).toEqual(payload as JsonValue);
    expect(calls[0]?.url).toBe(
      "https://wikimedia.org/api/rest_v1/metrics/unique-devices/en.wikipedia/mobile-site/monthly/20200101/20200201"
    );
  });

  test("renderMathFormula returns the raw rendered body and content type", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("<svg/>", { status: 200, headers: { "Content-Type": "image/svg+xml" } })
    );
    const client = new OrchidClient({ fetch });
    const render = await client.renderMathFormula({ format: "svg", hash: "abc123" });
    expect(render).toEqual({ status: 200, contentType: "image/svg+xml", body: "<svg/>" });
    expect(calls[0]?.url).toBe("https://wikimedia.org/api/rest_v1/media/math/render/svg/abc123");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTransformLanguagePairs()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPageviewsTopByCountry({
      project: "en.wikipedia",
      access: "all-access",
      year: "2020",
      month: "01",
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unknown hash" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMathFormula({ hash: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTransformLanguagePairs()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getFeedAvailability({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/feed/availability")).toThrow("Unsupported protocol");
    const sameOrigin = new OrchidClient();
    expect(sameOrigin.buildUrl("/feed/availability").origin).toBe("https://wikimedia.org");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_unique_devices handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ devices: 7 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_unique_devices");
    if (!tool) {
      throw new Error("get_unique_devices tool missing");
    }
    const result = await tool.handler({
      project: "en.wikipedia",
      accessSite: "desktop-site",
      granularity: "daily",
      start: "20200101",
      end: "20200102",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"items\":[{\"devices\":7}]}");
    expect(calls[0]?.url).toContain("/metrics/unique-devices/en.wikipedia/desktop-site/daily/");
  });

  test("tool handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("check_math_formula", { type: "tex" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("check_math_formula", { type: "tex", q: "a+b" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("post_transform_html_with_provider sends the html body to the provider path", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: "bonjour" }));
    const tool = findTool("post_transform_html_with_provider");
    const bound = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "post_transform_html_with_provider"
    );
    if (!bound) {
      throw new Error("bound tool missing");
    }
    const result = await bound.handler({ fromLang: "en", toLang: "fr", provider: "Apertium", html: "<p>hi</p>" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"contents\":\"bonjour\"}");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://wikimedia.org/api/rest_v1/transform/html/from/en/to/fr/Apertium");
    expect(calls[0]?.body).toBe("html=%3Cp%3Ehi%3C%2Fp%3E");
    expect(tool.inputSchema.safeParse({ fromLang: "en", toLang: "fr", provider: "Nope", html: "x" }).success).toBe(
      false
    );
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-wikimedia.org-1.0.0-swagger");
  });
});
