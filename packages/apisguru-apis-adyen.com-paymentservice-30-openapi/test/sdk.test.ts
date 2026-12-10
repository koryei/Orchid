import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PaymentClient,
  PaymentError,
  SDK_ENDPOINTS,
  type ModificationResult,
  type PaymentResult,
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

const modificationResponse: ModificationResult = {
  pspReference: "851617892360718D",
  response: "[capture-received]",
};

const paymentResponse: PaymentResult = {
  pspReference: "851617892360718D",
  resultCode: "Authorised",
};

describe("SDK_ENDPOINTS", () => {
  test("covers every PaymentService OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual([
      "POST /adjustAuthorisation",
      "POST /authorise",
      "POST /authorise3d",
      "POST /cancel",
      "POST /cancelOrRefund",
      "POST /capture",
      "POST /refund",
      "POST /technicalCancel",
      "POST /voidPendingRefund",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.operationId.startsWith("post-")).toBe(true);
    }
  });
});

describe("PaymentClient transport", () => {
  test("posts JSON to the versioned Payment endpoint with the API key header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(paymentResponse));
    const client = new PaymentClient({ apiKey: "test-key", fetch });
    const result = await client.authorise({
      amount: { currency: "EUR", value: 1500 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      reference: "YOUR_REFERENCE",
    });

    expect(result.resultCode).toBe("Authorised");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/authorise`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 1500 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      reference: "YOUR_REFERENCE",
    });
  });

  test("sends basic authentication when username and password are configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(paymentResponse));
    const client = new PaymentClient({ username: "ws@Company.Account", password: "secret", fetch });
    await client.authorise3d({ md: "md-value", merchantAccount: "M", paResponse: "pa-value" });
    const call = calls[0] as RecordedCall;
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("ws@Company.Account:secret")}`);
    expect(call.headers.get("X-API-Key")).toBeNull();
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/authorise3d`);
  });

  test("honours a custom base URL without trailing slashes", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(modificationResponse));
    const client = new PaymentClient({ baseUrl: "https://example.test/pal/v30/", fetch });
    await client.capture({
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 500 },
      originalReference: "PSP",
    });
    expect((calls[0] as RecordedCall).url).toBe("https://example.test/pal/v30/capture");
  });

  test("routes every modification method to its OpenAPI path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(modificationResponse));
    const client = new PaymentClient({ fetch });
    await client.adjustAuthorisation({
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 1 },
      originalReference: "PSP",
    });
    await client.cancel({ merchantAccount: "M", originalReference: "PSP" });
    await client.cancelOrRefund({ merchantAccount: "M", originalReference: "PSP" });
    await client.refund({
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 1 },
      originalReference: "PSP",
    });
    await client.technicalCancel({ merchantAccount: "M", originalMerchantReference: "REF" });
    await client.voidPendingRefund({ merchantAccount: "M", tenderReference: "TENDER" });

    expect(calls.map((c) => new URL(c.url).pathname.replace(/^.*\/v30/, ""))).toEqual([
      "/adjustAuthorisation",
      "/cancel",
      "/cancelOrRefund",
      "/refund",
      "/technicalCancel",
      "/voidPendingRefund",
    ]);
  });
});

describe("PaymentClient error handling", () => {
  test("throws PaymentError with the response body for validation failures", async () => {
    const payload = { errorCode: "702", errorType: "validation", message: "Unexpected input", status: 400 };
    const { fetch, calls } = mockFetch(() => jsonResponse(payload, 400));
    const client = new PaymentClient({ fetch, maxRetries: 0 });

    const failure = client.authorise({
      amount: { currency: "EUR", value: 1 },
      merchantAccount: "M",
      reference: "R",
    });
    await expect(failure).rejects.toBeInstanceOf(PaymentError);
    await failure.catch((error: unknown) => {
      const err = error as PaymentError;
      expect(err.status).toBe(400);
      expect(err.body).toEqual(payload);
    });
    expect(calls).toHaveLength(1);
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse(modificationResponse)
    );
    const client = new PaymentClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.cancel({ merchantAccount: "M", originalReference: "PSP" });
    expect(result.response).toBe("[capture-received]");
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({}, 429, { "Retry-After": "0" }) : jsonResponse(modificationResponse)
    );
    const client = new PaymentClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.refund({
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 1 },
      originalReference: "PSP",
    });
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PaymentClient({ fetch, maxRetries: 0 });
    await expect(client.voidPendingRefund({ merchantAccount: "M" })).rejects.toBeInstanceOf(PaymentError);
  });

  test("blocks header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => jsonResponse(modificationResponse));
    const client = new PaymentClient({ fetch, apiKey: "bad\r\nInjected: 1" });
    await expect(client.cancel({ merchantAccount: "M", originalReference: "PSP" })).rejects.toBeInstanceOf(
      PaymentError
    );
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("authorise handler is wired to the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(paymentResponse));
    const client = new PaymentClient({ fetch });
    const tool = getTool("payment_authorise");
    expect(tool).toBeDefined();
    const result = await callTool(
      "payment_authorise",
      { amount: { currency: "EUR", value: 1500 }, merchantAccount: "M", reference: "R" },
      client
    );
    expect(result).toEqual(paymentResponse);
    expect(calls).toHaveLength(1);
    expect(new URL((calls[0] as RecordedCall).url).pathname.endsWith("/authorise")).toBe(true);
  });

  test("every tool handler executes against its OpenAPI path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(modificationResponse));
    const client = new PaymentClient({ fetch });
    const inputs: Record<string, unknown> = {
      payment_adjustAuthorisation: {
        merchantAccount: "M",
        modificationAmount: { currency: "EUR", value: 1 },
        originalReference: "PSP",
      },
      payment_authorise: { amount: { currency: "EUR", value: 1 }, merchantAccount: "M", reference: "R" },
      payment_authorise3d: { md: "m", merchantAccount: "M", paResponse: "p" },
      payment_cancel: { merchantAccount: "M", originalReference: "PSP" },
      payment_cancelOrRefund: { merchantAccount: "M", originalReference: "PSP" },
      payment_capture: {
        merchantAccount: "M",
        modificationAmount: { currency: "EUR", value: 1 },
        originalReference: "PSP",
      },
      payment_refund: {
        merchantAccount: "M",
        modificationAmount: { currency: "EUR", value: 1 },
        originalReference: "PSP",
      },
      payment_technicalCancel: { merchantAccount: "M", originalMerchantReference: "REF" },
      payment_voidPendingRefund: { merchantAccount: "M", tenderReference: "TENDER" },
    };
    for (const tool of MCP_TOOLS) {
      const input = inputs[tool.name];
      expect(input).toBeDefined();
      await callTool(tool.name, input, client);
    }
    expect(calls).toHaveLength(MCP_TOOLS.length);
    const paths = calls.map((c) => new URL(c.url).pathname.replace(/^.*\/v30/, ""));
    expect(paths).toEqual(MCP_TOOLS.map((t) => t.path));
  });

  test("callTool rejects inputs that violate the strict schema", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new PaymentClient({ fetch });
    await expect(callTool("payment_capture", { merchantAccount: "M" }, client)).rejects.toThrow(
      /Invalid input/
    );
    await expect(
      callTool("payment_authorise", { amount: { currency: "EUR", value: 1 } }, client)
    ).rejects.toThrow(/Invalid input/);
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("payment_unknown", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
