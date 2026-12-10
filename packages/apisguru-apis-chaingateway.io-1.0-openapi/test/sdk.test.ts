import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const EXPECTED_ENDPOINTS = [
  "POST /clearAddress",
  "POST /deleteAddress",
  "POST /exportAddress",
  "POST /getBlock",
  "POST /getEthereumBalance",
  "POST /getExchangeRate",
  "POST /getGasPrice",
  "POST /getLastBlockNumber",
  "POST /getToken",
  "POST /getTokenBalance",
  "POST /getTransactions",
  "POST /importAddress",
  "POST /listAddresses",
  "POST /listFailedIPNs",
  "POST /listSubscribedAddresses",
  "POST /newAddress",
  "POST /resendFailedIPN",
  "POST /sendEthereum",
  "POST /sendToken",
  "POST /subscribeAddress",
  "POST /unsubscribeAddress",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getExchangeRate posts JSON to /getExchangeRate with auth and content headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true, currency: "eur", rate: 321.2 }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.getExchangeRate({ currency: "eur" });
    expect(result).toEqual({ ok: true, currency: "eur", rate: 321.2 });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe("https://eu.eth.chaingateway.io/v1/getExchangeRate");
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("client-key");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ currency: "eur" });
  });

  test("getGasPrice sends an empty object body and honours a per-call key", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true, gasprice: 70 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getGasPrice({ apiKey: "call-key" });
    expect(result).toEqual({ ok: true, gasprice: 70 });
    const call = calls[0];
    expect(call?.url).toBe("https://example.test/api/getGasPrice");
    expect(call?.headers.get("Authorization")).toBe("call-key");
    expect(call?.body).toBe("{}");
  });

  test("every typed method targets its declared path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const body: JsonObject = { sample: "value" };
    await client.clearAddress(body);
    await client.deleteAddress(body);
    await client.exportAddress(body);
    await client.getBlock(body);
    await client.getEthereumBalance(body);
    await client.getExchangeRate(body);
    await client.getGasPrice();
    await client.getLastBlockNumber();
    await client.getToken(body);
    await client.getTokenBalance(body);
    await client.getTransactions(body);
    await client.importAddress(body);
    await client.listAddresses();
    await client.listFailedIPNs();
    await client.listSubscribedAddresses();
    await client.newAddress(body);
    await client.resendFailedIPN(body);
    await client.sendEthereum(body);
    await client.sendToken(body);
    await client.subscribeAddress(body);
    await client.unsubscribeAddress(body);
    const paths = calls.map((call) => new URL(call.url).pathname.replace("/v1", ""));
    expect(paths).toEqual(EXPECTED_ENDPOINTS.map((key) => key.split(" ")[1] ?? ""));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAddresses()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFailedIPNs().catch((err: unknown) => err);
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
    await expect(client.getLastBlockNumber()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSubscribedAddresses()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a non-object JSON payload", async () => {
    const { fetch } = mockFetch(() => json([1, 2, 3]));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getToken({ contractaddress: "0x1" })).rejects.toThrow(
      "Expected a JSON object response"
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
    await expect(client.listAddresses({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/getGasPrice")).toThrow(
      "Unsupported protocol"
    );
  });

  test("blocks path traversal escaping the base URL prefix", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(() => client.buildUrl("/../evil")).toThrow("Path escapes base URL prefix");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nB: c" }, maxRetries: 0 });
    await expect(client.getGasPrice()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_exchange_rate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true, currency: "usd", rate: 300 }));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "get_exchange_rate");
    if (!tool) {
      throw new Error("get_exchange_rate tool missing");
    }
    const result = await tool.handler({ currency: "usd" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"ok\":true,\"currency\":\"usd\",\"rate\":300}");
    expect(calls[0]?.headers.get("Authorization")).toBe("k");
  });

  test("send_ethereum validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("send_ethereum", { from: "0xa", to: "0xb" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("password: Required");
    const failure = await server.callTool("send_ethereum", {
      from: "0xa",
      to: "0xb",
      password: "pw",
      amount: 1,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
