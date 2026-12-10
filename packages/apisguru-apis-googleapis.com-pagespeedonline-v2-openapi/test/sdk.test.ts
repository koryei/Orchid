import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PagespeedApiError, PagespeedClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import type { Result } from "../src/types";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): PagespeedClient {
  return new PagespeedClient({
    baseUrl: "https://www.googleapis.com/pagespeedonline/v2",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SAMPLE_RESULT: Result = {
  kind: "pagespeedonline#result",
  id: "https://example.com/",
  responseCode: 200,
  title: "Example Domain",
  ruleGroups: { SPEED: { score: 92 }, USABILITY: { score: 100 } },
  pageStats: { numberHosts: 1, numberResources: 2, totalRequestBytes: "812" },
};

describe("PagespeedClient", () => {
  test("runPagespeed issues a bearer-authenticated GET on /runPagespeed with the target url", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, SAMPLE_RESULT));
    const client = makeClient(fetch);
    const result = await client.runPagespeed({ url: "https://example.com/" });
    expect(result.id).toBe("https://example.com/");
    expect(result.ruleGroups?.SPEED?.score).toBe(92);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const sent = new URL(String(calls[0]?.url));
    expect(sent.origin + sent.pathname).toBe("https://www.googleapis.com/pagespeedonline/v2/runPagespeed");
    expect(sent.searchParams.get("url")).toBe("https://example.com/");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("runPagespeed serializes optional scalars and repeats array query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, SAMPLE_RESULT));
    const client = makeClient(fetch);
    await client.runPagespeed({
      url: "https://example.com/page",
      strategy: "mobile",
      locale: "en_US",
      screenshot: true,
      filter_third_party_resources: false,
      rule: ["Speed", "Usability"],
      prettyPrint: false,
      key: "api-key",
    });
    const sent = new URL(String(calls[0]?.url));
    expect(sent.searchParams.getAll("rule")).toEqual(["Speed", "Usability"]);
    expect(sent.searchParams.get("strategy")).toBe("mobile");
    expect(sent.searchParams.get("locale")).toBe("en_US");
    expect(sent.searchParams.get("screenshot")).toBe("true");
    expect(sent.searchParams.get("filter_third_party_resources")).toBe("false");
    expect(sent.searchParams.get("prettyPrint")).toBe("false");
    expect(sent.searchParams.get("key")).toBe("api-key");
  });

  test("runPagespeed omits undefined optional parameters from the query string", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, SAMPLE_RESULT));
    const client = makeClient(fetch);
    await client.runPagespeed({ url: "https://example.com/", rule: [] });
    const sent = new URL(String(calls[0]?.url));
    expect([...sent.searchParams.keys()]).toEqual(["url"]);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, SAMPLE_RESULT)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.runPagespeed({ url: "https://example.com/" });
    expect(result.responseCode).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, SAMPLE_RESULT)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.runPagespeed({ url: "https://example.com/" });
    expect(result.title).toBe("Example Domain");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a PagespeedApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(400, { error: { code: 400, message: "Invalid url", status: "INVALID_ARGUMENT" } })
    );
    const client = makeClient(fetch);
    const err = await client.runPagespeed({ url: "not-a-url" }).catch((caught: unknown) => caught);
    expect(err instanceof PagespeedApiError).toBe(true);
    const apiError = err as PagespeedApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Invalid url");
  });

  test("does not retry a non-retryable 400 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { error: { message: "bad" } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.runPagespeed({ url: "https://example.com/" })).rejects.toBeInstanceOf(PagespeedApiError);
    expect(calls).toHaveLength(1);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, SAMPLE_RESULT));
    let counter = 0;
    const client = new PagespeedClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.runPagespeed({ url: "https://example.com/" });
    await client.runPagespeed({ url: "https://example.com/" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("appends query strings and drops undefined values", () => {
    const url = buildUrl("https://www.googleapis.com/pagespeedonline/v2", "/runPagespeed", undefined, {
      url: "https://example.com/",
      strategy: "desktop",
      locale: undefined,
    });
    expect(url).toBe(
      "https://www.googleapis.com/pagespeedonline/v2/runPagespeed?url=https%3A%2F%2Fexample.com%2F&strategy=desktop"
    );
  });

  test("encodes path parameters and rejects traversal", () => {
    expect(buildUrl("https://www.googleapis.com/pagespeedonline/v2", "/v1/{name}", { name: "a b" })).toBe(
      "https://www.googleapis.com/pagespeedonline/v2/v1/a%20b"
    );
    expect(() =>
      buildUrl("https://www.googleapis.com/pagespeedonline/v2", "/v1/{name}", { name: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/runPagespeed")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://www.googleapis.com/pagespeedonline/v2", "/v1/{name}")).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://www.googleapis.com/pagespeedonline/v2", "/runPagespeed", undefined, {
      q: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("run_pagespeed handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, SAMPLE_RESULT));
    const client = makeClient(fetch);
    const result = await callMcpTool("run_pagespeed", { url: "https://example.com/", strategy: "desktop" }, client);
    expect((result as Result).title).toBe("Example Domain");
    const sent = new URL(String(calls[0]?.url));
    expect(sent.searchParams.get("strategy")).toBe("desktop");
    expect(sent.searchParams.get("url")).toBe("https://example.com/");
  });

  test("run_pagespeed handler forwards repeated rule parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, SAMPLE_RESULT));
    const client = makeClient(fetch);
    await callMcpTool("run_pagespeed", { url: "https://example.com/", rule: ["Speed", "Usability"] }, client);
    const sent = new URL(String(calls[0]?.url));
    expect(sent.searchParams.getAll("rule")).toEqual(["Speed", "Usability"]);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("run_pagespeed");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ url: "https://example.com/", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ url: "https://example.com/", strategy: "tablet" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ url: "https://example.com/" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, SAMPLE_RESULT));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join("packages", "apisguru-apis-googleapis.com-pagespeedonline-v2-openapi", "test")
      )
    ).toBe(true);
  });
});
