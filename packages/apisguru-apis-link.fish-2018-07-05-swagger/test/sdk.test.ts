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
      "GET /Urls/apps",
      "GET /Urls/browser-data",
      "GET /Urls/browser-screenshot",
      "GET /Urls/data",
      "GET /Urls/data-raw",
      "GET /Urls/data-tabular",
      "GET /Urls/geo-coordinates",
      "GET /Urls/social-media",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getUrlsApps sends query params and basic auth", async () => {
    const payload = { url: "https://example.com", android: "com.example", ios: "123" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, email: "me@example.com", token: "secret-token" });
    const result = await client.getUrlsApps({ url: "https://example.com", return_urls: true });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.link.fish");
    expect(url.pathname).toBe("/Urls/apps");
    expect(url.searchParams.get("url")).toBe("https://example.com");
    expect(url.searchParams.get("return_urls")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("me@example.com:secret-token")}`);
  });

  test("getUrlsData forwards item format and browser render flags", async () => {
    const payload = { url: "https://example.com", statusCode: "200", title: "T", items: [], additionalData: {} };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getUrlsData({
      url: "https://example.com",
      item_format: "flat",
      simplify_special_types: true,
      browser_render: false,
    });
    expect(result.title).toBe("T");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Urls/data");
    expect(url.searchParams.get("item_format")).toBe("flat");
    expect(url.searchParams.get("simplify_special_types")).toBe("true");
    expect(url.searchParams.get("browser_render")).toBe("false");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("getUrlsBrowserData passes screenshot options", async () => {
    const { fetch, calls } = mockFetch(() => json({ url: "https://example.com", statusCode: "200" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getUrlsBrowserData({ url: "https://example.com", screenshot: "full", screenshot_width: 1280 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/Urls/browser-data");
    expect(url.searchParams.get("screenshot")).toBe("full");
    expect(url.searchParams.get("screenshot_width")).toBe("1280");
  });

  test("getUrlsBrowserScreenshot returns binary bytes with image accept header", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const { fetch, calls } = mockFetch(() => new Response(bytes, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getUrlsBrowserScreenshot({ url: "https://example.com", file_format: "png" });
    expect(Array.from(result)).toEqual([137, 80, 78, 71]);
    expect(calls[0]?.headers.get("Accept")).toBe("image/png");
  });

  test("getUrlsDataRaw and getUrlsDataTabular hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("data-raw")
        ? json({ url: "https://example.com", statusCode: "200", data: { a: 1 }, sourceFormat: "json" })
        : json({ url: "https://example.com", statusCode: "200", data: { data: [["a", "b"]] } })
    );
    const client = new OrchidClient({ fetch });
    const raw = await client.getUrlsDataRaw({ url: "https://example.com/data.xml" });
    expect(raw.sourceFormat).toBe("json");
    const tabular = await client.getUrlsDataTabular({ url: "https://example.com", selector: "table" });
    expect(tabular.data.data).toEqual([["a", "b"]]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/Urls/data-raw", "/Urls/data-tabular"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("selector")).toBe("table");
  });

  test("getUrlsGeoCoordinates and getUrlsSocialMedia decode payloads", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("geo-coordinates")
        ? json({ url: "https://example.com", latitude: 52.5333, longitude: 13.38 })
        : json({ url: "https://example.com", twitter: "linkfish_" })
    );
    const client = new OrchidClient({ fetch });
    const geo = await client.getUrlsGeoCoordinates({ url: "https://example.com" });
    expect(geo.latitude).toBe(52.5333);
    const social = await client.getUrlsSocialMedia({ url: "https://example.com", return_urls: true });
    expect(social.twitter).toBe("linkfish_");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const ok = { url: "https://example.com", statusCode: "200", data: {} };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ status: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(ok)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUrlsDataRaw({ url: "https://example.com" })).resolves.toEqual(ok);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUrlsDataRaw({ url: "https://example.com" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "401", message: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUrlsApps({ url: "https://example.com" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUrlsDataRaw({ url: "https://example.com" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getUrlsDataRaw({ url: "https://example.com" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Urls/apps")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_urls_data_raw handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ url: "https://example.com", statusCode: "200", data: {} }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_urls_data_raw");
    if (!tool) {
      throw new Error("get_urls_data_raw tool missing");
    }
    const result = await tool.handler({ url: "https://example.com" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"url":"https://example.com","statusCode":"200","data":{}}');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: "401", message: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_urls_apps", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_urls_apps", { url: "https://example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("screenshot tool encodes binary output and unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(new Uint8Array([65, 66]), { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const shot = await server.callTool("get_urls_browser_screenshot", { url: "https://example.com" });
    expect(shot.isError).toBeUndefined();
    expect(shot.content[0]?.text).toBe("base64:QUI=");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
