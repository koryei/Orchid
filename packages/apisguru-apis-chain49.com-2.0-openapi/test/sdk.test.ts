import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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
  test("covers every OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /{blockchain}/v2/sendtx/");
    expect(keys).toContain("GET /{blockchain}/v2/tickers-list/");
  });
});

describe("OrchidClient", () => {
  test("getAvailableBlockchains returns the blockchain list from the root path", async () => {
    const { fetch, calls } = mockFetch(() => json(["bitcoin", "ethereum"]));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await expect(client.getAvailableBlockchains()).resolves.toEqual(["bitcoin", "ethereum"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.chain49.com/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-API-Key")).toBe("secret-key");
  });

  test("getAddressV2 encodes path params and forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ address: "D5Z", txs: 3 }));
    const client = createClient({ fetch });
    const result = await client.getAddressV2("bitcoin", "D5Z/7 X", {
      page: 2,
      pageSize: 50,
      details: "txids",
      secondary: "usd",
    });
    expect(result).toEqual({ address: "D5Z", txs: 3 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bitcoin/v2/address/D5Z%2F7%20X");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("details")).toBe("txids");
    expect(url.searchParams.get("secondary")).toBe("usd");
  });

  test("postSendTxV2 sends the transaction hex as a plain-text body", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "abc123" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.postSendTxV2("bitcoin", "0100000001ff");
    expect(result).toEqual({ result: "abc123" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://example.test/api/bitcoin/v2/sendtx/");
    expect(calls[0]?.body).toBe("0100000001ff");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain");
  });

  test("getXpubV2 forwards paging and token filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ balance: "90000000", usedTokens: 2 }));
    const client = new OrchidClient({ fetch });
    await client.getXpubV2("dogecoin", "dgub8sbe5M", { page: 1, pageSize: 10, tokens: "used", details: "txs" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/dogecoin/v2/xpub/dgub8sbe5M");
    expect(url.searchParams.get("tokens")).toBe("used");
    expect(url.searchParams.get("details")).toBe("txs");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("getUTXOV2 only sends confirmed when it is defined", async () => {
    const { fetch, calls } = mockFetch(() => json([{ txid: "aa", vout: 0, value: "1" }]));
    const client = new OrchidClient({ fetch });
    const utxos = await client.getUTXOV2("bitcoin", "bc1qxyz");
    expect(utxos).toHaveLength(1);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.searchParams.has("confirmed")).toBe(false);
    await client.getUTXOV2("bitcoin", "bc1qxyz", { confirmed: true });
    const second = new URL(calls[1]?.url ?? "");
    expect(second.searchParams.get("confirmed")).toBe("true");
  });

  test("getMempoolV2 keeps the mandatory trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json({ mempool: [], mempoolSize: 0 }));
    const client = new OrchidClient({ fetch });
    await client.getMempoolV2("ethereum", { pageSize: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ethereum/v2/mempool/");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["bitcoin"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAvailableBlockchains()).resolves.toEqual(["bitcoin"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBlockchain("bitcoin").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTransactionV2("bitcoin", "abc")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTickersV2("bitcoin")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBlockchain("bitcoin", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getAvailableBlockchains()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("empty path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getTransactionV2("bitcoin", "")).rejects.toThrow("Empty path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_available_blockchains handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["bitcoin"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_available_blockchains");
    if (!tool) {
      throw new Error("get_available_blockchains tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"bitcoin\"]");
  });

  test("get_block_v2 handler forwards params and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ hash: "00aa", height: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("get_block_v2", { blockchain: "bitcoin", blockHashOrHeight: 1, page: 2 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bitcoin/v2/block/1");
    expect(url.searchParams.get("page")).toBe("2");

    const failing = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ message: "bad key" }, 401)).fetch }));
    const failure = await failing.callTool("get_block_v2", { blockchain: "bitcoin", blockHashOrHeight: "00aa" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("invalid tool input is rejected by the Zod schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const missing = await server.callTool("get_transaction_v2", { blockchain: "bitcoin" });
    expect(missing.isError).toBe(true);
    const extra = await server.callTool("get_transaction_v2", { blockchain: "bitcoin", txId: "abc", extra: 1 });
    expect(extra.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
