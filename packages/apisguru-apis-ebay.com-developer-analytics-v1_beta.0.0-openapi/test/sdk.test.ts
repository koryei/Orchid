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

const rateLimits = {
  rateLimits: [
    {
      apiContext: "sell",
      apiName: "inventory",
      apiVersion: "v1",
      resources: [
        {
          name: "getInventoryItem",
          rates: [
            {
              limit: 5000,
              remaining: 4998,
              reset: "2024-08-04T07:09:00.000Z",
              timeWindow: 60,
            },
          ],
        },
      ],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /rate_limit/",
      "GET /user_rate_limit/",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["getRateLimits", "getUserRateLimits"]);
  });
});

describe("OrchidClient", () => {
  test("getRateLimits decodes the payload and hits /developer/analytics/v1_beta/rate_limit/", async () => {
    const { fetch, calls } = mockFetch(() => json(rateLimits));
    const client = new OrchidClient({ fetch });
    const response = await client.getRateLimits();
    expect(response.rateLimits?.[0]?.apiName).toBe("inventory");
    expect(response.rateLimits?.[0]?.resources?.[0]?.rates?.[0]?.remaining).toBe(4998);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.ebay.com/developer/analytics/v1_beta/rate_limit/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUserRateLimits serialises api_context and api_name query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(rateLimits));
    const client = new OrchidClient({ fetch, accessToken: "user-token" });
    await client.getUserRateLimits({ api_context: "tradingapi", api_name: "browse" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/developer/analytics/v1_beta/user_rate_limit/");
    expect(url.searchParams.get("api_context")).toBe("tradingapi");
    expect(url.searchParams.get("api_name")).toBe("browse");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer user-token");
  });

  test("omits empty query values and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(rateLimits));
    const client = createClient({ fetch, headers: { "X-Trace-Id": "abc" } });
    await client.getRateLimits({ api_name: "" });
    expect(calls[0]?.url).toBe("https://api.ebay.com/developer/analytics/v1_beta/rate_limit/");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("honours a per-call timeout override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(rateLimits));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/analytics/", timeoutMs: 1_000 });
    await client.getRateLimits({}, { timeoutMs: 5_000 });
    expect(calls[0]?.url).toBe("https://sandbox.test/analytics/rate_limit/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(rateLimits)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.getRateLimits();
    expect(response.rateLimits).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRateLimits().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUserRateLimits()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRateLimits()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRateLimits({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/rate_limit/")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://api.ebay.com/developer/analytics/v1_beta" });
    expect(() => safe.buildUrl("//evil.test/rate_limit/")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(rateLimits));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.getRateLimits()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /rate_limit/", "GET /user_rate_limit/"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ api_context: "nope" }).success).toBe(false);
    }
  });

  test("get_rate_limits handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(rateLimits));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_rate_limits");
    if (!tool) {
      throw new Error("get_rate_limits tool missing");
    }
    const result = await tool.handler({ api_context: "sell" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.rateLimits[0].apiContext).toBe("sell");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api_context")).toBe("sell");
    expect(calls).toHaveLength(1);
  });

  test("get_user_rate_limits handler forwards the timeout override", async () => {
    const { fetch, calls } = mockFetch(() => json({ rateLimits: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_user_rate_limits", { api_name: "taxonomy", timeoutMs: 2000 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"rateLimits":[]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api_name")).toBe("taxonomy");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_rate_limits", { timeoutMs: -5 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_rate_limits", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(rateLimits)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
