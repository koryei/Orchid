import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(50);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(50);
    expect(keys).toContain("POST /");
    expect(keys).toContain("GET /ins/addr/{address}/utxo");
    expect(keys).toContain("GET /ntp1/tokenmetadata/{tokenid}/{utxo}");
    expect(keys).toContain("GET /testnet/faucet");
    expect(keys).toContain("GET /testnet/ntp1/transactioninfo/{txid}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAddressBalance requests the address path and decodes a number", async () => {
    const { fetch, calls } = mockFetch(() => json(123456789));
    const client = new OrchidClient({ fetch });
    const balance = await client.getAddressBalance("Nabc123");
    expect(balance).toBe(123456789);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://ntp1node.nebl.io/ins/addr/Nabc123/balance");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("percent-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ rawtx: "0100" }));
    const client = createClient({ fetch });
    await client.getRawTx("aa/bb cc");
    expect(calls[0]?.url).toBe("https://ntp1node.nebl.io/ins/rawtx/aa%2Fbb%20cc");
  });

  test("getTokenMetadataOfUtxo forwards verbosity and keeps both path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ tokenId: "t1" }));
    const client = new OrchidClient({ fetch });
    await client.getTokenMetadataOfUtxo("token1", "utxo1", { verbosity: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ntp1/tokenmetadata/token1/utxo1");
    expect(url.searchParams.get("verbosity")).toBe("2");
  });

  test("getTxs omits unset query parameters and passes pageNum", async () => {
    const { fetch, calls } = mockFetch(() => json({ pagesTotal: 1, txs: [] }));
    const client = new OrchidClient({ fetch });
    await client.getTxs({ address: "Nabc", pageNum: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("address")).toBe("Nabc");
    expect(url.searchParams.get("pageNum")).toBe("2");
    expect(url.searchParams.has("block")).toBe(false);
  });

  test("sendTx posts a JSON body with the raw transaction", async () => {
    const { fetch, calls } = mockFetch(() => json({ txid: "deadbeef" }));
    const client = new OrchidClient({ fetch });
    const result = await client.sendTx({ rawtx: "0100000001" });
    expect(result.txid).toBe("deadbeef");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://ntp1node.nebl.io/ins/tx/send");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ rawtx: "0100000001" }));
  });

  test("jsonRpc posts to the root path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "neblio-apis", result: { blocks: 1 } }));
    const client = new OrchidClient({ fetch });
    const response = await client.jsonRpc({
      id: "neblio-apis",
      jsonrpc: "1.0",
      method: "getstakinginfo",
      params: [],
    });
    expect(response.result).toEqual({ blocks: 1 });
    expect(calls[0]?.url).toBe("https://ntp1node.nebl.io/");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      id: "neblio-apis",
      jsonrpc: "1.0",
      method: "getstakinginfo",
      params: [],
    });
  });

  test("testnetGetFaucet forwards address and amount", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "success", data: { txId: "abc" } }));
    const client = new OrchidClient({ fetch });
    await client.testnetGetFaucet({ address: "Tabc", amount: 1500000000 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/testnet/faucet");
    expect(url.searchParams.get("address")).toBe("Tabc");
    expect(url.searchParams.get("amount")).toBe("1500000000");
  });

  test("honours a custom baseUrl and normalises the trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json({ hash: "b1" }));
    const client = new OrchidClient({ fetch, baseUrl: "http://127.0.0.1:6326/" });
    await client.getBlock("hash-1");
    expect(calls[0]?.url).toBe("http://127.0.0.1:6326/ins/block/hash-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(42)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAddressBalance("Nabc")).resolves.toBe(42);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSync().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBlockIndex(1)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSync()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/ins/sync")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getSync()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(50);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(50);
    expect(keys).toContain("POST /");
    expect(keys).toContain("GET /testnet/ntp1/tokenmetadata/{tokenid}/{utxo}");
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_address_balance handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(777));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((item) => item.name === "get_address_balance");
    if (!entry) {
      throw new Error("get_address_balance tool missing");
    }
    const result = await entry.handler({ address: "Nabc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("777");
    expect(calls[0]?.url).toBe("https://ntp1node.nebl.io/ins/addr/Nabc/balance");
  });

  test("get_token_metadata_of_utxo validates input and forwards verbosity", async () => {
    const { fetch, calls } = mockFetch(() => json({ tokenId: "t1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_token_metadata_of_utxo", { tokenid: "t1" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_token_metadata_of_utxo", {
      tokenid: "t1",
      utxo: "u1",
      verbosity: 1,
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ntp1/tokenmetadata/t1/u1");
    expect(url.searchParams.get("verbosity")).toBe("1");
  });

  test("send_tx handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("send_tx", { rawtx: "0100" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("json_rpc handler rejects malformed RPC payloads", async () => {
    const { fetch } = mockFetch(() => json({ id: "neblio-apis" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("json_rpc", { id: "neblio-apis", method: "getinfo" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("json_rpc", {
      id: "neblio-apis",
      jsonrpc: "1.0",
      method: "getinfo",
      params: [],
    });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(50);
  });
});
