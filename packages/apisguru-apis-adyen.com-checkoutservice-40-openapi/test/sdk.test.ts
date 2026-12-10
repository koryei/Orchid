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
let cancelsAttempts = 0;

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
      if (url.pathname === "/cancels" && cancelsAttempts === 0) {
        cancelsAttempts++;
        return new Response(JSON.stringify({ errorType: "validation" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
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
    expect(keys).toContain("PATCH /paymentLinks/{linkId}");
    expect(DEFAULT_BASE_URL).toBe("https://checkout-test.adyen.com/v40");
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
    const res = await client().captureAuthorisedPayment("PSP1", { amount: { currency: "EUR", value: 500 } });
    expect(res).toEqual({ pspReference: "PSP1", status: "received", path: "/payments/PSP1/captures" });
  });

  it("rejects unsafe path parameters", async () => {
    await expect(client().refundCapturedPayment("../admin")).rejects.toThrow();
  });

  it("retries after a 429 response and then succeeds", async () => {
    const res = await client().cancelAuthorisedPayment({ merchantAccount: "M", reference: "R" });
    expect(res).toEqual({ ok: true, method: "POST", path: "/cancels" });
    expect(cancelsAttempts).toBe(1);
  });
});

describe("MCP server", () => {
  it("exposes one tool per SDK endpoint with strict schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse(sampleInput(tool.path)).success).toBe(true);
    }
  });

  it("validates required path parameters", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "captureAuthorisedPayment");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ paymentPspReference: "PSP1" }).success).toBe(true);
  });

  it("rejects unknown properties on strict schemas", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "getPaymentLink");
    expect(tool).toBeDefined();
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

  it("throws for unknown tool names", async () => {
    await expect(callTool("doesNotExist", {}, client())).rejects.toThrow();
  });
});
