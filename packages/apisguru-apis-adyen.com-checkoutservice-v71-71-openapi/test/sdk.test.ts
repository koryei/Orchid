import { describe, expect, test } from "bun:test";
import {
  CheckoutClient,
  CheckoutError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
} from "../src/client.js";
import { MCP_TOOLS, callTool, getTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall, index: number) => Response
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const firstCall = (calls: RecordedCall[]): RecordedCall => {
  const call = calls[0];
  if (!call) throw new Error("no call recorded");
  return call;
};

describe("SDK_ENDPOINTS", () => {
  test("covers every Checkout OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(25);
    expect(keys).toContain("POST /payments");
    expect(keys).toContain("GET /paymentLinks/{linkId}");
    expect(keys).toContain("PATCH /paymentLinks/{linkId}");
    expect(keys).toContain("DELETE /storedPaymentMethods/{storedPaymentMethodId}");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("CheckoutClient transport", () => {
  test("posts JSON to the versioned payments endpoint with the API key header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ resultCode: "Authorised", pspReference: "PSP1" }));
    const client = new CheckoutClient({ apiKey: "test-key", fetch });
    const result = await client.payments({ amount: { currency: "EUR", value: 1000 }, paymentMethod: { type: "scheme" } });

    expect(result.resultCode).toBe("Authorised");
    const call = firstCall(calls);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/payments`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ amount: { currency: "EUR", value: 1000 }, paymentMethod: { type: "scheme" } });
  });

  test("sends the Idempotency-Key header when requested", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ pspReference: "PSP2" }));
    const client = new CheckoutClient({ fetch });
    await client.captureAuthorisedPayment("PSP2", { amount: { currency: "EUR", value: 500 } }, { idempotencyKey: "key-1" });
    const call = firstCall(calls);
    expect(call.headers.get("Idempotency-Key")).toBe("key-1");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/payments/PSP2/captures`);
  });

  test("encodes path parameters and query strings", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ id: "CS1", status: "completed" }));
    const client = new CheckoutClient({ fetch });
    await client.getResultOfPaymentSession("CS123", "a b&c");
    const url = new URL(firstCall(calls).url);
    expect(url.pathname).toBe("/v71/sessions/CS123");
    expect(url.searchParams.get("sessionResult")).toBe("a b&c");
  });

  test("issues GET and DELETE requests without a body", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "DELETE" ? new Response(null, { status: 204 }) : jsonResponse({ storedPaymentMethods: [] })
    );
    const client = new CheckoutClient({ fetch });
    await client.getTokensForStoredPaymentDetails({ shopperReference: "shopper-1", merchantAccount: "M" });
    await client.deleteTokenForStoredPaymentDetails("TOKEN1", { shopperReference: "shopper-1", merchantAccount: "M" });

    expect(firstCall(calls).method).toBe("GET");
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/storedPaymentMethods?shopperReference=shopper-1&merchantAccount=M`);
    const deleteCall = calls[1];
    if (!deleteCall) throw new Error("delete call not recorded");
    expect(deleteCall.method).toBe("DELETE");
    expect(deleteCall.url).toBe(`${DEFAULT_BASE_URL}/storedPaymentMethods/TOKEN1?shopperReference=shopper-1&merchantAccount=M`);
    expect(deleteCall.body).toBeUndefined();
  });

  test("patches a payment link with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ id: "PL1", status: "expired" }));
    const client = new CheckoutClient({ fetch });
    const result = await client.updatePaymentLink("PL1", { status: "expired" });
    expect(result.status).toBe("expired");
    expect(firstCall(calls).method).toBe("PATCH");
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/paymentLinks/PL1`);
  });
});

describe("CheckoutClient errors", () => {
  test("throws CheckoutError carrying the response body for client errors", async () => {
    const payload = { errorCode: "702", errorType: "validation", message: "Unexpected input", status: 422 };
    const { fetch, calls } = mockFetch(() => jsonResponse(payload, 422));
    const client = new CheckoutClient({ fetch, maxRetries: 0 });
    const failure = client.payments({});
    await expect(failure).rejects.toBeInstanceOf(CheckoutError);
    await failure.catch((error: unknown) => {
      const err = error as CheckoutError;
      expect(err.status).toBe(422);
      expect(err.body).toEqual(payload);
    });
    expect(calls).toHaveLength(1);
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Authorised" })
    );
    const client = new CheckoutClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.payments({});
    expect(result.resultCode).toBe("Authorised");
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonResponse({ ok: true })
    );
    const client = new CheckoutClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.paymentMethods({ merchantAccount: "M" });
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CheckoutClient({ fetch, maxRetries: 0 });
    await expect(client.sessions({})).rejects.toBeInstanceOf(CheckoutError);
  });

  test("blocks header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new CheckoutClient({ fetch, apiKey: "bad\r\nInjected: 1" });
    await expect(client.payments({})).rejects.toBeInstanceOf(CheckoutError);
  });

  test("rejects missing path parameters and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new CheckoutClient({ fetch });
    await expect(client.captureAuthorisedPayment(undefined as unknown as string, {})).rejects.toBeInstanceOf(CheckoutError);
    const badClient = new CheckoutClient({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(badClient.payments({})).rejects.toBeInstanceOf(CheckoutError);
  });

  test("rejects path parameters that attempt traversal", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new CheckoutClient({ fetch });
    await expect(client.getPaymentLink("../admin")).rejects.toBeInstanceOf(CheckoutError);
    expect(calls).toHaveLength(0);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("payments handler is wired to the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ resultCode: "Authorised", pspReference: "PSP3" }));
    const client = new CheckoutClient({ fetch });
    expect(getTool("checkout_payments")).toBeDefined();
    const result = await callTool("checkout_payments", { body: { amount: { currency: "EUR", value: 1 } } }, client);
    expect(result).toEqual({ resultCode: "Authorised", pspReference: "PSP3" });
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/payments`);
  });

  test("callTool rejects inputs that violate the strict schema", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new CheckoutClient({ fetch });
    await expect(callTool("checkout_paymentCaptures", { paymentPspReference: "PSP1" }, client)).rejects.toThrow(/Invalid input/);
    await expect(callTool("checkout_sessionResult", { sessionId: "CS1" }, client)).rejects.toThrow(/Invalid input/);
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("checkout_unknown", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("delete handler returns a confirmation after a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CheckoutClient({ fetch });
    const result = await callTool(
      "checkout_deleteStoredPaymentMethod",
      { storedPaymentMethodId: "TOKEN1", shopperReference: "shopper-1", merchantAccount: "M" },
      client
    );
    expect(result).toEqual({ deleted: true, storedPaymentMethodId: "TOKEN1" });
    expect(firstCall(calls).method).toBe("DELETE");
  });

  test("update payment link handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ id: "PL9", status: "expired" }));
    const client = new CheckoutClient({ fetch });
    const result = await callTool("checkout_updatePaymentLink", { linkId: "PL9", body: { status: "expired" } }, client);
    expect(result).toEqual({ id: "PL9", status: "expired" });
    expect(firstCall(calls).method).toBe("PATCH");
    expect(JSON.parse(firstCall(calls).body ?? "{}")).toEqual({ status: "expired" });
  });
});
