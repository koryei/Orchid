import { describe, expect, test } from "bun:test";
import {
  CheckoutApiError,
  CheckoutServiceClient,
  SDK_ENDPOINTS,
  type CheckoutRequest,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://checkout-test.adyen.com/v64";

describe("CheckoutServiceClient", () => {
  test("payments POSTs JSON to /payments with merged headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pspReference: "PSP1", resultCode: "Authorised" })
    );
    const client = new CheckoutServiceClient({ fetch, headers: { "X-API-Key": "test-key" } });

    const res = await client.payments({
      merchantAccount: "MERCHANT",
      reference: "REF1",
      amount: { currency: "EUR", value: 1000 },
      paymentMethod: { type: "scheme", number: "4111111111111111" },
      returnUrl: "https://example.test/return",
    });

    expect(res.pspReference).toBe("PSP1");
    expect(res.resultCode).toBe("Authorised");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/payments`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.reference).toBe("REF1");
    expect(sent.amount).toEqual({ currency: "EUR", value: 1000 });
  });

  test("GET payment link encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "PL1", status: "active" }));
    const client = new CheckoutServiceClient({ fetch });

    const res = await client.getPaymentLink({ linkId: "PL 1/2" });

    expect(res.status).toBe("active");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/paymentLinks/PL%201%2F2`);
    expect((calls[0] as RecordedCall).method).toBe("GET");
    expect((calls[0] as RecordedCall).body).toBeUndefined();
  });

  test("PATCH payment link sends the status body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "PL1", status: "expired" }));
    const client = new CheckoutServiceClient({ fetch });

    const res = await client.updatePaymentLink({ linkId: "PL1" }, { status: "expired" });

    expect(res.status).toBe("expired");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/paymentLinks/PL1`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ status: "expired" });
  });

  test("routes modification endpoints to their documented paths", async () => {
    const { fetch, calls } = mockFetch((call) => json({ pspReference: "PSP2", url: call.url }));
    const client = new CheckoutServiceClient({ fetch });
    const body: CheckoutRequest = { merchantAccount: "M", reference: "R" };

    await client.updateAuthorisedAmount({ paymentPspReference: "P1" }, body);
    await client.cancelAuthorisedPaymentByPspReference({ paymentPspReference: "P1" }, body);
    await client.captureAuthorisedPayment({ paymentPspReference: "P1" }, body);
    await client.refundCapturedPayment({ paymentPspReference: "P1" }, body);
    await client.refundOrCancelPayment({ paymentPspReference: "P1" }, body);

    expect(calls.map((c) => c.url)).toEqual([
      `${BASE}/payments/P1/amountUpdates`,
      `${BASE}/payments/P1/cancels`,
      `${BASE}/payments/P1/captures`,
      `${BASE}/payments/P1/refunds`,
      `${BASE}/payments/P1/reversals`,
    ]);
    for (const call of calls) {
      expect(call.method).toBe("POST");
      expect(call.body).toBeDefined();
    }
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ pspReference: "PSP3", resultCode: "Authorised" });
    });
    const client = new CheckoutServiceClient({ fetch, maxRetries: 2 });

    const res = await client.payments({ merchantAccount: "M", reference: "R" });

    expect(res.pspReference).toBe("PSP3");
    expect(calls).toHaveLength(2);
  });

  test("throws CheckoutApiError with the parsed body on non-retryable 422", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errorCode: "14_030", errorType: "validation", status: 422 }, 422)
    );
    const client = new CheckoutServiceClient({ fetch });

    let caught: unknown;
    try {
      await client.paymentMethods({ merchantAccount: "M" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CheckoutApiError);
    const apiError = caught as CheckoutApiError;
    expect(apiError.status).toBe(422);
    expect((apiError.body as JsonObject).errorCode).toBe("14_030");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new CheckoutServiceClient({ fetch, maxRetries: 1 });

    await expect(client.orders({ merchantAccount: "M", reference: "R" })).rejects.toBeInstanceOf(
      CheckoutApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new CheckoutServiceClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.paymentSession({ merchantAccount: "M" })).rejects.toThrow();
  });

  test("buildUrl resolves relative paths against the configured base", () => {
    const client = new CheckoutServiceClient({ baseUrl: "https://example.test/v64/" });
    expect(client.buildUrl("/payments")).toBe("https://example.test/v64/payments");
    expect(client.buildUrl("orders")).toBe("https://example.test/v64/orders");
  });

  test("rejects CRLF header injection before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CheckoutServiceClient({ fetch });

    await expect(
      client.payments({ merchantAccount: "M" }, { headers: { "X-Evil": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });

  test("rejects a missing path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CheckoutServiceClient({ fetch });

    await expect(client.getPaymentLink({ linkId: "" })).rejects.toThrow(/Missing path parameter/);
    expect(calls).toHaveLength(0);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 21 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(21);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("payments")?.inputSchema.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(
      findTool("payments")?.inputSchema.safeParse({
        merchantAccount: "M",
        reference: "R",
        amount: { currency: "EUR", value: 10 },
        paymentMethod: { type: "scheme" },
      }).success
    ).toBe(true);
    expect(findTool("getPaymentLink")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getPaymentLink")?.inputSchema.safeParse({ linkId: "PL1" }).success).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ pspReference: "PSP4", resultCode: "Authorised" }));
    const client = new CheckoutServiceClient({ fetch });

    const res = await callTool(
      "payments",
      {
        merchantAccount: "M",
        reference: "R",
        amount: { currency: "EUR", value: 100 },
        paymentMethod: { type: "scheme" },
      },
      client
    );

    expect((res as JsonObject).pspReference).toBe("PSP4");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/payments`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CheckoutServiceClient({ fetch });

    await expect(callTool("payments", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
