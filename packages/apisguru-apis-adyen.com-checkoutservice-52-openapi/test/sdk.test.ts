import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, createClient, type ClientConfig, type JsonObject } from "../src/client.js";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp.js";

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
        return new Response(JSON.stringify({ errorCode: "503", message: "unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }

      if (url.pathname === "/payments") {
        return Response.json({ pspReference: "PSP-PAYMENT", resultCode: "Authorised" });
      }
      if (url.pathname === "/payments/details") {
        return Response.json({ pspReference: "PSP-DETAILS", resultCode: "Authorised" });
      }
      if (url.pathname === "/payments/result") {
        return Response.json({ pspReference: "PSP-RESULT", merchantReference: "ref" });
      }
      if (url.pathname.startsWith("/payments/")) {
        const parts = url.pathname.split("/");
        const psp = parts[2] ?? "";
        const action = parts[3] ?? "";
        if (psp === "bad") {
          return Response.json({ errorCode: "422", message: "invalid psp" }, { status: 422 });
        }
        return Response.json({ pspReference: `resp-${psp}`, action, status: "received" }, { status: 201 });
      }
      if (url.pathname.startsWith("/paymentLinks/") && req.method === "GET") {
        const linkId = url.pathname.slice("/paymentLinks/".length);
        if (linkId === "missing") {
          return Response.json({ errorCode: "404", message: "not found" }, { status: 404 });
        }
        return Response.json({ id: linkId, status: "active", url: `https://test.adyen.link/${linkId}` });
      }
      if (url.pathname.startsWith("/paymentLinks/") && req.method === "PATCH") {
        const linkId = url.pathname.slice("/paymentLinks/".length);
        return Response.json({ id: linkId, status: "expired" });
      }
      if (url.pathname === "/paymentMethods/balance") {
        return Response.json({ balance: { currency: "EUR", value: 5000 }, resultCode: "Success" });
      }
      if (url.pathname === "/paymentMethods") {
        return Response.json({ paymentMethods: [{ name: "Credit Card", type: "scheme" }] });
      }
      if (req.method === "POST") {
        return Response.json({ ok: true, path: url.pathname, echo: body.length > 0 });
      }
      return Response.json({ errorCode: "404", message: "not found" }, { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  recorded.length = 0;
  failuresLeft = 0;
});

function client(overrides: ClientConfig = {}) {
  return createClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, ...overrides });
}

function lastRequest(): RecordedRequest {
  const req = recorded[recorded.length - 1];
  if (!req) {
    throw new Error("no request recorded");
  }
  return req;
}

describe("SDK endpoints manifest", () => {
  test("covers all 21 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(21);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /paymentLinks/{linkId}");
    expect(keys).toContain("PATCH /paymentLinks/{linkId}");
    expect(keys).toContain("POST /payments/{paymentPspReference}/reversals");
  });

  test("every endpoint has a corresponding MCP tool with schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(listTools().length).toBe(21);
  });
});

describe("payment lifecycle", () => {
  test("starts a payment with the JSON body and idempotency key header", async () => {
    const res = await client().payments({ amount: { currency: "EUR", value: 1000 }, merchantAccount: "M" }, "idem-1");
    expect(res.pspReference).toBe("PSP-PAYMENT");
    const req = lastRequest();
    expect(req.method).toBe("POST");
    expect(req.path).toBe("/payments");
    expect(req.headers.get("content-type")).toBe("application/json");
    expect(req.headers.get("idempotency-key")).toBe("idem-1");
    expect(JSON.parse(req.body)).toEqual({ amount: { currency: "EUR", value: 1000 }, merchantAccount: "M" });
  });

  test("sends the API key header when configured", async () => {
    await client({ apiKey: "test-key" }).paymentMethods({ merchantAccount: "M" });
    expect(lastRequest().headers.get("x-api-key")).toBe("test-key");
  });

  test("submits payment details and verifies a payment result", async () => {
    const details = await client().paymentsDetails({ details: { redirectResult: "X" } });
    expect(details.pspReference).toBe("PSP-DETAILS");
    expect(lastRequest().path).toBe("/payments/details");

    const result = await client().paymentsResult({ payload: "VALUE" });
    expect(result.merchantReference).toBe("ref");
    expect(lastRequest().path).toBe("/payments/result");
  });

  test("performs modification calls on a psp reference", async () => {
    const c = client();
    const amount = await c.paymentsAmountUpdates("PSP1", { amount: { currency: "EUR", value: 2500 } });
    expect(amount.action).toBe("amountUpdates");
    expect(lastRequest().path).toBe("/payments/PSP1/amountUpdates");

    const capture = await c.paymentsCaptures("PSP1", { merchantAccount: "M" });
    expect(capture.action).toBe("captures");

    const refund = await c.paymentsRefunds("PSP1", { merchantAccount: "M" });
    expect(refund.action).toBe("refunds");

    const cancel = await c.paymentsCancels("PSP1", { merchantAccount: "M" });
    expect(cancel.action).toBe("cancels");

    const reversal = await c.paymentsReversals("PSP1", { merchantAccount: "M" });
    expect(reversal.action).toBe("reversals");
    expect(lastRequest().path).toBe("/payments/PSP1/reversals");
  });

  test("raises ApiError with the parsed body on 422", async () => {
    let caught: unknown;
    try {
      await client().paymentsCaptures("bad", { merchantAccount: "M" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(422);
    expect(apiError.body).toEqual({ errorCode: "422", message: "invalid psp" });
  });
});

describe("payment links, orders and utility endpoints", () => {
  test("gets a payment link by id", async () => {
    const link = await client().paymentLinksGet("PL123");
    expect(link.id).toBe("PL123");
    const req = lastRequest();
    expect(req.method).toBe("GET");
    expect(req.path).toBe("/paymentLinks/PL123");
  });

  test("updates the status of a payment link with PATCH", async () => {
    const updated = await client().paymentLinksUpdate("PL123", { status: "expired" });
    expect(updated.status).toBe("expired");
    const req = lastRequest();
    expect(req.method).toBe("PATCH");
    expect(JSON.parse(req.body)).toEqual({ status: "expired" });
  });

  test("checks a gift card balance and gets payment methods", async () => {
    const balance = await client().paymentMethodsBalance({ paymentMethod: { type: "givex" } });
    expect(balance.resultCode).toBe("Success");
    const methods = await client().paymentMethods({ merchantAccount: "M" });
    expect(Array.isArray(methods.paymentMethods)).toBe(true);
  });

  test("creates an Apple Pay session", async () => {
    const session = await client().applePaySessions({
      domainName: "shop.example",
      merchantIdentifier: "mid",
      displayName: "Shop",
    });
    expect(session.ok).toBe(true);
    expect(lastRequest().path).toBe("/applePay/sessions");
  });

  test("creates and cancels orders and standalone cancels", async () => {
    const c = client();
    await c.orders({ amount: { currency: "EUR", value: 2500 }, merchantAccount: "M", reference: "R" });
    expect(lastRequest().path).toBe("/orders");
    await c.ordersCancel({ merchantAccount: "M", order: { pspReference: "881" } });
    expect(lastRequest().path).toBe("/orders/cancel");
    await c.cancels({ merchantAccount: "M", reference: "R" });
    expect(lastRequest().path).toBe("/cancels");
  });

  test("creates a payment link, origin keys, donation, card details and payment session", async () => {
    const c = client();
    await c.paymentLinksCreate({ merchantAccount: "M", reference: "R" });
    expect(lastRequest().path).toBe("/paymentLinks");
    await c.originKeys({ originDomains: ["https://shop.example"] });
    expect(lastRequest().path).toBe("/originKeys");
    await c.donations({ merchantAccount: "M", donationAccount: "C" });
    expect(lastRequest().path).toBe("/donations");
    await c.cardDetails({ cardNumber: "411111", merchantAccount: "M" });
    expect(lastRequest().path).toBe("/cardDetails");
    await c.paymentSession({ merchantAccount: "M", amount: { currency: "EUR", value: 100 } });
    expect(lastRequest().path).toBe("/paymentSession");
  });
});

describe("MCP tools", () => {
  test("rejects invalid input through the strict Zod schema", () => {
    const tool = findTool("paymentLinksGet");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ linkId: "PL1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ linkId: "PL1" }).success).toBe(true);

    const refundTool = findTool("paymentsRefunds");
    expect(refundTool?.inputSchema.safeParse({ body: {} }).success).toBe(false);
    expect(refundTool?.inputSchema.safeParse({ paymentPspReference: "PSP1", body: {} }).success).toBe(true);
  });

  test("executes tools against the SDK client", async () => {
    const c = client();
    const payment = await callTool("payments", { body: { merchantAccount: "M" } }, c);
    expect(payment).toEqual({ pspReference: "PSP-PAYMENT", resultCode: "Authorised" });

    const link = await callTool("paymentLinksGet", { linkId: "PL9" }, c);
    expect(link).toEqual({ id: "PL9", status: "active", url: "https://test.adyen.link/PL9" });

    const refund = await callTool(
      "paymentsRefunds",
      { paymentPspReference: "PSP7", body: { merchantAccount: "M" } },
      c
    );
    expect(refund).toEqual({ pspReference: "resp-PSP7", action: "refunds", status: "received" });
  });

  test("executes every tool handler against the mock server", async () => {
    const c = client();
    for (const tool of MCP_TOOLS) {
      const input: JsonObject = tool.path.includes("{paymentPspReference}")
        ? { paymentPspReference: "PSP-ALL", body: {} }
        : tool.path.includes("{linkId}")
          ? tool.method === "PATCH"
            ? { linkId: "PL-ALL", body: { status: "expired" } }
            : { linkId: "PL-ALL" }
          : { body: {} };
      const result = await tool.handler(input, c);
      expect(result).toBeDefined();
      expect(lastRequest().path).not.toContain("{");
    }
  });

  test("throws for an unknown tool name", async () => {
    let caught: unknown;
    try {
      await callTool("does_not_exist", {}, client());
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("Unknown MCP tool");
  });
});

describe("resilience", () => {
  test("retries on 503 and eventually succeeds", async () => {
    failuresLeft = 2;
    const res = await client().paymentMethods({ merchantAccount: "M" });
    expect(Array.isArray(res.paymentMethods)).toBe(true);
    expect(recorded.length).toBe(3);
  });

  test("rejects unsafe path parameters before issuing a request", async () => {
    let caught: unknown;
    try {
      await client().paymentLinksGet("../admin");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("Unsafe path parameter");
    expect(recorded.length).toBe(0);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof globalThis.fetch;
    let caught: unknown;
    try {
      await client({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 }).payments({ merchantAccount: "M" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
  });
});
