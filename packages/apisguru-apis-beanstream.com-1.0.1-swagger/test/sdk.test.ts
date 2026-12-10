import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PaymentRequest,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const paymentBody: PaymentRequest = {
  amount: 12.5,
  payment_method: "card",
  card: { name: "Jane Doe", number: "5100000010001004", expiry_month: "02", expiry_year: "30" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /payments",
      "GET /payments/{transId}",
      "POST /payments/{transId}/completions",
      "POST /payments/{transId}/returns",
      "POST /payments/{transId}/void",
      "POST /profiles",
      "DELETE /profiles/{profileId}",
      "GET /profiles/{profileId}",
      "PUT /profiles/{profileId}",
      "GET /profiles/{profileId}/cards",
      "POST /profiles/{profileId}/cards",
      "DELETE /profiles/{profileId}/cards/{cardId}",
      "PUT /profiles/{profileId}/cards/{cardId}",
      "POST /reports",
      "POST /scripts/tokenization/tokens",
    ]);
    expect(new Set(keys).size).toBe(15);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createPayment posts JSON to /payments with basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "100000001", approved: 1 }));
    const client = new OrchidClient({ fetch, merchantId: "merchant", apiKey: "secret" });
    const response = await client.createPayment(paymentBody);
    expect(response.approved).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://www.beanstream.com/api/v1/payments");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")?.startsWith("Basic ")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ amount: 12.5, payment_method: "card" });
  });

  test("getPayment substitutes the transId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, approved: true, amount: 10 }));
    const client = new OrchidClient({ fetch });
    const tx = await client.getPayment(42);
    expect(tx.approved).toBe(true);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://www.beanstream.com/api/v1/payments/42");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("completePreAuth, returnPayment and voidTransaction hit the nested payment paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ approved: 1 }));
    const client = new OrchidClient({ fetch });
    await client.completePreAuth(7, paymentBody);
    await client.returnPayment(7, { amount: 5 });
    await client.voidTransaction(7, { amount: 5 });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /api/v1/payments/7/completions",
      "POST /api/v1/payments/7/returns",
      "POST /api/v1/payments/7/void",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ amount: 5 });
  });

  test("profile CRUD uses the right verbs and paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 1, customer_code: "ABC123" }));
    const client = new OrchidClient({ fetch });
    await client.createProfile({ token: { name: "Jane", code: "tok-1" } });
    await client.getProfile("ABC123");
    await client.updateProfile("ABC123", { comment: "vip" });
    await client.deleteProfile("ABC123");
    await client.getProfileCards("ABC123");
    await client.addProfileCard("ABC123", { number: "5100000010001004" });
    await client.updateProfileCard("ABC123", 2, { expiry_year: "31" });
    await client.deleteProfileCard("ABC123", 2);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /api/v1/profiles",
      "GET /api/v1/profiles/ABC123",
      "PUT /api/v1/profiles/ABC123",
      "DELETE /api/v1/profiles/ABC123",
      "GET /api/v1/profiles/ABC123/cards",
      "POST /api/v1/profiles/ABC123/cards",
      "PUT /api/v1/profiles/ABC123/cards/2",
      "DELETE /api/v1/profiles/ABC123/cards/2",
    ]);
  });

  test("searchTransactions posts the paging query to /reports", async () => {
    const { fetch, calls } = mockFetch(() => json({ records: [{ trn_id: 1 }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.searchTransactions({
      name: "Search",
      start_date: "2015-04-22T10:03:19",
      end_date: "2015-04-23T10:03:19",
      start_row: 1,
      end_row: 2,
      criteria: [{ field: 1, operator: "%3D", value: "APPROVED" }],
    });
    expect(result.records?.[0]?.trn_id).toBe(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/reports");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ start_row: 1, end_row: 2 });
  });

  test("tokenizeCard targets the tokenization host outside the API root", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "abc", code: "1", version: 1 }));
    const client = new OrchidClient({ fetch });
    const response = await client.tokenizeCard({
      number: "5100000010001004",
      expiry_month: "02",
      expiry_year: "30",
      cvd: "123",
    });
    expect(response.token).toBe("abc");
    expect(calls[0]?.url).toBe("https://www.beanstream.com/scripts/tokenization/tokens");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "1", approved: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createPayment(paymentBody)).resolves.toMatchObject({ approved: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 30, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPayment(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 30, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 402 declines", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 7, message: "DECLINE" }, 402));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createPayment(paymentBody)).rejects.toThrow("HTTP 402");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProfile("ABC")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getProfileCards("ABC", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("guards URL construction against unsupported protocols and missing params", () => {
    const client = createClient({ baseUrl: "ftp://example.test/api" });
    expect(() => client.buildUrl("/payments")).toThrow("Unsupported protocol");
    const httpsClient = createClient();
    expect(() => httpsClient.buildUrl("/payments/{transId}")).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getProfile("ABC")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("get_payment handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ id: 9, approved: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_payment");
    if (!tool) {
      throw new Error("get_payment tool missing");
    }
    const result = await tool.handler({ transId: 9 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":9,"approved":true}');
  });

  test("create_payment validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 1, message: "Invalid key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_payment", { amount: -1, payment_method: "card" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_payment", { amount: 1, payment_method: "card" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_profile requires exactly one of card or token", async () => {
    const { fetch } = mockFetch(() => json({ code: 1, customer_code: "ABC" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const none = await server.callTool("create_profile", { comment: "x" });
    expect(none.isError).toBe(true);
    const both = await server.callTool("create_profile", {
      card: { name: "Jane", number: "5100000010001004", expiry_month: "02", expiry_year: "30" },
      token: { name: "Jane", code: "tok" },
    });
    expect(both.isError).toBe(true);
    const ok = await server.callTool("create_profile", { token: { name: "Jane", code: "tok" } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("ABC");
  });

  test("tokenize_card and search_transactions handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/tokens") ? json({ token: "tok-9" }) : json({ records: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const token = await server.callTool("tokenize_card", {
      number: "5100000010001004",
      expiry_month: "02",
      expiry_year: "30",
      cvd: "123",
    });
    expect(token.content[0]?.text).toBe('{"token":"tok-9"}');
    const search = await server.callTool("search_transactions", {
      name: "Search",
      start_date: "2015-04-22T10:03:19",
      end_date: "2015-04-23T10:03:19",
      start_row: 1,
      end_row: 2,
    });
    expect(search.content[0]?.text).toBe('{"records":[]}');
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/scripts/tokenization/tokens",
      "/api/v1/reports",
    ]);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-beanstream.com-1.0.1-swagger");
  });
});
