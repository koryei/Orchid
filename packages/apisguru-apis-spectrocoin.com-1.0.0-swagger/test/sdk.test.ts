import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeOrderForm,
  type FetchLike,
  type OrderInformation,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ORDER: OrderInformation = {
  depositAddress: "1DepositAddress",
  orderId: "order-1",
  orderRequestId: 42,
  payAmount: 10,
  payCurrency: "EUR",
  receiveAmount: 0.0002,
  receiveCurrency: "BTC",
  redirectUrl: "https://spectrocoin.com/pay/42",
  validUntil: 1_700_000_000,
};

const REQUIRED = {
  apiId: 1,
  merchantId: 2,
  payCurrency: "EUR",
  receiveCurrency: "BTC",
  sign: "signature",
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /api/createOrder"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("createOrder");
  });
});

describe("OrchidClient", () => {
  test("createOrder posts a form-encoded body and decodes the order", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const client = new OrchidClient({ fetch });
    const order = await client.createOrder(REQUIRED);
    expect(order).toEqual(ORDER);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://spectrocoin.com/api/merchant/1/api/createOrder");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("apiId")).toBe("1");
    expect(form.get("merchantId")).toBe("2");
    expect(form.get("payCurrency")).toBe("EUR");
    expect(form.get("receiveCurrency")).toBe("BTC");
    expect(form.get("sign")).toBe("signature");
  });

  test("createOrder forwards optional fields and honours a custom base url", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const client = createClient({ fetch, baseUrl: "https://example.test/merchant/" });
    await client.createOrder({
      ...REQUIRED,
      culture: "lt",
      description: "Order description",
      payAmount: 12.5,
      receiveAmount: 0.5,
      orderId: "custom-id",
      callbackUrl: "https://merchant.test/callback",
      successUrl: "https://merchant.test/success",
      failureUrl: "https://merchant.test/failure",
      payerEmail: "payer@example.test",
      payerName: "Payer",
      payerSurname: "Surname",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/merchant/api/createOrder");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("culture")).toBe("lt");
    expect(form.get("payAmount")).toBe("12.5");
    expect(form.get("orderId")).toBe("custom-id");
    expect(form.get("payerEmail")).toBe("payer@example.test");
    expect(form.get("payerSurname")).toBe("Surname");
  });

  test("encodeOrderForm skips empty values", () => {
    const form = encodeOrderForm({ ...REQUIRED, description: "", orderId: undefined });
    expect(form.has("description")).toBe(false);
    expect(form.has("orderId")).toBe(false);
    expect(form.toString()).toBe(
      "apiId=1&merchantId=2&payCurrency=EUR&receiveCurrency=BTC&sign=signature"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createOrder(REQUIRED)).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createOrder(REQUIRED).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad signature" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createOrder(REQUIRED)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createOrder(REQUIRED)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.createOrder(REQUIRED, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base urls", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/createOrder")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(ORDER));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nB: c" }, maxRetries: 0 });
    await expect(client.createOrder(REQUIRED)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /api/createOrder"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_order handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_order");
    if (!tool) {
      throw new Error("create_order tool missing");
    }
    const result = await tool.handler(REQUIRED);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ORDER));
    expect(calls).toHaveLength(1);
  });

  test("create_order validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad signature" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_order", { apiId: -1 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_order", REQUIRED);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ORDER)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("create_order");
  });
});
