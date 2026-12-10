import { describe, expect, test } from "bun:test";
import { DEFAULT_BASE_URL, PaymentClient, PaymentError, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpTools, findTool, refundInput, authoriseInput } from "../src/mcp";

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
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("PaymentClient", () => {
  test("authorise posts JSON to the default base URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () =>
          jsonResponse({
            pspReference: "8535696328971869",
            resultCode: "Authorised",
            authCode: "123456",
            refusalReason: "",
          }),
        captured
      ),
    });
    const result = await client.authorise({
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      reference: "YOUR_REFERENCE",
      amount: { currency: "EUR", value: 1500 },
      card: { number: "4111111111111111", expiryMonth: "03", expiryYear: "2030", cvc: "737" },
    });
    expect(result.resultCode).toBe("Authorised");
    expect(result.pspReference).toBe("8535696328971869");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/authorise`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      reference: "YOUR_REFERENCE",
      amount: { currency: "EUR", value: 1500 },
      card: { number: "4111111111111111", expiryMonth: "03", expiryYear: "2030", cvc: "737" },
    });
  });

  test("capture honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new PaymentClient({
      baseUrl: "https://example.test/pal/servlet/Payment/v40/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ pspReference: "861617892359057J", response: "[capture-received]" }), captured),
    });
    const result = await client.capture({
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      modificationAmount: { currency: "EUR", value: 500 },
      originalReference: "COPY_PSP_REFERENCE",
      reference: "YOUR_REFERENCE",
    });
    expect(result.response).toBe("[capture-received]");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/pal/servlet/Payment/v40/capture");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("adjustAuthorisation, cancel, cancelOrRefund, donate, refund, technicalCancel and voidPendingRefund route correctly", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ pspReference: "851617892360718D", response: "[cancel-received]" }), captured),
    });
    await client.adjustAuthorisation({
      merchantAccount: "M",
      modificationAmount: { currency: "USD", value: 1700 },
      originalReference: "ORIG",
    });
    await client.cancel({ merchantAccount: "M", originalReference: "ORIG" });
    await client.cancelOrRefund({ merchantAccount: "M", originalReference: "ORIG" });
    await client.donate({
      merchantAccount: "M",
      donationAccount: "Charity",
      modificationAmount: { currency: "EUR", value: 500 },
    });
    await client.refund({
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 500 },
      originalReference: "ORIG",
    });
    await client.technicalCancel({ merchantAccount: "M", originalMerchantReference: "MERCH" });
    await client.voidPendingRefund({ merchantAccount: "M", originalReference: "ORIG" });
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "adjustAuthorisation",
      "cancel",
      "cancelOrRefund",
      "donate",
      "refund",
      "technicalCancel",
      "voidPendingRefund",
    ]);
  });

  test("authorise3d, authorise3ds2 and retrieve3ds2Result return typed payloads", async () => {
    const captured: Captured[] = [];
    let call = 0;
    const client = createClient({
      fetch: mockFetch(() => {
        call += 1;
        if (call === 3) {
          return jsonResponse({ threeDS2Result: { transStatus: "Y", eci: "05" } });
        }
        return jsonResponse({ resultCode: "Authorised", pspReference: "PSP" });
      }, captured),
    });
    const r3d = await client.authorise3d({ merchantAccount: "M", md: "md-value", paResponse: "pa-value" });
    expect(r3d.resultCode).toBe("Authorised");
    const r3ds2 = await client.authorise3ds2({
      merchantAccount: "M",
      reference: "REF",
      amount: { currency: "EUR", value: 1000 },
      threeDS2Token: "token",
    });
    expect(r3ds2.pspReference).toBe("PSP");
    const threeDS = await client.retrieve3ds2Result({ merchantAccount: "M", pspReference: "PSP" });
    expect(threeDS.threeDS2Result?.transStatus).toBe("Y");
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "authorise3d",
      "authorise3ds2",
      "retrieve3ds2Result",
    ]);
  });

  test("throws PaymentError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400, message: "bad request" }, 400)),
    });
    const error = await client.authorise({
      merchantAccount: "M",
      reference: "R",
      amount: { currency: "EUR", value: 1 },
    }).catch((e: unknown) => e);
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
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Authorised" })),
        captured
      ),
    });
    const result = await client.authorise({
      merchantAccount: "M",
      reference: "R",
      amount: { currency: "EUR", value: 1 },
    });
    expect(result.resultCode).toBe("Authorised");
    expect(captured.length).toBe(3);
  });

  test("honours Retry-After on 429 responses", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" })
            : jsonResponse({ pspReference: "PSP", response: "[refund-received]" }),
        captured
      ),
    });
    const result = await client.refund({
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 1 },
      originalReference: "ORIG",
    });
    expect(result.response).toBe("[refund-received]");
    expect(captured.length).toBe(2);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.cancel({ merchantAccount: "M", originalReference: "ORIG" }).catch((e: unknown) => e);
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
    const error = await client.donate({
      merchantAccount: "M",
      donationAccount: "C",
      modificationAmount: { currency: "EUR", value: 1 },
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.authorise({
      merchantAccount: "M",
      reference: "R",
      amount: { currency: "EUR", value: 1 },
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentError);
    expect((error as PaymentError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.cancel({ merchantAccount: "M", originalReference: "O" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.voidPendingRefund({ merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PaymentError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("authorise handler validates input and forwards optional fields", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Authorised", pspReference: "PSP" }), captured),
    });
    const tool = tools.find((t) => t.name === "authorise");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      merchantAccount: "M",
      reference: "R",
      amount: { currency: "EUR", value: 1500 },
      shopperEmail: "s.hopper@test.com",
      shopperInteraction: "Ecommerce",
      metadata: { key: "value" },
      recurringProcessingModel: "Subscription",
    })) as { resultCode?: string };
    expect(result.resultCode).toBe("Authorised");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "M",
      reference: "R",
      amount: { currency: "EUR", value: 1500 },
      shopperEmail: "s.hopper@test.com",
      shopperInteraction: "Ecommerce",
      metadata: { key: "value" },
      recurringProcessingModel: "Subscription",
    });
  });

  test("refund handler sends only the provided fields", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ pspReference: "PSP", response: "[refund-received]" }), captured),
    });
    const tool = tools.find((t) => t.name === "refund");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 500 },
      originalReference: "ORIG",
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "M",
      modificationAmount: { currency: "EUR", value: 500 },
      originalReference: "ORIG",
    });
  });

  test("every MCP tool handler executes against a mock transport", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ pspReference: "PSP", response: "[capture-received]" }), captured),
    });
    const minimalInputs: Record<string, unknown> = {
      adjustAuthorisation: { merchantAccount: "M", modificationAmount: { currency: "EUR", value: 1 }, originalReference: "O" },
      authorise: { merchantAccount: "M", reference: "R", amount: { currency: "EUR", value: 1 } },
      authorise3d: { merchantAccount: "M", md: "md", paResponse: "pa" },
      authorise3ds2: { merchantAccount: "M", reference: "R", amount: { currency: "EUR", value: 1 } },
      cancel: { merchantAccount: "M", originalReference: "O" },
      cancelOrRefund: { merchantAccount: "M", originalReference: "O" },
      capture: { merchantAccount: "M", modificationAmount: { currency: "EUR", value: 1 }, originalReference: "O" },
      donate: { merchantAccount: "M", donationAccount: "C", modificationAmount: { currency: "EUR", value: 1 } },
      refund: { merchantAccount: "M", modificationAmount: { currency: "EUR", value: 1 }, originalReference: "O" },
      retrieve3ds2Result: { merchantAccount: "M", pspReference: "PSP" },
      technicalCancel: { merchantAccount: "M", originalMerchantReference: "MR" },
      voidPendingRefund: { merchantAccount: "M" },
    };
    expect(Object.keys(minimalInputs).sort()).toEqual(SPEC_ENDPOINTS.map((e) => e.path.slice(1)).sort());
    for (const tool of tools) {
      const result = (await tool.handler(minimalInputs[tool.name])) as Record<string, unknown>;
      expect(result).toBeDefined();
    }
    expect(captured.length).toBe(tools.length);
    for (const call of captured) {
      expect(call.method).toBe("POST");
      expect(call.headers.get("Content-Type")).toBe("application/json");
    }
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(authoriseInput.safeParse({}).success).toBe(false);
    expect(authoriseInput.safeParse({ merchantAccount: "M", reference: "R" }).success).toBe(false);
    expect(authoriseInput.safeParse({ merchantAccount: "M", reference: "R", amount: { currency: "EUR", value: 1 } }).success).toBe(true);
    expect(
      authoriseInput.safeParse({ merchantAccount: "M", reference: "R", amount: { currency: "EUR", value: 1 }, unexpected: true }).success
    ).toBe(false);
    expect(refundInput.safeParse({}).success).toBe(false);
    expect(refundInput.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(
      refundInput.safeParse({ merchantAccount: "M", modificationAmount: { currency: "EUR", value: 1 }, originalReference: "O" }).success
    ).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(12);
    expect(findTool("capture")?.path).toBe("/capture");
    expect(findTool("missing")).toBeUndefined();
  });
});
