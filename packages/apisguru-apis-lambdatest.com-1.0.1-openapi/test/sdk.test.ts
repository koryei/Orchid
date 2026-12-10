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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    let body: string | null = null;
    if (init?.body instanceof URLSearchParams) {
      body = init.body.toString();
    } else if (typeof init?.body === "string") {
      body = init.body;
    }
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
      "POST /",
      "GET /devices",
      "GET /locations",
      "GET /os-browsers",
      "GET /profiles",
      "GET /resolutions",
      "PUT /stop/{test_id}",
      "GET /{test_id}",
      "GET /{test_id}/zip",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("startScreenshotTest posts JSON to the API root", async () => {
    const { fetch, calls } = mockFetch(() => json({ test_id: "TES100" }));
    const client = new OrchidClient({ fetch });
    const result = await client.startScreenshotTest({ url: "https://www.lambdatest.com", defer_time: 5 });
    expect(result).toEqual({ test_id: "TES100" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.lambdatest.com/screenshots/v1/");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      url: "https://www.lambdatest.com",
      defer_time: 5,
    });
  });

  test("devices and osBrowsers forward the os query filter", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/devices") ? json({ "ios 12.0": { devices: ["iphone xr"] } }) : json({})
    );
    const client = createClient({ fetch });
    const devices = await client.devices({ os: "ios 12.0" });
    expect(devices).toEqual({ "ios 12.0": { devices: ["iphone xr"] } });
    await client.osBrowsers({ os: "macos mojave" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("os")).toBe("ios 12.0");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/screenshots/v1/os-browsers");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("os")).toBe("macos mojave");
  });

  test("locations, profiles and resolutions hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.locations();
    await client.profiles();
    await client.resolutions();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/screenshots/v1/locations",
      "/screenshots/v1/profiles",
      "/screenshots/v1/resolutions",
    ]);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
  });

  test("path params are URL-encoded and injected into stop/detail/zip routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.stopScreenshotTest("TES 1");
    await client.screenshotDetails("TES 1");
    await client.zippedScreenshots("TES 1");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "PUT /screenshots/v1/stop/TES%201",
      "GET /screenshots/v1/TES%201",
      "GET /screenshots/v1/TES%201/zip",
    ]);
  });

  test("basic auth header is derived from username and password", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, username: "user", password: "secret" });
    await client.locations();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:secret")}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.locations()).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.profiles().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.resolutions()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.locations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.profiles({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path segments", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/locations")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(safe.screenshotDetails("../admin")).rejects.toThrow("Invalid path segment");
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

  test("start_screenshot_test handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ test_id: "TES777" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "start_screenshot_test");
    if (!tool) {
      throw new Error("start_screenshot_test tool missing");
    }
    const result = await tool.handler({ url: "https://www.lambdatest.com" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"test_id":"TES777"}');
    expect(calls[0]?.method).toBe("POST");
  });

  test("get_devices handler forwards the os filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ "android 7.0": { devices: ["nexus 5x"] } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_devices", { os: "android 7.0" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("os")).toBe("android 7.0");
  });

  test("path tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("stop_screenshot_test", { test_id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_zipped_screenshots", { test_id: "TES1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and the catalogue is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
    expect(MCP_SERVER.tools).toHaveLength(9);
    expect(MCP_SERVER.name).toBe("apisguru-apis-lambdatest.com-1.0.1-openapi");
  });
});
