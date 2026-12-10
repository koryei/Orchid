import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  SDK_ENDPOINTS,
  PageSpeedClient,
  createClient,
  type Result,
  type SdkEndpoint,
} from "../src/client.js";
import { MCP_TOOLS, createMcpServer, createTools, findTool, runPageSpeedInput } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | null;
  headers: Headers;
}

const TEST_DIR = import.meta.dir;
const RESULT: Result = JSON.parse(readFileSync(join(TEST_DIR, "result.json"), "utf8")) as Result;
const TRUNCATED = readFileSync(join(TEST_DIR, "truncated-response.json.txt"), "utf8");
const ERROR_400 = JSON.parse(readFileSync(join(TEST_DIR, "patch-snippet.txt"), "utf8")) as unknown;

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function endpointKeys(endpoints: readonly SdkEndpoint[]): string[] {
  return endpoints.map((entry) => `${entry.method} ${entry.path}`);
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/runPagespeed");
    expect(endpoint?.operationId).toBe("pagespeedonline.pagespeedapi.runpagespeed");
  });

  test("MCP_TOOLS covers the same operation with strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const sdkKeys = new Set(endpointKeys(SDK_ENDPOINTS));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("pagespeed_run_pagespeed")?.path).toBe("/runPagespeed");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("PageSpeedClient", () => {
  test("runPageSpeed sends every query parameter and repeats rule", async () => {
    const mock = makeFetch([jsonResponse(RESULT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/pagespeedonline/v1" });
    const result = await client.runPageSpeed({
      url: "https://example.com/",
      filter_third_party_resources: true,
      locale: "en_US",
      rule: ["EnableKeepAlive", "AvoidCssImport"],
      screenshot: true,
      strategy: "mobile",
      alt: "json",
      fields: "score",
      key: "test-key",
      oauth_token: "test-token",
      prettyPrint: false,
      quotaUser: "quota",
      userIp: "127.0.0.1",
    });

    expect(result.score).toBe(92);
    expect(result.formattedResults?.locale).toBe("en_US");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/pagespeedonline/v1/runPagespeed");
    expect(url.searchParams.get("url")).toBe("https://example.com/");
    expect(url.searchParams.get("filter_third_party_resources")).toBe("true");
    expect(url.searchParams.get("locale")).toBe("en_US");
    expect(url.searchParams.get("screenshot")).toBe("true");
    expect(url.searchParams.get("strategy")).toBe("mobile");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("score");
    expect(url.searchParams.get("key")).toBe("test-key");
    expect(url.searchParams.get("oauth_token")).toBe("test-token");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("userIp")).toBe("127.0.0.1");
    expect(url.searchParams.getAll("rule")).toEqual(["EnableKeepAlive", "AvoidCssImport"]);
  });

  test("runPageSpeed omits undefined query parameters and uses the default base URL", async () => {
    const mock = makeFetch([jsonResponse(RESULT)]);
    const client = new PageSpeedClient({ fetch: mock.fetch });
    await client.runPageSpeed({ url: "https://example.com/" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/pagespeedonline/v1/runPagespeed");
    expect([...url.searchParams.keys()]).toEqual(["url"]);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.runPageSpeed({ url: "https://example.com/" });

    expect(result.responseCode).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "bad gateway" }, 502),
      jsonResponse(RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.runPageSpeed({ url: "https://example.com/" });

    expect(result.title).toBe("Example Domain");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError carrying the parsed error body on 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse(ERROR_400, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.runPageSpeed({ url: "https://example.com/" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).body).toEqual(ERROR_400);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains truncated JSON", async () => {
    const mock = makeFetch([
      new Response(TRUNCATED, { status: 200, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.runPageSpeed({ url: "https://example.com/" })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.runPageSpeed({ url: "https://example.com/" })).rejects.toThrow("aborted");
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(RESULT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.runPageSpeed({ url: "https://example.com/" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(RESULT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.runPageSpeed({ url: "https://example.com/" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("sends configured headers on every request", async () => {
    const mock = makeFetch([jsonResponse(RESULT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Api-Version": "v1" } });
    await client.runPageSpeed({ url: "https://example.com/" });

    expect(mock.calls[0]?.headers.get("X-Api-Version")).toBe("v1");
  });
});

describe("MCP tool handlers", () => {
  test("the tool handler validates input and calls the SDK method", async () => {
    const mock = makeFetch([jsonResponse(RESULT)]);
    const server = createMcpServer({ fetch: mock.fetch });
    const result = await server.callTool("pagespeed_run_pagespeed", {
      url: "https://example.com/",
      strategy: "desktop",
    });

    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe(MCP_TOOLS[0]?.method);
    expect(url.pathname.endsWith(MCP_TOOLS[0]?.path ?? "/missing")).toBe(true);
    expect(url.searchParams.get("strategy")).toBe("desktop");
    expect(url.searchParams.get("url")).toBe("https://example.com/");
  });

  test("the tool handler rejects invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(RESULT)]);
    const tools = createTools(new PageSpeedClient({ fetch: mock.fetch }));
    const tool = tools[0];
    expect(tool).toBeDefined();

    await expect(tool?.handler({})).rejects.toThrow();
    await expect(tool?.handler({ url: "https://example.com/", strategy: "tablet" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(RESULT)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("input schema requires url, rejects unknown properties and bad enums", () => {
    expect(runPageSpeedInput.safeParse({}).success).toBe(false);
    expect(runPageSpeedInput.safeParse({ url: "https://x.test", extra: 1 }).success).toBe(false);
    expect(runPageSpeedInput.safeParse({ url: "https://x.test", strategy: "tablet" }).success).toBe(false);
    expect(runPageSpeedInput.safeParse({ url: "https://x.test", strategy: "mobile" }).success).toBe(true);
    expect(runPageSpeedInput.safeParse({ url: "https://x.test", quotaUser: "x".repeat(41) }).success).toBe(false);
    expect(runPageSpeedInput.safeParse({ url: "https://x.test", rule: ["EnableKeepAlive"] }).success).toBe(true);
  });
});
