import { describe, expect, test } from "bun:test";
import { DEFAULT_BASE_URL, PaymentClient, PaymentError, SDK_ENDPOINTS, type PaymentRequest } from "../src/client.js";
import { MCP_TOOLS, callTool, getTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (call: RecordedCall, index: number) => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const paymentRequest: PaymentRequest = {
  amount: { currency: "EUR", value: 1500 },
  card: { cvc: "737", expiryMonth: "03", expiryYear: "2030", holderName: "John Smith", number: "4111111111111111" },
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  reference: "YOUR_REFERENCE",
};

const redirectPaymentRequest = {
  amount: { currency: "EUR", value: 1500 },
  browserInfo: {
    acceptHeader: "text/html",
    colorDepth: 24,
    javaEnabled: false,
    language: "en",
    screenHeight: 723,
    screenWidth: 1536,
    timeZoneOffset: 0,
    userAgent: "Mozilla/5.0",
  },
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  reference: "YOUR_REFERENCE",
};

const modificationRequest = {
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  modificationAmount: { currency: "EUR", value: 500 },
  originalReference: "COPY_PSP_REFERENCE_FROM_AUTHORISE_RESPONSE",
  reference: "YOUR_REFERENCE",
};

describe("SDK_ENDPOINTS", () => {
  test("covers all thirteen Payment API v51 operations", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual([
      "POST /adjustAuthorisation",
      "POST /authorise",
      "POST /authorise3d",
      "POST /authorise3ds2",
      "POST /cancel",
      "POST /cancelOrRefund",
      "POST /capture",
      "POST /donate",
      "POST /getAuthenticationResult",
      "POST /refund",
      "POST /retrieve3ds2Result",
      "POST /technicalCancel",
      "POST /voidPendingRefund",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId).toMatch(/^post-/);
    }
    expect(DEFAULT_BASE_URL).toBe("https://pal-test.adyen.com/pal/servlet/Payment/v51");
  });
});

describe("PaymentClient.authorise", () => {
  test("posts JSON to the versioned Payment endpoint with the API key header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ resultCode: "Authorised", pspReference: "851617892360718D" }));
    const client = new PaymentClient({ apiKey: "test-key", fetch });
    const result = await client.authorise(paymentRequest);

    expect(result.resultCode).toBe("Authorised");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://pal-test.adyen.com/pal/servlet/Payment/v51/authorise");
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(paymentRequest);
  });

  test("sends basic authentication when basicAuth is configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ resultCode: "Received" }));
    const client = new PaymentClient({ basicAuth: "ws@Company.Account:secret", fetch });
    await client.authorise(paymentRequest);
    const call = calls[0] as RecordedCall;
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("ws@Company.Account:secret")}`);
    expect(call.headers.get("X-API-Key")).toBeNull();
  });

  test("honours a custom base URL without trailing slashes", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ resultCode: "Authorised" }));
    const client = new PaymentClient({ baseUrl: "https://example.test/pal/v51/", fetch });
    await client.authorise(paymentRequest);
    expect((calls[0] as RecordedCall).url).toBe("https://example.test/pal/v51/authorise");
  });

  test("rejects non-http base URLs", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new PaymentClient({ baseUrl: "ftp://example.test/pal", fetch, maxRetries: 0 });
    await expect(client.authorise(paymentRequest)).rejects.toBeInstanceOf(PaymentError);
  });
});

describe("PaymentClient modifications", () => {
  test("capture returns the parsed modification result", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ pspReference: "861617892359057J", response: "[capture-received]" })
    );
    const client = new PaymentClient({ fetch });
    const result = await client.capture(modificationRequest);
    expect(result.response).toBe("[capture-received]");
    expect(result.pspReference).toBe("861617892359057J");
    expect((calls[0] as RecordedCall).url).toBe("https://pal-test.adyen.com/pal/servlet/Payment/v51/capture");
  });

  test("each modification method targets its own path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ pspReference: "1", response: "[refund-received]" }));
    const client = new PaymentClient({ fetch });
    await client.adjustAuthorisation(modificationRequest);
    await client.cancel({ merchantAccount: "M", originalReference: "R" });
    await client.cancelOrRefund({ merchantAccount: "M", originalReference: "R" });
    await client.refund(modificationRequest);
    await client.donate({
      donationAccount: "AdyenGivingDemo",
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 500 },
    });
    await client.technicalCancel({ merchantAccount: "M", originalMerchantReference: "REF" });
    await client.voidPendingRefund({ merchantAccount: "M", tenderReference: "T" });
    expect(calls.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "adjustAuthorisation",
      "cancel",
      "cancelOrRefund",
      "refund",
      "donate",
      "technicalCancel",
      "voidPendingRefund",
    ]);
  });

  test("retrieve3ds2Result and getAuthenticationResult return their payloads", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? jsonResponse({ threeDS2Result: { transStatus: "Y", eci: "05" } })
        : jsonResponse({ threeDS1Result: { eci: "05" }, threeDS2Result: { transStatus: "Y" } })
    );
    const client = new PaymentClient({ fetch });
    const result = await client.retrieve3ds2Result({ merchantAccount: "M", pspReference: "9935272408535455" });
    const auth = await client.getAuthenticationResult({ merchantAccount: "M", pspReference: "9935272408535455" });
    expect(result.threeDS2Result?.transStatus).toBe("Y");
    expect(auth.threeDS2Result?.transStatus).toBe("Y");
    expect(calls.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "retrieve3ds2Result",
      "getAuthenticationResult",
    ]);
  });
});

describe("error handling", () => {
  test("throws PaymentError with the response body for validation failures", async () => {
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

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Authorised" })
    );
    const client = new PaymentClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.authorise(paymentRequest);
    expect(result.resultCode).toBe("Authorised");
    expect(calls).toHaveLength(2);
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
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("handler is wired to the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ resultCode: "Refused", refusalReason: "Declined" }));
    const client = new PaymentClient({ fetch });
    const tool = getTool("payment_authorise");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse(paymentRequest).success).toBe(true);
    const result = await callTool("payment_authorise", paymentRequest, client);
    expect(result).toEqual({ resultCode: "Refused", refusalReason: "Declined" });
    expect(calls).toHaveLength(1);
  });

  test("callTool rejects inputs that violate the strict schema", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new PaymentClient({ fetch });
    await expect(callTool("payment_capture", { merchantAccount: "M", originalReference: "R" }, client)).rejects.toThrow(
      /Invalid input/
    );
    await expect(callTool("payment_capture", { ...modificationRequest, extra: true }, client)).rejects.toThrow(
      /Invalid input/
    );
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("payment_unknown", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("every tool handler executes against the client with valid input", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ pspReference: "1", response: "[cancel-received]" }));
    const client = new PaymentClient({ fetch });
    const inputs: Record<string, unknown> = {
      payment_adjustAuthorisation: modificationRequest,
      payment_authorise: paymentRequest,
      payment_authorise3d: { ...redirectPaymentRequest, md: "md", paResponse: "pa" },
      payment_authorise3ds2: { ...redirectPaymentRequest, threeDS2Token: "token" },
      payment_cancel: { merchantAccount: "M", originalReference: "R" },
      payment_cancelOrRefund: { merchantAccount: "M", originalReference: "R" },
      payment_capture: modificationRequest,
      payment_donate: {
        donationAccount: "AdyenGivingDemo",
        merchantAccount: "M",
        modificationAmount: { currency: "EUR", value: 500 },
      },
      payment_getAuthenticationResult: { merchantAccount: "M", pspReference: "P" },
      payment_refund: modificationRequest,
      payment_retrieve3ds2Result: { merchantAccount: "M", pspReference: "P" },
      payment_technicalCancel: { merchantAccount: "M", originalMerchantReference: "REF" },
      payment_voidPendingRefund: { merchantAccount: "M", originalReference: "R" },
    };
    for (const tool of MCP_TOOLS) {
      const input = inputs[tool.name];
      expect(input).toBeDefined();
      const result = await callTool(tool.name, input, client);
      expect(result).toBeDefined();
    }
    expect(calls).toHaveLength(MCP_TOOLS.length);
  });
});
