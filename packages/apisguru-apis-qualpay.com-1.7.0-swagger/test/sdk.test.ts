import { describe, expect, test } from "bun:test";
import {
  ApiError,
  QualpayClient,
  SDK_ENDPOINTS,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /ardef",
      "POST /auth",
      "POST /batchClose",
      "POST /capture/{pgIdOrig}",
      "POST /credit",
      "POST /emailReceipt/{pgId}",
      "POST /expireToken",
      "POST /force",
      "POST /recharge/{pgIdOrig}",
      "POST /refund/{pgIdOrig}",
      "POST /sale",
      "POST /tokenize",
      "POST /verify",
      "POST /void/{pgIdOrig}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("QualpayClient", () => {
  test("sale posts a JSON body to /sale and decodes the transaction response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pg_id: "abc", rcode: "000", rmsg: "Approved T37500", auth_code: "T37500" })
    );
    const client = new QualpayClient({ fetch });
    const result = await client.sale({ merchant_id: 1234, amt_tran: 19.99, card_number: "4111111111111111" });
    expect(result.rcode).toBe("000");
    expect(result.auth_code).toBe("T37500");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api-test.qualpay.com/pg/sale");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      merchant_id: 1234,
      amt_tran: 19.99,
      card_number: "4111111111111111",
    });
  });

  test("capture substitutes and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ rcode: "000", pg_id: "cap" }));
    const client = createClient({ fetch });
    await client.capture("pg/id 42", { merchant_id: 1, amt_tran: 5 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pg/capture/pg%2Fid%2042");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ merchant_id: 1, amt_tran: 5 });
  });

  test("emailReceipt and void hit their templated paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ rcode: "000" }));
    const client = new QualpayClient({ fetch });
    await client.emailReceipt("pg-1", { merchant_id: 2, email_address: ["a@b.co"] });
    await client.voidTransaction("pg-2", { merchant_id: 2 });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/pg/emailReceipt/pg-1",
      "/pg/void/pg-2",
    ]);
  });

  test("sends HTTP Basic authorization when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ rcode: "000" }));
    const client = new QualpayClient({ fetch, username: "key", password: "secret" });
    await client.batchClose({ merchant_id: 7 });
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("key:secret")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ rmsg: "slow down" }, 429, { "Retry-After": "0" }) : json({ rcode: "000" })
    );
    const client = new QualpayClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.verify({ merchant_id: 1, card_number: "4111111111111111" })).resolves.toEqual({
      rcode: "000",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ rmsg: "down" }, 503));
    const client = new QualpayClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tokenize({ merchant_id: 1, exp_date: "0921" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ rmsg: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a declined 402 response", async () => {
    const { fetch, calls } = mockFetch(() => json({ rcode: "005", rmsg: "Decline" }, 402));
    const client = new QualpayClient({ fetch, maxRetries: 3 });
    await expect(client.authorize({ merchant_id: 1 })).rejects.toThrow("HTTP 402");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new QualpayClient({ fetch, maxRetries: 0 });
    await expect(client.getCardType({ merchant_id: 1, card_number: "4111" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new QualpayClient({ baseUrl: "ftp://example.test/pg" });
    expect(() => client.buildUrl("/sale")).toThrow("Unsupported protocol");
    const httpClient = new QualpayClient({ baseUrl: "https://example.test/pg" });
    expect(() => httpClient.buildUrl("/capture/{pgIdOrig}")).toThrow("Missing path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new QualpayClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.refund("pg-1", { merchant_id: 1, amt_tran: 1 }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sale tool executes the SDK call through the handler", async () => {
    const { fetch } = mockFetch(() => json({ rcode: "000", rmsg: "Approved" }));
    const tools = createMcpTools(new QualpayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sale");
    if (!tool) {
      throw new Error("sale tool missing");
    }
    const result = await tool.handler({ merchant_id: 1, amt_tran: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ rcode: "000", rmsg: "Approved" }));
  });

  test("capture tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ rmsg: "Invalid PG Identifier" }, 400));
    const server = createMcpServer(new QualpayClient({ fetch }));
    const invalid = await server.callTool("capture_authorized_transaction", {
      merchant_id: 1,
      amt_tran: 1,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("capture_authorized_transaction", {
      merchant_id: 1,
      pgIdOrig: "pg-1",
      amt_tran: 1,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("recharge tool forwards the path parameter and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ rcode: "000" }));
    const tools = createMcpTools(new QualpayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "recharge_transaction");
    if (!tool) {
      throw new Error("recharge tool missing");
    }
    await tool.handler({ merchant_id: 9, pgIdOrig: "orig-1", amt_tran: 3.5 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pg/recharge/orig-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ merchant_id: 9, amt_tran: 3.5 });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new QualpayClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});
