import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  PageSpeedClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

const RUN_PAGESPEED = "pagespeedonline.pagespeedapi.runpagespeed";
const SERVER_SLUG = "apisguru-apis-googleapis.com-pagespeedonline-v4-openapi";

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

describe("endpoint manifest", () => {
  test("exposes the single documented operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/runPagespeed",
      operationId: RUN_PAGESPEED,
    });
    expect(DEFAULT_BASE_URL).toBe("https://www.googleapis.com/pagespeedonline/v4");
  });
});

describe("PageSpeedClient", () => {
  test("runPageSpeed calls the endpoint with the api key and url", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ kind: "pagespeedonline#result", title: "Example", responseCode: 200 })
    );
    const client = new PageSpeedClient({ fetch, apiKey: "demo-key" });
    const report = await client.runPageSpeed({ url: "https://example.com" });
    expect(report).toEqual({
      kind: "pagespeedonline#result",
      title: "Example",
      responseCode: 200,
    });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe(
      "https://www.googleapis.com/pagespeedonline/v4/runPagespeed"
    );
    expect(url.searchParams.get("url")).toBe("https://example.com");
    expect(url.searchParams.get("key")).toBe("demo-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("runPageSpeed forwards every documented query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "https://example.com/" }));
    const client = createClient({ fetch });
    await client.runPageSpeed({
      url: "https://example.com",
      filterThirdPartyResources: true,
      locale: "en_US",
      rule: ["AvoidPlugins", "UseCompression"],
      screenshot: true,
      snapshots: false,
      strategy: "mobile",
      utmCampaign: "campaign",
      utmSource: "source",
      alt: "json",
      fields: "title,pageStats",
      prettyPrint: true,
      quotaUser: "quota-user",
      userIp: "127.0.0.1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter_third_party_resources")).toBe("true");
    expect(url.searchParams.get("locale")).toBe("en_US");
    expect(url.searchParams.getAll("rule")).toEqual(["AvoidPlugins", "UseCompression"]);
    expect(url.searchParams.get("screenshot")).toBe("true");
    expect(url.searchParams.get("snapshots")).toBe("false");
    expect(url.searchParams.get("strategy")).toBe("mobile");
    expect(url.searchParams.get("utm_campaign")).toBe("campaign");
    expect(url.searchParams.get("utm_source")).toBe("source");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("title,pageStats");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-user");
    expect(url.searchParams.get("userIp")).toBe("127.0.0.1");
  });

  test("call() dispatches by operation id and adds auth headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ formattedResults: { locale: "en_US", ruleResults: {} } })
    );
    const client = new PageSpeedClient({
      fetch,
      accessToken: "token-value",
      oauthToken: "oauth-value",
    });
    const result = await client.call("pagespeedonline.pagespeedapi.runpagespeed", {
      query: { url: "https://example.com", strategy: "desktop" },
    });
    expect(result).toEqual({ formattedResults: { locale: "en_US", ruleResults: {} } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("url")).toBe("https://example.com");
    expect(url.searchParams.get("strategy")).toBe("desktop");
    expect(url.searchParams.get("oauth_token")).toBe("oauth-value");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("rejects invalid input, unknown operations and unsafe base urls", async () => {
    const client = new PageSpeedClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.runPageSpeed({ url: "" })).toThrow("non-empty url");
    expect(() =>
      client.runPageSpeed({ url: "https://example.com", strategy: "tablet" as "mobile" })
    ).toThrow("Unsupported strategy");
    expect(() => client.endpoint("pagespeedonline.nope")).toThrow("Unknown operation");
    expect(() =>
      new PageSpeedClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/runPagespeed")
    ).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/runPagespeed/{url}")).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/runPagespeed/{target}", { target: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(client.buildUrl("/runPagespeed").toString()).toBe(
      "https://www.googleapis.com/pagespeedonline/v4/runPagespeed"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ kind: "ok" })
    );
    const client = new PageSpeedClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.runPageSpeed({ url: "https://example.com" })).resolves.toEqual({
      kind: "ok",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new PageSpeedClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .runPageSpeed({ url: "https://example.com" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: "missing" }, 404));
    await expect(
      new PageSpeedClient({ fetch: notFound.fetch, maxRetries: 3 }).runPageSpeed({
        url: "https://example.com",
      })
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new PageSpeedClient({ fetch: malformed.fetch, maxRetries: 0 }).runPageSpeed({
        url: "https://example.com",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and aborts through the caller signal", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new PageSpeedClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).runPageSpeed({ url: "https://example.com" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const abortingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(
      new PageSpeedClient({ fetch: abortingFetch, maxRetries: 0 }).runPageSpeed(
        { url: "https://example.com" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe("/runPagespeed");
    }
    expect(toolNameFor(RUN_PAGESPEED)).toBe("run_pagespeed");
    const tool = MCP_TOOLS[0];
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ url: "https://example.com" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ url: "" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ url: "https://example.com", strategy: "tablet" }).success
    ).toBe(false);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "https://example.com/", responseCode: 200 })
    );
    const tools = createMcpTools(new PageSpeedClient({ fetch, apiKey: "k" }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("run_pagespeed tool missing");
    }
    const result = await tool.handler({ url: "https://example.com", strategy: "desktop" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"https://example.com/","responseCode":200}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("url")).toBe("https://example.com");
    expect(url.searchParams.get("strategy")).toBe("desktop");
    expect(url.searchParams.get("key")).toBe("k");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "quota" }, 429));
    const server = createMcpServer(new PageSpeedClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor(RUN_PAGESPEED);
    const invalid = await server.callTool(name, { extra: true });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool(name, { url: "https://example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("unknown tools return an error and listTools covers every endpoint", async () => {
    const server = createMcpServer(new PageSpeedClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("run_pagespeed");
    expect(server.name).toBe(SERVER_SLUG);
    expect(server.version).toBe("v4");
  });
});
