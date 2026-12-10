import { describe, expect, test } from "bun:test";
import {
  PaymentClient,
  PaymentError,
  SDK_ENDPOINTS,
  type ModificationRequest,
  type PaymentRequest,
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

const baseUrl = "https://pal-test.adyen.com/pal/servlet/Payment/v25";

const paymentRequest: PaymentRequest = {
  amount: { currency: "EUR", value: 1500 },
  card: { cvc: "737", expiryMonth: "03", expiryYear: "2030", holderName: "John Smith", number: "4111111111111111" },
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  reference: "YOUR_REFERENCE",
};

const modificationRequest: ModificationRequest = {
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  modificationAmount: { currency: "EUR", value: 500 },
  originalReference: "COPY_PSP_REFERENCE_FROM_AUTHORISE_RESPONSE",
  reference: "YOUR_REFERENCE",
};

describe("SDK_ENDPOINTS", () => {
  test("covers every Payment OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual([
      "POST /authorise",
      "POST /authorise3d",
      "POST /cancel",
      "POST /cancelOrRefund",
      "POST /capture",
      "POST /refund",
      "POST /voidPendingRefund",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.operationId.startsWith("post-")).toBe(true);
    }
  });
});

describe("PaymentClient.authorise", () => {
  test("posts JSON to the versioned Payment endpoint with the API key header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ pspReference: "852617895343904C", resultCode: "Authorised" }));
    const client = new PaymentClient({ apiKey: "test-key", fetch });
    const result = await client.authorise(paymentRequest);

    expect(result.resultCode).toBe("Authorised");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${baseUrl}/authorise`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(paymentRequest);
  });

  test("sends basic authentication when username and password are configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ resultCode: "Received" }));
    const client = new PaymentClient({ username: "ws@Company.Account", password: "secret", fetch });
    await client.authorise(paymentRequest);
    const call = calls[0] as RecordedCall;
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("ws@Company.Account:secret")}`);
    expect(call.headers.get("X-API-Key")).toBeNull();
  });

  test("honours a custom base URL without trailing slashes", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ resultCode: "Authorised" }));
    const client = new PaymentClient({ baseUrl: "https://example.test/pal/v25/", fetch });
    await client.authorise(paymentRequest);
    expect((calls[0] as RecordedCall).url).toBe("https://example.test/pal/v25/authorise");
  });
});

describe("PaymentClient modifications", () => {
  test("authorise3d, cancel and cancelOrRefund hit their own paths", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index < 2
        ? jsonResponse({ pspReference: `PSP${index}`, resultCode: "Authorised" })
        : jsonResponse({ pspReference: `MOD${index}`, response: "[cancel-received]" })
    );
    const client = new PaymentClient({ fetch });
    await client.authorise3d({ md: "md-value", merchantAccount: "M", paResponse: "pa-value" });
    await client.cancel(modificationRequest);
    await client.cancelOrRefund(modificationRequest);

    expect(calls.map((c) => c.url)).toEqual([
      `${baseUrl}/authorise3d`,
      `${baseUrl}/cancel`,
      `${baseUrl}/cancelOrRefund`,
    ]);
    expect(JSON.parse((calls[0] as RecordedCall).body ?? "{}")).toEqual({
      md: "md-value",
      merchantAccount: "M",
      paResponse: "pa-value",
    });
  });

  test("capture, refund and voidPendingRefund return modification results", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      jsonResponse({ pspReference: `REF${index}`, response: "[capture-received]" })
    );
    const client = new PaymentClient({ fetch });
    const captured = await client.capture(modificationRequest);
    await client.refund(modificationRequest);
    await client.voidPendingRefund({ merchantAccount: "M", tenderReference: "T1" });

    expect(captured.response).toBe("[capture-received]");
    expect(calls.map((c) => c.url)).toEqual([
      `${baseUrl}/capture`,
      `${baseUrl}/refund`,
      `${baseUrl}/voidPendingRefund`,
    ]);
  });
});

describe("error handling", () => {
  test("throws PaymentError carrying status and body for validation failures", async () => {
    const payload = { errorCode: "702", errorType: "validation", message: "Unexpected input", status: 422 };
    const { fetch, calls } = mockFetch(() => jsonResponse(payload, 422));
    const client = new PaymentClient({ fetch, maxRetries: 0 });

    const failure = client.authorise(paymentRequest);
    await expect(failure).rejects.toBeInstanceOf(PaymentError);
    await failure.catch((error: unknown) => {
      const err = error as PaymentError;
      expect(err.status).toBe(422);
      expect(err.body).toEqual(payload);
    });
    expect(calls).toHaveLength(1);
  });

  test("retries 503 responses with Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? jsonResponse({ message: "unavailable" }, 503, { "Retry-After": "0" })
        : jsonResponse({ pspReference: "OK", response: "[refund-received]" })
    );
    const client = new PaymentClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.refund(modificationRequest);
    expect(result.response).toBe("[refund-received]");
    expect(calls).toHaveLength(2);
  });

  test("gives up after exhausting retries on persistent 502 responses", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "bad gateway" }, 502));
    const client = new PaymentClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.capture(modificationRequest)).rejects.toBeInstanceOf(PaymentError);
    expect(calls).toHaveLength(3);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PaymentClient({ fetch, maxRetries: 0 });
    await expect(client.authorise(paymentRequest)).rejects.toBeInstanceOf(PaymentError);
  });

  test("blocks header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new PaymentClient({ fetch, apiKey: "bad\r\nInjected: 1" });
    await expect(client.authorise(paymentRequest)).rejects.toBeInstanceOf(PaymentError);
  });

  test("rejects non-http base URLs before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new PaymentClient({ baseUrl: "file:///etc/passwd", fetch });
    await expect(client.authorise(paymentRequest)).rejects.toBeInstanceOf(PaymentError);
    expect(calls).toHaveLength(0);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual([
      "POST /authorise",
      "POST /authorise3d",
      "POST /cancel",
      "POST /cancelOrRefund",
      "POST /capture",
      "POST /refund",
      "POST /voidPendingRefund",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("authorise handler is wired to the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ pspReference: "PSP1", resultCode: "RedirectShopper" }));
    const client = new PaymentClient({ fetch });
    const tool = getTool("payment_authorise");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse(paymentRequest).success).toBe(true);
    const result = await callTool("payment_authorise", paymentRequest, client);
    expect(result).toEqual({ pspReference: "PSP1", resultCode: "RedirectShopper" });
    expect(calls).toHaveLength(1);
  });

  test("callTool rejects inputs that violate the strict schema", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new PaymentClient({ fetch });
    await expect(callTool("payment_authorise", { merchantAccount: "M" }, client)).rejects.toThrow(/Invalid input/);
    await expect(
      callTool("payment_capture", { merchantAccount: "M", originalReference: "P" }, client)
    ).rejects.toThrow(/Invalid input/);
    await expect(callTool("payment_voidPendingRefund", { merchantAccount: "M" }, client)).rejects.toThrow(
      /Invalid input/
    );
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("payment_unknown", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("modification handlers return typed responses through the client", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      jsonResponse({ pspReference: `MOD${index}`, response: index === 0 ? "[capture-received]" : "[refund-received]" })
    );
    const client = new PaymentClient({ fetch });
    const captured = await callTool("payment_capture", modificationRequest, client);
    const refunded = await callTool("payment_refund", modificationRequest, client);
    expect(captured).toEqual({ pspReference: "MOD0", response: "[capture-received]" });
    expect(refunded).toEqual({ pspReference: "MOD1", response: "[refund-received]" });
    expect(calls.map((c) => c.url)).toEqual([`${baseUrl}/capture`, `${baseUrl}/refund`]);
  });

  test("voidPendingRefund accepts a tender reference", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ pspReference: "MOD", response: "[voidPendingRefund-received]" }));
    const client = new PaymentClient({ fetch });
    const result = await callTool(
      "payment_voidPendingRefund",
      { merchantAccount: "M", tenderReference: "5Iw8001176969533005", uniqueTerminalId: "VX820-123456789" },
      client
    );
    expect(result).toEqual({ pspReference: "MOD", response: "[voidPendingRefund-received]" });
    expect(JSON.parse((calls[0] as RecordedCall).body ?? "{}")).toEqual({
      merchantAccount: "M",
      tenderReference: "5Iw8001176969533005",
      uniqueTerminalId: "VX820-123456789",
    });
  });
});
