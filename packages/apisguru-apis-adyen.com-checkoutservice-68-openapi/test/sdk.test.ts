import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, createClient, type ClientConfig } from "../src/client.js";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp.js";

interface RecordedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failuresLeft = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const body = await req.text();
      recorded.push({ method: req.method, path: url.pathname, query: url.searchParams, headers: req.headers, body });

      if (failuresLeft > 0) {
        failuresLeft -= 1;
        return new Response(JSON.stringify({ errorCode: "905", message: "unavailable", status: 503 }), {
          status: 503,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }

      if (url.pathname === "/paymentLinks/missing") {
        return Response.json({ errorCode: "101", message: "unknown link", status: 404 }, { status: 404 });
      }
      if (url.pathname === "/payments/boom/captures") {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.pathname === "/payments/empty/captures") {
        return new Response(null, { status: 200 });
      }

      if (req.method === "GET") {
        if (url.pathname.startsWith("/sessions/")) {
          return Response.json({
            id: url.pathname.slice("/sessions/".length),
            status: url.searchParams.get("sessionResult"),
          });
        }
        if (url.pathname.startsWith("/paymentLinks/")) {
          return Response.json({ id: url.pathname.slice("/paymentLinks/".length), status: "active" });
        }
      }

      return Response.json(
        { ok: true, method: req.method, path: url.pathname },
        { status: req.method === "POST" ? 201 : 200 }
      );
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: ClientConfig = {}) {
  return createClient({ baseUrl, apiKey: "test-key", maxRetries: 2, baseDelayMs: 1, ...overrides });
}

function lastRequest(): RecordedRequest {
  const req = recorded[recorded.length - 1];
  if (!req) {
    throw new Error("no request recorded");
  }
  return req;
}

async function caughtError(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("endpoint manifest", () => {
  test("covers all 23 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(23);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain("POST /payments");
    expect(keys).toContain("PATCH /paymentLinks/{linkId}");
    expect(keys).toContain("GET /sessions/{sessionId}");
  });

  test("every SDK endpoint has a matching MCP tool with schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("payments", () => {
  test("starts a transaction with JSON body, API key and idempotency key", async () => {
    const res = await client().payments(
      { amount: { currency: "EUR", value: 1000 }, merchantAccount: "M" },
      { idempotencyKey: "idem-1" }
    );
    expect(res.ok).toBe(true);
    const req = lastRequest();
    expect(req.method).toBe("POST");
    expect(req.path).toBe("/payments");
    expect(req.headers.get("x-api-key")).toBe("test-key");
    expect(req.headers.get("idempotency-key")).toBe("idem-1");
    expect(req.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(req.body)).toEqual({ amount: { currency: "EUR", value: 1000 }, merchantAccount: "M" });
  });

  test("submits payment details and verifies a payment result", async () => {
    const c = client();
    await c.paymentsDetails({ details: { redirectResult: "abc" } });
    expect(lastRequest().path).toBe("/payments/details");
    await c.verifyPaymentResult({ payload: "sdk-payload" });
    expect(lastRequest().path).toBe("/payments/result");
    expect(JSON.parse(lastRequest().body)).toEqual({ payload: "sdk-payload" });
  });

  test("runs the modification endpoints against a psp reference", async () => {
    const c = client();
    await c.updateAuthorisedAmount("PSP1", { amount: { currency: "EUR", value: 2500 } });
    expect(lastRequest().path).toBe("/payments/PSP1/amountUpdates");
    await c.cancelAuthorisedPaymentByPspReference("PSP1", { merchantAccount: "M" });
    expect(lastRequest().path).toBe("/payments/PSP1/cancels");
    await c.captureAuthorisedPayment("PSP1", { merchantAccount: "M" });
    expect(lastRequest().path).toBe("/payments/PSP1/captures");
    await c.refundCapturedPayment("PSP1", { merchantAccount: "M" });
    expect(lastRequest().path).toBe("/payments/PSP1/refunds");
    await c.refundOrCancelPayment("PSP1", { merchantAccount: "M" });
    expect(lastRequest().path).toBe("/payments/PSP1/reversals");
  });

  test("creates a session and reads its result with the sessionResult query", async () => {
    const c = client();
    await c.sessions({ amount: { currency: "EUR", value: 100 }, countryCode: "NL", merchantAccount: "M" });
    expect(lastRequest().path).toBe("/sessions");
    const result = await c.getResultOfPaymentSession("CS123", "completed");
    expect(result.id).toBe("CS123");
    expect(result.status).toBe("completed");
    expect(lastRequest().query.get("sessionResult")).toBe("completed");
  });
});

describe("payment links, methods and utility", () => {
  test("creates, reads and updates a payment link", async () => {
    const c = client();
    await c.paymentLinks({ merchantAccount: "M", amount: { currency: "EUR", value: 900 } });
    expect(lastRequest().method).toBe("POST");
    const link = await c.getPaymentLink("PL1");
    expect(link.id).toBe("PL1");
    await c.updatePaymentLink("PL1", { status: "expired" });
    expect(lastRequest().method).toBe("PATCH");
    expect(lastRequest().path).toBe("/paymentLinks/PL1");
  });

  test("calls payment methods, gift card balance, card details, orders, donations and apple pay", async () => {
    const c = client();
    await c.paymentMethods({ merchantAccount: "M" });
    expect(lastRequest().path).toBe("/paymentMethods");
    await c.getBalanceOfGiftCard({ merchantAccount: "M", paymentMethod: { type: "givex" } });
    expect(lastRequest().path).toBe("/paymentMethods/balance");
    await c.cardDetails({ cardNumber: "411111", merchantAccount: "M" });
    expect(lastRequest().path).toBe("/cardDetails");
    await c.orders({ merchantAccount: "M", amount: { currency: "EUR", value: 2500 } });
    expect(lastRequest().path).toBe("/orders");
    await c.cancelOrder({ merchantAccount: "M", order: { pspReference: "1" } });
    expect(lastRequest().path).toBe("/orders/cancel");
    await c.donations({ merchantAccount: "M", donationAccount: "CHARITY" });
    expect(lastRequest().path).toBe("/donations");
    await c.originKeys({ originDomains: ["https://example.com"] });
    expect(lastRequest().path).toBe("/originKeys");
    await c.paymentSession({ merchantAccount: "M", channel: "Web" });
    expect(lastRequest().path).toBe("/paymentSession");
    await c.getApplePaySession({ domainName: "example.com", merchantIdentifier: "id", displayName: "Shop" });
    expect(lastRequest().path).toBe("/applePay/sessions");
    await c.cancelAuthorisedPayment({ merchantAccount: "M", reference: "ref-1" });
    expect(lastRequest().path).toBe("/cancels");
  });
});

describe("errors and resilience", () => {
  test("raises ApiError with the parsed body on 404", async () => {
    const error = await caughtError(() => client().getPaymentLink("missing"));
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ errorCode: "101", message: "unknown link", status: 404 });
  });

  test("retries on 503 and eventually succeeds", async () => {
    failuresLeft = 2;
    const res = await client().paymentMethods({ merchantAccount: "M" });
    failuresLeft = 0;
    expect(res.ok).toBe(true);
    expect(res.path).toBe("/paymentMethods");
  });

  test("rejects unsafe path parameters before issuing a request", async () => {
    const before = recorded.length;
    const traversal = await caughtError(() => client().captureAuthorisedPayment("../admin", {}));
    expect(traversal).toBeInstanceOf(Error);
    expect((traversal as Error).message).toContain("Unsafe path parameter");
    const crlf = await caughtError(() => client().captureAuthorisedPayment("PSP\r\nX-Injected: 1", {}));
    expect(crlf).toBeInstanceOf(Error);
    expect((crlf as Error).message).toContain("Unsafe path parameter");
    expect(recorded.length).toBe(before);
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const missing = await caughtError(() =>
      (
        client() as unknown as { refundCapturedPayment: (psp: undefined, body: object) => Promise<unknown> }
      ).refundCapturedPayment(undefined, {})
    );
    expect(missing).toBeInstanceOf(Error);
    expect((missing as Error).message).toContain("Missing required path parameter");
    const protocol = await caughtError(() => createClient({ baseUrl: "ftp://example.com" }).paymentMethods({}));
    expect((protocol as Error).message).toContain("Unsupported protocol");
  });

  test("throws on malformed JSON in a successful response and tolerates an empty body", async () => {
    const malformed = await caughtError(() => client().captureAuthorisedPayment("boom", {}));
    expect(malformed).toBeInstanceOf(ApiError);
    expect((malformed as ApiError).message).toContain("Malformed JSON");
    const empty = await client().captureAuthorisedPayment("empty", {});
    expect(empty).toEqual({});
  });
});

describe("MCP tools", () => {
  test("rejects invalid input through the strict Zod schema", () => {
    const tool = findTool("get_payment_link");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ linkId: "PL1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ linkId: "PL1" }).success).toBe(true);
    expect(findTool("start_transaction")?.inputSchema.safeParse({ body: "nope" }).success).toBe(false);
  });

  test("executes tools against the SDK client", async () => {
    const c = client();
    const payment = await callTool("start_transaction", { body: { merchantAccount: "M" } }, c);
    expect(payment).toEqual({ ok: true, method: "POST", path: "/payments" });

    const link = await callTool("get_payment_link", { linkId: "PL9" }, c);
    expect(link).toEqual({ id: "PL9", status: "active" });

    const session = await callTool("get_session_result", { sessionId: "CS1", sessionResult: "completed" }, c);
    expect(session).toEqual({ id: "CS1", status: "completed" });

    const capture = await callTool(
      "capture_authorised_payment",
      { paymentPspReference: "PSP7", body: { merchantAccount: "M" }, idempotencyKey: "idem-7" },
      c
    );
    expect(capture).toEqual({ ok: true, method: "POST", path: "/payments/PSP7/captures" });
    expect(lastRequest().headers.get("idempotency-key")).toBe("idem-7");
  });

  test("executes every MCP tool against the SDK client", async () => {
    const c = client();
    for (const tool of MCP_TOOLS) {
      const shape = tool.inputSchema.shape;
      const input: Record<string, unknown> = {};
      if ("body" in shape) {
        input.body = { merchantAccount: "M" };
      }
      for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
        const param = match[1];
        if (param && param in shape) {
          input[param] = "REF1";
        }
      }
      if ("sessionResult" in shape) {
        input.sessionResult = "completed";
      }
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
      const result = await tool.handler(input, c);
      expect(result).toBeDefined();
      const pathPrefix = tool.path.split("{")[0] ?? "";
      expect(lastRequest().path.startsWith(pathPrefix)).toBe(true);
    }
  });

  test("throws for an unknown tool name", async () => {
    const error = await caughtError(() => callTool("does_not_exist", {}, client()));
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unknown MCP tool");
  });
});
