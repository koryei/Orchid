import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PaymentClient,
  PaymentError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  authorise3dInputSchema,
  authoriseInputSchema,
  captureInput,
  createMcpTools,
  findTool,
  refundInput,
  retrieve3ds2ResultInput,
} from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS = [
  { method: "POST", path: "/adjustAuthorisation", operationId: "post-adjustAuthorisation" },
  { method: "POST", path: "/authorise", operationId: "post-authorise" },
  { method: "POST", path: "/authorise3d", operationId: "post-authorise3d" },
  { method: "POST", path: "/authorise3ds2", operationId: "post-authorise3ds2" },
  { method: "POST", path: "/cancel", operationId: "post-cancel" },
  { method: "POST", path: "/cancelOrRefund", operationId: "post-cancelOrRefund" },
  { method: "POST", path: "/capture", operationId: "post-capture" },
  { method: "POST", path: "/donate", operationId: "post-donate" },
  { method: "POST", path: "/refund", operationId: "post-refund" },
  { method: "POST", path: "/retrieve3ds2Result", operationId: "post-retrieve3ds2Result" },
  { method: "POST", path: "/technicalCancel", operationId: "post-technicalCancel" },
  { method: "POST", path: "/voidPendingRefund", operationId: "post-voidPendingRefund" },
];

const MOD_RESULT = { pspReference: "851617892360718D", response: "[capture-received]" };

/** Minimal valid body per MCP tool name, used to exercise every handler. */
function validInput(name: string): unknown {
  switch (name) {
    case "authorise":
      return { amount: { currency: "EUR", value: 1 }, merchantAccount: "M", reference: "r" };
    case "authorise3d":
      return { merchantAccount: "M", md: "m", paResponse: "p" };
    case "authorise3ds2":
      return { amount: { currency: "EUR", value: 1 }, merchantAccount: "M", reference: "r", threeDS2Token: "t" };
    case "donate":
      return { donationAccount: "D", merchantAccount: "M", modificationAmount: { currency: "EUR", value: 1 } };
    case "retrieve3ds2Result":
      return { merchantAccount: "M", pspReference: "P" };
    case "capture":
    case "refund":
      return { merchantAccount: "M", modificationAmount: { currency: "EUR", value: 1 }, originalReference: "R" };
    case "technicalCancel":
      return { merchantAccount: "M", originalMerchantReference: "ref" };
    case "cancelOrRefund":
      return { merchantAccount: "M", originalReference: "R" };
    default:
      return { merchantAccount: "M", originalReference: "R" };
  }
}

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path, operationId: e.operationId }))).toEqual(
      SPEC_ENDPOINTS
    );
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("PaymentClient", () => {
  test("authorise posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ resultCode: "Authorised", pspReference: "PSP1" }), captured),
    });
    const result = await client.authorise({
      amount: { currency: "EUR", value: 1500 },
      merchantAccount: "MerchantAccount",
      reference: "ref-1",
      card: { number: "4111111111111111", expiryMonth: "03", expiryYear: "2030", cvc: "737" },
    });
    expect(result.resultCode).toBe("Authorised");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/authorise`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 1500 },
      merchantAccount: "MerchantAccount",
      reference: "ref-1",
      card: { number: "4111111111111111", expiryMonth: "03", expiryYear: "2030", cvc: "737" },
    });
  });

  test("every SDK method hits its own path", async () => {
    const captured: Captured[] = [];
    const client = new PaymentClient({ fetch: mockFetch(() => jsonResponse(MOD_RESULT), captured) });
    const amount = { currency: "EUR", value: 500 };
    await client.adjustAuthorisation({ merchantAccount: "M", modificationAmount: amount, originalReference: "R" });
    await client.authorise({ amount, merchantAccount: "M", reference: "r" });
    await client.authorise3d({ merchantAccount: "M", md: "md", paResponse: "pa" });
    await client.authorise3ds2({ amount, merchantAccount: "M", reference: "r", threeDS2Token: "token" });
    await client.cancel({ merchantAccount: "M", originalReference: "R" });
    await client.cancelOrRefund({ merchantAccount: "M", originalReference: "R" });
    await client.capture({ merchantAccount: "M", modificationAmount: amount, originalReference: "R" });
    await client.donate({ donationAccount: "D", merchantAccount: "M", modificationAmount: amount });
    await client.refund({ merchantAccount: "M", modificationAmount: amount, originalReference: "R" });
    await client.retrieve3ds2Result({ merchantAccount: "M", pspReference: "P" });
    await client.technicalCancel({ merchantAccount: "M", originalMerchantReference: "ref" });
    await client.voidPendingRefund({ merchantAccount: "M", originalReference: "R" });
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual(
      SPEC_ENDPOINTS.map((e) => e.path.slice(1))
    );
    for (const call of captured) {
      expect(call.method).toBe("POST");
    }
  });

  test("honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new PaymentClient({
      baseUrl: "https://example.test/pal/servlet/Payment/v46/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse(MOD_RESULT), captured),
    });
    const result = await client.capture({ merchantAccount: "M", originalReference: "R" });
    expect(result.response).toBe("[capture-received]");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/pal/servlet/Payment/v46/capture");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("throws PaymentError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400 }, 400)),
    });
    const error = await client
      .authorise({ amount: { currency: "EUR", value: 1 }, merchantAccount: "M", reference: "r" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentError);
    const err = error as PaymentError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse(MOD_RESULT)),
        captured
      ),
    });
    const result = await client.refund({ merchantAccount: "M", originalReference: "R" });
    expect(result.pspReference).toBe("851617892360718D");
    expect(captured.length).toBe(3);
  });

  test("honours Retry-After when the API is rate limited", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "1" })
            : jsonResponse(MOD_RESULT),
        captured
      ),
    });
    const started = Date.now();
    const result = await client.cancel({ merchantAccount: "M", originalReference: "R" });
    expect(result.pspReference).toBe("851617892360718D");
    expect(captured.length).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.cancel({ merchantAccount: "M", originalReference: "R" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentError);
    expect((error as PaymentError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client
      .authorise({ amount: { currency: "EUR", value: 1 }, merchantAccount: "M", reference: "r" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.retrieve3ds2Result({ merchantAccount: "M", pspReference: "P" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentError);
    expect((error as PaymentError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.cancel({ merchantAccount: "M", originalReference: "R" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.cancel({ merchantAccount: "M", originalReference: "R" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("authorise handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Authorised" }), captured),
    });
    const tool = tools.find((t) => t.name === "authorise");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      amount: { currency: "EUR", value: 1000 },
      merchantAccount: "M",
      reference: "ref-1",
      shopperInteraction: "Ecommerce",
    })) as { resultCode?: string };
    expect(result.resultCode).toBe("Authorised");
    expect(captured.length).toBe(1);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 1000 },
      merchantAccount: "M",
      reference: "ref-1",
      shopperInteraction: "Ecommerce",
    });
  });

  test("authorise3d handler forwards md and paResponse without an amount", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Authorised" }), captured) });
    const tool = tools.find((t) => t.name === "authorise3d");
    if (!tool) throw new Error("tool missing");
    await tool.handler({ merchantAccount: "M", md: "md-value", paResponse: "pa-value" });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(new URL(call.url).pathname).toBe("/pal/servlet/Payment/v46/authorise3d");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "M",
      md: "md-value",
      paResponse: "pa-value",
    });
  });

  test("refund handler forwards every optional field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(MOD_RESULT), captured) });
    const tool = tools.find((t) => t.name === "refund");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      additionalData: { "merchant.reference": "x" },
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 500 },
      originalReference: "R",
      reference: "refund-1",
      splits: [{ type: "Default", amount: { value: 250 } }],
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "M",
      additionalData: { "merchant.reference": "x" },
      modificationAmount: { currency: "EUR", value: 500 },
      originalReference: "R",
      reference: "refund-1",
      splits: [{ type: "Default", amount: { value: 250 } }],
    });
  });

  test("every MCP handler dispatches to its own SDK path", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(MOD_RESULT), captured) });
    for (const tool of tools) {
      await tool.handler(validInput(tool.name));
    }
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual(
      SPEC_ENDPOINTS.map((e) => e.path.slice(1))
    );
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(authoriseInputSchema.safeParse({}).success).toBe(false);
    expect(
      authoriseInputSchema.safeParse({
        amount: { currency: "EUR", value: 1 },
        merchantAccount: "M",
        reference: "r",
        unexpected: true,
      }).success
    ).toBe(false);
    expect(authorise3dInputSchema.safeParse({ merchantAccount: "M", md: "m" }).success).toBe(false);
    expect(authorise3dInputSchema.safeParse({ merchantAccount: "M", md: "m", paResponse: "p" }).success).toBe(true);
    expect(captureInput.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(
      captureInput.safeParse({ merchantAccount: "M", modificationAmount: { currency: "EURO", value: 1 } }).success
    ).toBe(false);
    expect(
      captureInput.safeParse({ merchantAccount: "M", modificationAmount: { currency: "EUR", value: 1 } }).success
    ).toBe(true);
    expect(refundInput.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(retrieve3ds2ResultInput.safeParse({ pspReference: "P" }).success).toBe(false);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    expect(findTool("capture")?.path).toBe("/capture");
    expect(findTool("missing")).toBeUndefined();
  });
});
