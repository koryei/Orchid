import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import {
  ApiError,
  CheckoutService49Client,
  SDK_ENDPOINTS,
  buildUrl,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "../src/client";
import { MCP_TOOLS, callTool, createToolContext, findTool } from "../src/mcp";

interface RecordedRequest {
  method: string;
  url: string;
  headers: IncomingMessage["headers"];
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: Server;
let baseUrl = "";
let paymentHits = 0;

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function send(res: ServerResponse, status: number, payload: unknown, headers: Record<string, string> = {}): void {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(payload));
}

beforeAll(async () => {
  server = createServer(async (req, res) => {
    const body = await readBody(req);
    const url = req.url ?? "/";
    recorded.push({ method: req.method ?? "GET", url, headers: req.headers, body });
    const path = url.split("?")[0] ?? "/";

    if (path === "/v49/paymentLinks" && req.method === "POST") {
      send(res, 201, { id: "PL123", status: "active", url: "https://test.adyen.link/PL123" });
      return;
    }
    if (path.startsWith("/v49/paymentLinks/") && req.method === "GET") {
      const id = path.slice("/v49/paymentLinks/".length);
      send(res, 200, { id, status: "active", url: `https://test.adyen.link/${id}` });
      return;
    }
    if (path.startsWith("/v49/paymentLinks/") && req.method === "PATCH") {
      const id = path.slice("/v49/paymentLinks/".length);
      send(res, 200, { id, status: "expired" });
      return;
    }
    if (path === "/v49/payments" && req.method === "POST") {
      paymentHits += 1;
      if (paymentHits === 1) {
        send(res, 503, { errorCode: "905", message: "Service unavailable" }, { "Retry-After": "0" });
        return;
      }
      send(res, 200, { pspReference: "993617894906488A", resultCode: "Authorised" });
      return;
    }
    if (path === "/v49/payments/details" && req.method === "POST") {
      send(res, 200, { pspReference: "993617894906488A", resultCode: "Authorised" });
      return;
    }
    if (path === "/v49/payments/993617894906488A/captures" && req.method === "POST") {
      send(res, 201, { pspReference: "993617894906488A", status: "received" });
      return;
    }
    if (path === "/v49/paymentMethods" && req.method === "POST") {
      send(res, 200, { paymentMethods: [{ name: "Credit Card", type: "scheme" }] });
      return;
    }
    if (path === "/v49/paymentMethods/balance" && req.method === "POST") {
      send(res, 200, { balance: { currency: "EUR", value: 5000 }, resultCode: "Success" });
      return;
    }
    if (path === "/v49/cardDetails" && req.method === "POST") {
      send(res, 200, { brands: [{ supported: true, type: "visa" }] });
      return;
    }
    if (path === "/v49/applePay/sessions" && req.method === "POST") {
      send(res, 200, { data: "session-data" });
      return;
    }
    if (path === "/v49/payments/993617894906488A/refunds" && req.method === "POST") {
      send(res, 400, { errorCode: "702", message: "Invalid amount" });
      return;
    }
    if (path === "/v49/payments/993617894906488A/reversals" && req.method === "POST") {
      send(res, 201, { pspReference: "993617894906488A", status: "received" });
      return;
    }
    send(res, 404, { errorCode: "404", message: `No route for ${req.method} ${path}` });
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/v49`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

function makeClient(): CheckoutService49Client {
  return new CheckoutService49Client({ baseUrl, apiKey: "test-api-key", maxRetries: 2, baseDelayMs: 1 });
}

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(21);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(21);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).size).toBe(21);
  });

  test("every MCP tool maps to exactly one SDK endpoint", () => {
    expect(MCP_TOOLS.length).toBe(21);
    for (const tool of MCP_TOOLS) {
      const match = SDK_ENDPOINTS.find((endpoint) => endpoint.method === tool.method && endpoint.path === tool.path);
      expect(match?.operationId).toBe(tool.operationId);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("URL and header hardening", () => {
  test("buildUrl expands path parameters and query values", () => {
    const url = buildUrl("https://checkout-test.adyen.com/v49", "/paymentLinks/{linkId}", { linkId: "PL 1" }, { page: 2 });
    expect(url).toBe("https://checkout-test.adyen.com/v49/paymentLinks/PL%201?page=2");
  });

  test("buildUrl rejects traversal and missing parameters", () => {
    expect(() => buildUrl("https://x.test/v1", "/paymentLinks/{linkId}", { linkId: "../admin" })).toThrow();
    expect(() => buildUrl("https://x.test/v1", "/paymentLinks/{linkId}", {})).toThrow();
    expect(() => sanitizePathParam("a/b")).toThrow();
  });

  test("sanitizeHeaderValue rejects CRLF injection", () => {
    expect(sanitizeHeaderValue("plain")).toBe("plain");
    expect(() => sanitizeHeaderValue("a\r\nB: c")).toThrow();
  });
});

describe("SDK operations against a stateful mock HTTP server", () => {
  test("paymentLinks posts JSON with auth and idempotency headers", async () => {
    const result = await makeClient().paymentLinks(
      { amount: { currency: "EUR", value: 1250 }, merchantAccount: "MERCHANT", reference: "ORDER-1" },
      "idem-1"
    );
    expect(result.status).toBe(201);
    expect(result.data.id).toBe("PL123");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.headers["x-api-key"]).toBe("test-api-key");
    expect(last?.headers["idempotency-key"]).toBe("idem-1");
    expect(JSON.parse(last?.body ?? "{}").reference).toBe("ORDER-1");
  });

  test("getPaymentLink and updatePaymentLink use GET and PATCH", async () => {
    const client = makeClient();
    const fetched = await client.getPaymentLink("PL42");
    expect(fetched.data.id).toBe("PL42");
    expect(recorded[recorded.length - 1]?.method).toBe("GET");
    const patched = await client.updatePaymentLink("PL42", { status: "expired" });
    expect(patched.data.status).toBe("expired");
    expect(recorded[recorded.length - 1]?.method).toBe("PATCH");
    expect(recorded[recorded.length - 1]?.url).toBe("/v49/paymentLinks/PL42");
  });

  test("payments retries on 503 and then succeeds", async () => {
    const result = await makeClient().payments({ merchantAccount: "MERCHANT", reference: "R1" });
    expect(result.status).toBe(200);
    expect(result.data.resultCode).toBe("Authorised");
    expect(paymentHits).toBe(2);
  });

  test("paymentsDetails and captureAuthorisedPayment reach their routes", async () => {
    const client = makeClient();
    const details = await client.paymentsDetails({ details: { redirectResult: "X6XtfGC3" } });
    expect(details.data.pspReference).toBe("993617894906488A");
    const capture = await client.captureAuthorisedPayment("993617894906488A", { amount: { currency: "EUR", value: 2000 } });
    expect(capture.status).toBe(201);
    expect(recorded[recorded.length - 1]?.url).toBe("/v49/payments/993617894906488A/captures");
  });

  test("non-retryable 400 raises ApiError with status and body", async () => {
    let caught: unknown;
    try {
      await makeClient().refundCapturedPayment("993617894906488A", { amount: { currency: "EUR", value: 1 } });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(400);
    expect((caught as ApiError).body).toMatchObject({ errorCode: "702" });
  });

  test("remaining operations dispatch through the correct endpoints", async () => {
    const client = makeClient();
    const applePay = await client.getApplePaySession({ displayName: "Shop", domainName: "shop.test", merchantIdentifier: "merchant.test" });
    expect(applePay.data.data).toBe("session-data");
    const methods = await client.paymentMethods({ merchantAccount: "MERCHANT" });
    expect(Array.isArray(methods.data.paymentMethods)).toBe(true);
    const balance = await client.getBalanceOfGiftCard({ merchantAccount: "MERCHANT", paymentMethod: { type: "givex" } });
    expect(balance.data.resultCode).toBe("Success");
    const card = await client.cardDetails({ cardNumber: "411111", merchantAccount: "MERCHANT" });
    expect(Array.isArray(card.data.brands)).toBe(true);
    const reversal = await client.refundOrCancelPayment("993617894906488A", { merchantAccount: "MERCHANT" });
    expect(reversal.status).toBe(201);
  });
});

describe("MCP tool handlers", () => {
  test("callTool validates input with the Zod schema", async () => {
    const ctx = createToolContext({ baseUrl, apiKey: "test-api-key" });
    const invalid = await callTool("get_paymentLinks_linkId", {}, ctx);
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });

  test("callTool executes a real handler against the mock server", async () => {
    const ctx = createToolContext({ baseUrl, apiKey: "test-api-key" });
    const result = await callTool("get_paymentLinks_linkId", { linkId: "PL7" }, ctx);
    expect(result.isError).toBeUndefined();
    expect(result.status).toBe(200);
    expect(JSON.parse(result.content[0]?.text ?? "{}").id).toBe("PL7");
  });

  test("callTool posts a body for the payments details tool", async () => {
    const ctx = createToolContext({ baseUrl, apiKey: "test-api-key", maxRetries: 0 });
    const result = await callTool("post_payments_details", { body: { details: { MD: "x" } } }, ctx);
    expect(result.status).toBe(200);
    expect(JSON.parse(result.content[0]?.text ?? "{}").resultCode).toBe("Authorised");
  });

  test("callTool reports unknown tools and API errors", async () => {
    const ctx = createToolContext({ baseUrl, apiKey: "test-api-key", maxRetries: 0 });
    const unknown = await callTool("no_such_tool", {}, ctx);
    expect(unknown.isError).toBe(true);
    expect(findTool("no_such_tool")).toBeUndefined();
    const failing = await callTool(
      "post_payments_paymentPspReference_refunds",
      { paymentPspReference: "993617894906488A", body: {} },
      ctx
    );
    expect(failing.isError).toBe(true);
  });

  test("every tool input schema rejects non-object input", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse("not-an-object").success).toBe(false);
    }
  });
});
