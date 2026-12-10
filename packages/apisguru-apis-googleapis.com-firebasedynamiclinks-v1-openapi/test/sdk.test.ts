import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FirebaseDynamicLinksClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

const BASE = "https://sandbox.dynamiclinks.test";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK endpoint manifest", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(5);
    expect(keys.has("POST /v1/installAttribution")).toBe(true);
    expect(keys.has("POST /v1/managedShortLinks:create")).toBe(true);
    expect(keys.has("POST /v1/reopenAttribution")).toBe(true);
    expect(keys.has("POST /v1/shortLinks")).toBe(true);
    expect(keys.has("GET /v1/{dynamicLink}/linkStats")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("FirebaseDynamicLinksClient", () => {
  test("creates a short link with a JSON body and returns the short link", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ shortLink: "https://abcd.app.goo.gl/wxyz", previewLink: "https://preview" }) },
    ]);
    const client = new FirebaseDynamicLinksClient({ baseUrl: BASE, fetch });
    const result = await client.createShortLink({
      longDynamicLink: "https://sample.app.goo.gl/?link=http://www.google.com&apn=com.sample",
      sdkVersion: "1.0.0",
    });
    expect(result.shortLink).toBe("https://abcd.app.goo.gl/wxyz");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/shortLinks");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").sdkVersion).toBe("1.0.0");
  });

  test("fetches link stats with path and query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ linkEventStats: [{ event: "CLICK", count: "7", platform: "IOS" }] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const stats = await client.getLinkStats(
      "https://abcd.app.goo.gl/wxyz",
      { durationDays: "30", sdkVersion: "1.0.0" },
      { prettyPrint: true, quotaUser: "tester" }
    );
    expect(stats.linkEventStats?.[0]?.count).toBe("7");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/https%3A%2F%2Fabcd.app.goo.gl%2Fwxyz/linkStats");
    expect(url.searchParams.get("durationDays")).toBe("30");
    expect(url.searchParams.get("sdkVersion")).toBe("1.0.0");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({}) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getLinkStats("https://a.app.goo.gl/x y");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/https%3A%2F%2Fa.app.goo.gl%2Fx%20y/linkStats");
    expect(() => buildUrl(BASE, "/v1/{dynamicLink}/linkStats", { dynamicLink: "../../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/{dynamicLink}/linkStats", {})).toThrow();
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ managedShortLink: { link: "https://abcd.app.goo.gl/xyz" } }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const created = await client.createManagedShortLink({ name: "campaign", sdkVersion: "1.0.0" });
    expect(created.managedShortLink?.link).toBe("https://abcd.app.goo.gl/xyz");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 400, body: JSON.stringify({ error: { code: 400 } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.reopenAttribution({ bundleId: "com.example.app" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(400);
    }
  });

  test("sends the api key and bearer token headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({}) }]);
    const client = createClient({ baseUrl: BASE, fetch, apiKey: "k-123", accessToken: "t-456" });
    await client.installAttribution({ bundleId: "com.example.app" });
    expect(calls[0]?.headers.get("x-goog-api-key")).toBe("k-123");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer t-456");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.createShortLink({ sdkVersion: "1.0.0" })).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one strict tool per endpoint with a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through the install attribution tool", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ deepLink: "myapp://promo", attributionConfidence: "UNIQUE" }) },
    ]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = (await callTool(
      "firebasedynamiclinks_installAttribution",
      { request: { bundleId: "com.example.app", iosVersion: "9.3.5", visualStyle: "DEFAULT_STYLE" } },
      context
    )) as { deepLink?: string; attributionConfidence?: string };
    expect(result.deepLink).toBe("myapp://promo");
    expect(result.attributionConfidence).toBe("UNIQUE");
    expect(calls[0]?.url.endsWith("/v1/installAttribution")).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("firebasedynamiclinks_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("firebasedynamiclinks_getLinkStats", { dynamicLink: "" }, context)).rejects.toThrow();
    await expect(
      callTool("firebasedynamiclinks_getLinkStats", { dynamicLink: "https://a.app.goo.gl/x", extra: 1 }, context)
    ).rejects.toThrow();
  });
});
