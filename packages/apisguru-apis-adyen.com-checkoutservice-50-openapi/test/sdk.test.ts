import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { CheckoutClient, DEFAULT_BASE_URL, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callTool, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  apiKey: string | null;
  body: unknown;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function routeResponse(method: string, path: string): { status: number; payload: unknown } {
  if (path === "/paymentLinks/PL123" && method === "GET") {
    return { status: 200, payload: { id: "PL123", status: "active", url: "https://test.adyen.link/PL123" } };
  }
  if (path === "/paymentLinks/PL123" && method === "PATCH") {
    return { status: 200, payload: { id: "PL123", status: "expired" } };
  }
  if (path.startsWith("/payments/PSP1/")) {
    return { status: 201, payload: { pspReference: "PSP1", status: "received", path } };
  }
  return { status: 200, payload: { ok: true, method, path } };
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const text = await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        apiKey: req.headers.get("x-api-key"),
        body: text.length > 0 ? JSON.parse(text) : undefined,
      });
      const { status, payload } = routeResponse(req.method, url.pathname);
      return new Response(JSON.stringify(payload), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): CheckoutClient {
  return new CheckoutClient({ baseUrl, apiKey: "test-api-key" });
}

function sampleInput(path: string): Record<string, string> {
  const input: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    input[key] = key === "linkId" ? "PL123" : "PSP1";
  }
  return input;
}

describe("SDK endpoint manifest", () => {
  it("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(21);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("POST /payments");
    expect(keys).toContain("GET /paymentLinks/{linkId}");
    expect(keys).toContain("POST /payments/{paymentPspReference}/reversals");
  });

  it("targets the Adyen v50 checkout host by default", () => {
    expect(DEFAULT_BASE_URL).toBe("https://checkout-test.adyen.com/v50");
  });
});

describe("SDK client", () => {
  it("posts a payment and forwards the API key header", async () => {
    const res = await client().payments({ amount: { currency: "EUR", value: 1000 }, merchantAccount: "M" });
    expect(res).toEqual({ ok: true, method: "POST", path: "/payments" });
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe("/payments");
    expect(last?.apiKey).toBe("test-api-key");
    expect(last?.body).toEqual({ amount: { currency: "EUR", value: 1000 }, merchantAccount: "M" });
  });

  it("gets a payment link by path parameter", async () => {
    const res = await client().getPaymentLink("PL123");
    expect(res).toEqual({ id: "PL123", status: "active", url: "https://test.adyen.link/PL123" });
  });

  it("patches a payment link status", async () => {
    const res = await client().updatePaymentLink("PL123", { status: "expired" });
    expect(res).toEqual({ id: "PL123", status: "expired" });
    expect(recorded[recorded.length - 1]?.method).toBe("PATCH");
  });

  it("routes modification calls with the pspReference path segment", async () => {
    const res = await client().paymentCaptures("PSP1", { amount: { currency: "EUR", value: 500 } });
    expect(res).toEqual({ pspReference: "PSP1", status: "received", path: "/payments/PSP1/captures" });
  });

  it("rejects unsafe path parameters", async () => {
    await expect(client().paymentRefunds("../admin")).rejects.toThrow();
  });

  it("calls every declared endpoint successfully against the mock server", async () => {
    const c = client();
    for (const endpoint of SDK_ENDPOINTS) {
      const params = sampleInput(endpoint.path);
      const body = { merchantAccount: "M" };
      let res: Record<string, unknown>;
      if (endpoint.path.endsWith("/amountUpdates")) {
        res = await c.amountUpdates(params.paymentPspReference ?? "", body);
      } else if (endpoint.path.endsWith("/cancels") && endpoint.path.startsWith("/payments/")) {
        res = await c.paymentCancels(params.paymentPspReference ?? "", body);
      } else if (endpoint.path.endsWith("/captures")) {
        res = await c.paymentCaptures(params.paymentPspReference ?? "", body);
      } else if (endpoint.path.endsWith("/refunds")) {
        res = await c.paymentRefunds(params.paymentPspReference ?? "", body);
      } else if (endpoint.path.endsWith("/reversals")) {
        res = await c.paymentReversals(params.paymentPspReference ?? "", body);
      } else if (endpoint.path === "/paymentLinks/{linkId}" && endpoint.method === "GET") {
        res = await c.getPaymentLink(params.linkId ?? "");
      } else if (endpoint.path === "/paymentLinks/{linkId}") {
        res = await c.updatePaymentLink(params.linkId ?? "", body);
      } else {
        const methodName = endpoint.operationId;
        if (methodName === "post-applePay-sessions") res = await c.applePaySessions(body);
        else if (methodName === "post-cancels") res = await c.cancels(body);
        else if (methodName === "post-cardDetails") res = await c.cardDetails(body);
        else if (methodName === "post-donations") res = await c.donations(body);
        else if (methodName === "post-orders") res = await c.orders(body);
        else if (methodName === "post-orders-cancel") res = await c.ordersCancel(body);
        else if (methodName === "post-originKeys") res = await c.originKeys(body);
        else if (methodName === "post-paymentLinks") res = await c.createPaymentLink(body);
        else if (methodName === "post-paymentMethods") res = await c.paymentMethods(body);
        else if (methodName === "post-paymentMethods-balance") res = await c.paymentMethodsBalance(body);
        else if (methodName === "post-paymentSession") res = await c.paymentSession(body);
        else if (methodName === "post-payments") res = await c.payments(body);
        else if (methodName === "post-payments-details") res = await c.paymentDetails(body);
        else if (methodName === "post-payments-result") res = await c.paymentResult(body);
        else throw new Error(`unrouted endpoint ${endpoint.operationId}`);
      }
      expect(res).toBeDefined();
    }
  });
});

describe("MCP server", () => {
  it("exposes one tool per SDK endpoint with strict schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse(sampleInput(tool.path)).success).toBe(true);
    }
  });

  it("covers every SDK endpoint", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
  });

  it("validates required path parameters", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "paymentCaptures");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ paymentPspReference: "PSP1" }).success).toBe(true);
  });

  it("rejects unknown input keys", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "getPaymentLink");
    expect(tool?.inputSchema.safeParse({ linkId: "PL123", extra: "nope" }).success).toBe(false);
  });

  it("executes a tool handler through the SDK client", async () => {
    const res = await callTool("paymentMethods", { body: { merchantAccount: "M" } }, client());
    expect(res).toEqual({ ok: true, method: "POST", path: "/paymentMethods" });
  });

  it("runs tools through the server facade", async () => {
    const mcp = createMcpServer({ baseUrl, apiKey: "test-api-key" });
    const res = await mcp.call("getPaymentLink", { linkId: "PL123" });
    expect(res).toEqual({ id: "PL123", status: "active", url: "https://test.adyen.link/PL123" });
  });
});
