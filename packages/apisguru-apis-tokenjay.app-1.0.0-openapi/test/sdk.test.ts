import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TokenJayClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const tokenPrice = {
  available: 1000,
  displayName: "SigUSD",
  lastUpdated: 1_700_000_000,
  price: 1_000_000,
  tokenId: "sigusd",
  volumeLastDay: 42,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(27);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /ageusd/info");
    expect(keys).toContain("POST /mosaik/babelfee/newoffer/doit");
    expect(keys).toContain("GET /tokens/check/{tokenId}/{tokenName}");
    expect(keys).toContain("GET /tokens/prices/{tokenId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TokenJayClient", () => {
  test("getPeersList sends query parameters to /peers/list", async () => {
    const { fetch, calls } = mockFetch(() =>
      json([
        {
          blockHeight: 10,
          blockchainApi: true,
          headerHeight: 10,
          lastSeen: 1,
          name: "peer-1",
          openRestApi: true,
          responseTime: 5,
          url: "https://peer.test",
        },
      ])
    );
    const client = new TokenJayClient({ fetch });
    const peers = await client.getPeersList({ unreachable: false, limit: 7 });
    expect(peers).toHaveLength(1);
    expect(peers[0]?.name).toBe("peer-1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.tokenjay.app");
    expect(url.pathname).toBe("/peers/list");
    expect(url.searchParams.get("unreachable")).toBe("false");
    expect(url.searchParams.get("limit")).toBe("7");
    expect(calls[0]?.method).toBe("GET");
  });

  test("path parameters are encoded for token checks and prices", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/tokens/check") ? json({ genuine: 1 }) : json(tokenPrice)
    );
    const client = createClient({ fetch });
    const check = await client.checkToken("abc123", "SigUSD");
    expect(check.genuine).toBe(1);
    const price = await client.getTokenPrice("abc123");
    expect(price.displayName).toBe("SigUSD");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/tokens/check/abc123/SigUSD",
      "/tokens/prices/abc123",
    ]);
  });

  test("addPaymentRequest sends a JSON body with the right headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ergoPayUrl: "ergopay://x", requestId: "req-1" })
    );
    const client = new TokenJayClient({ fetch });
    const result = await client.addPaymentRequest({
      nanoErg: 1_000_000,
      receiverAddress: "9abc",
      message: "thanks",
    });
    expect(result.requestId).toBe("req-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      nanoErg: 1_000_000,
      receiverAddress: "9abc",
      message: "thanks",
    });
  });

  test("exchange helpers forward query parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/info")
        ? json({
            bankFeeAmount: 1,
            bankFeeDescription: "bank",
            ergAmount: 2,
            ergAmountDescription: "erg",
            exchangeRate: 3,
            jayFeeAmount: 4,
            jayFeeDescription: "jay",
            totalAmount: 5,
          })
        : json({ reducedTx: "abc" })
    );
    const client = new TokenJayClient({ fetch });
    const pay = await client.doSigmaUsdExchange({ amount: 100, address: "9abc", executionFee: 2 });
    expect(pay.reducedTx).toBe("abc");
    const info = await client.calcSigmaRsvExchange(50);
    expect(info.totalAmount).toBe(5);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/sigusd/exchange/");
    expect(first.searchParams.get("amount")).toBe("100");
    expect(first.searchParams.get("executionFee")).toBe("2");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/sigrsv/exchange/50/info");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new TokenJayClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getBurningTransaction("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getTokenPrice("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/tokens/prices/{tokenId}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    expect(() =>
      new TokenJayClient({ baseUrl: "ftp://example.test" }).buildUrl("/ageusd/info")
    ).toThrow("Unsupported protocol");
    const client = new TokenJayClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/ageusd/info").toString()).toBe("https://example.test/api/ageusd/info");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ reserveRatio: 400, sigRsvPrice: 1, sigUsdPrice: 1 })
    );
    const client = new TokenJayClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const info = await client.getAgeUsdInfo();
    expect(info.reserveRatio).toBe(400);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TokenJayClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSigmaUsdPrice().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new TokenJayClient({ fetch, maxRetries: 3 });
    await expect(client.getPaymentState("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TokenJayClient({ fetch, maxRetries: 0 });
    await expect(client.listBlocked()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and rejects CRLF injection", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new TokenJayClient({ fetch, headers: { "X-Trace": "abc" } });
    await client.listGenuine();
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    const bad = new TokenJayClient({
      fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(bad.listGenuine()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    const bodyTools = new Set([
      "do_create_babel_box",
      "replace_token_amount_inputs",
      "prepare_burn_transaction",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      if (bodyTools.has(tool.name)) {
        expect(tool.inputSchema.safeParse("not-an-object").success).toBe(false);
        expect(tool.inputSchema.safeParse({ tokenId: "abc123" }).success).toBe(true);
      } else {
        expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      }
    }
  });

  test("get_age_usd_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ reserveRatio: 400, sigRsvPrice: 2, sigUsdPrice: 1 }));
    const tools = createMcpTools(new TokenJayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_age_usd_info");
    if (!tool) {
      throw new Error("get_age_usd_info tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      "{\"reserveRatio\":400,\"sigRsvPrice\":2,\"sigUsdPrice\":1}"
    );
  });

  test("check_token validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new TokenJayClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("check_token", { tokenId: "abc123" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("check_token", { tokenId: "../secret", tokenName: "x" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("check_token", { tokenId: "abc123", tokenName: "SigUSD" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TokenJayClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-tokenjay.app-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
