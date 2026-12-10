import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PagespeedApiPagespeedResponseV5,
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

const SAMPLE: PagespeedApiPagespeedResponseV5 = {
  kind: "pagespeedonline#result",
  id: "https://example.com/",
  captchaResult: "CAPTCHA_NOT_NEEDED",
  analysisUTCTimestamp: "2024-01-01T00:00:00Z",
  version: { major: "5", minor: "0" },
  lighthouseResult: {
    requestedUrl: "https://example.com/",
    finalUrl: "https://example.com/",
    lighthouseVersion: "11.0.0",
    categories: {
      performance: { id: "performance", score: 0.95, title: "Performance" },
    },
    audits: {
      "first-contentful-paint": { id: "first-contentful-paint", numericValue: 1200, score: 0.9 },
    },
    timing: { total: 3210 },
  },
  loadingExperience: {
    id: "https://example.com/",
    overall_category: "FAST",
    metrics: {
      LARGEST_CONTENTFUL_PAINT_MS: {
        median: 1500,
        metricId: "LARGEST_CONTENTFUL_PAINT_MS",
        distributions: [{ min: 0, max: 2500, proportion: 0.8 }],
      },
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /pagespeedonline/v5/runPagespeed",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("pagespeedonline.pagespeedapi.runpagespeed");
  });
});

describe("OrchidClient", () => {
  test("runPagespeed hits the documented path and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const result = await client.runPagespeed({ url: "https://example.com/" });
    expect(result.kind).toBe("pagespeedonline#result");
    expect(result.lighthouseResult?.categories?.performance?.score).toBe(0.95);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed?url=https%3A%2F%2Fexample.com%2F"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards every documented query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.runPagespeed({
      url: "https://example.com/",
      captchaToken: "captcha",
      category: ["PERFORMANCE", "SEO"],
      locale: "en_US",
      strategy: "MOBILE",
      utmCampaign: "campaign",
      utmSource: "source",
      accessToken: "access",
      alt: "json",
      fields: "id,kind",
      callback: "cb",
      prettyPrint: true,
      quotaUser: "quota",
      xgafv: "1",
      oauthToken: "oauth",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pagespeedonline/v5/runPagespeed");
    expect(url.searchParams.get("url")).toBe("https://example.com/");
    expect(url.searchParams.get("captchaToken")).toBe("captcha");
    expect(url.searchParams.getAll("category")).toEqual(["PERFORMANCE,SEO"]);
    expect(url.searchParams.get("locale")).toBe("en_US");
    expect(url.searchParams.get("strategy")).toBe("MOBILE");
    expect(url.searchParams.get("utm_campaign")).toBe("campaign");
    expect(url.searchParams.get("utm_source")).toBe("source");
    expect(url.searchParams.get("access_token")).toBe("access");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("id,kind");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("$.xgafv")).toBe("1");
    expect(url.searchParams.get("oauth_token")).toBe("oauth");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
  });

  test("accepts a single category and a per-call key override", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.runPagespeed({ url: "https://a.test", category: "SEO", key: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/pagespeedonline/v5/runPagespeed");
    expect(url.searchParams.get("category")).toBe("SEO");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.runPagespeed({ url: "https://example.com/" });
    expect(result.id).toBe("https://example.com/");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.runPagespeed({ url: "https://example.com/" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.runPagespeed({ url: "https://example.com/" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.runPagespeed({ url: "https://example.com/" })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.runPagespeed({ url: "https://example.com/" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/pagespeedonline/v5/runPagespeed")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /pagespeedonline/v5/runPagespeed"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ url: "https://a.test", unexpected: true }).success).toBe(
        false
      );
    }
  });

  test("run_pagespeed handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "run_pagespeed");
    if (!tool) {
      throw new Error("run_pagespeed tool missing");
    }
    const result = await tool.handler({ url: "https://example.com/", strategy: "DESKTOP" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").kind).toBe("pagespeedonline#result");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("strategy")).toBe("DESKTOP");
  });

  test("run_pagespeed handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("run_pagespeed", { url: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("run_pagespeed", { url: "https://example.com/" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
