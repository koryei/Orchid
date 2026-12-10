import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PayoutClient,
  PayoutError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  findTool,
  modifyRequestInput,
  payoutRequestInput,
  submitRequestInput,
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
  { method: "POST", path: "/confirmThirdParty", operationId: "post-confirmThirdParty" },
  { method: "POST", path: "/declineThirdParty", operationId: "post-declineThirdParty" },
  { method: "POST", path: "/payout", operationId: "post-payout" },
  { method: "POST", path: "/storeDetail", operationId: "post-storeDetail" },
  { method: "POST", path: "/storeDetailAndSubmitThirdParty", operationId: "post-storeDetailAndSubmitThirdParty" },
  { method: "POST", path: "/submitThirdParty", operationId: "post-submitThirdParty" },
];

const modifyBody = { merchantAccount: "YOUR_MERCHANT_ACCOUNT", originalReference: "9913140798220028" };

const payoutBody = {
  amount: { currency: "USD", value: 2500 },
  card: { expiryMonth: "03", expiryYear: "2030", holderName: "John Smith", number: "4111111111111111" },
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  reference: "P9999999999999999",
};

const storeDetailBody = {
  bank: { bankName: "AbnAmro", countryCode: "NL", iban: "NL32ABNA0515071439", ownerName: "Adyen" },
  dateOfBirth: "1990-01-01",
  entityType: "Company" as const,
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  nationality: "NL",
  recurring: { contract: "PAYOUT" as const },
  shopperEmail: "shopper@email.com",
  shopperReference: "YOUR_UNIQUE_SHOPPER_ID",
};

const storeAndSubmitBody = {
  amount: { currency: "EUR", value: 2000 },
  dateOfBirth: "1990-01-01",
  entityType: "Company" as const,
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  nationality: "NL",
  recurring: { contract: "PAYOUT" as const },
  reference: "Your Reference",
  shopperEmail: "s.hopper@test.com",
  shopperReference: "YOUR_SHOPPER_REFERENCE",
};

const submitBody = {
  amount: { currency: "EUR", value: 1000 },
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
  recurring: { contract: "PAYOUT" as const },
  reference: "PayoutPayment-0001",
  selectedRecurringDetailReference: "LATEST",
  shopperEmail: "shopper@email.com",
  shopperReference: "YOUR_UNIQUE_SHOPPER_ID",
};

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

describe("PayoutClient", () => {
  test("confirmThirdParty posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () => jsonResponse({ pspReference: "991617894325358C", response: "[payout-confirm-received]" }),
        captured
      ),
    });
    const result = await client.confirmThirdParty(modifyBody);
    expect(result.response).toBe("[payout-confirm-received]");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/confirmThirdParty`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(modifyBody);
  });

  test("declineThirdParty honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new PayoutClient({
      baseUrl: "https://example.test/pal/servlet/Payout/v50/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ pspReference: "991617894325360J", response: "[payout-decline-received]" }), captured),
    });
    const result = await client.declineThirdParty(modifyBody);
    expect(result.pspReference).toBe("991617894325360J");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/pal/servlet/Payout/v50/declineThirdParty");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("payout returns the parsed payout response", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ pspReference: "881617894325358C", resultCode: "Authorised" }), captured),
    });
    const result = await client.payout(payoutBody);
    expect(result.resultCode).toBe("Authorised");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url.endsWith("/payout")).toBe(true);
    expect(JSON.parse(call.body ?? "{}")).toEqual(payoutBody);
  });

  test("storeDetail sends the required recurring contract fields", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        () => jsonResponse({ pspReference: "991617894326362D", recurringDetailReference: "9916178936754752", resultCode: "Success" }),
        captured
      ),
    });
    const result = await client.storeDetail(storeDetailBody);
    expect(result.recurringDetailReference).toBe("9916178936754752");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url.endsWith("/storeDetail")).toBe(true);
    expect(captured.length).toBe(1);
  });

  test("storeDetailAndSubmitThirdParty and submitThirdParty hit their own paths", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ pspReference: "881617894325358C", resultCode: "payout-submit-received" }), captured),
    });
    const stored = await client.storeDetailAndSubmitThirdParty(storeAndSubmitBody);
    expect(stored.resultCode).toBe("payout-submit-received");
    const submitted = await client.submitThirdParty(submitBody);
    expect(submitted.resultCode).toBe("payout-submit-received");
    expect(captured.map((c) => c.url.replace(DEFAULT_BASE_URL, ""))).toEqual([
      "/storeDetailAndSubmitThirdParty",
      "/submitThirdParty",
    ]);
  });

  test("throws PayoutError for a non-retryable client error without retrying", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400, message: "Unexpected input" }, 400), captured),
    });
    const error = await client.payout(payoutBody).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    const err = error as PayoutError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
    expect(captured.length).toBe(1);
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Success" })),
        captured
      ),
    });
    const result = await client.storeDetail(storeDetailBody);
    expect(result.resultCode).toBe("Success");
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
            : jsonResponse({ resultCode: "Success" }),
        captured
      ),
    });
    const result = await client.submitThirdParty(submitBody);
    expect(result.resultCode).toBe("Success");
    expect(captured.length).toBe(2);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.confirmThirdParty(modifyBody).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    expect((error as PayoutError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.declineThirdParty(modifyBody).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.payout(payoutBody).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    expect((error as PayoutError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({ apiKey: "key\r\nX-Injected: 1", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.storeDetail(storeDetailBody).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.submitThirdParty(submitBody).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("confirmThirdParty handler validates input and forwards the body", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ pspReference: "991617894325358C", response: "[payout-confirm-received]" }), captured),
    });
    const tool = tools.find((t) => t.name === "confirmThirdParty");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ ...modifyBody, additionalData: { key: "value" } })) as { response?: string };
    expect(result.response).toBe("[payout-confirm-received]");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ...modifyBody, additionalData: { key: "value" } });
  });

  test("payout handler drops undefined optional fields", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Authorised" }), captured) });
    const tool = tools.find((t) => t.name === "payout");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      ...payoutBody,
      shopperReference: undefined,
      shopperInteraction: "Ecommerce",
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    const body = JSON.parse(call.body ?? "{}") as Record<string, unknown>;
    expect(body.shopperInteraction).toBe("Ecommerce");
    expect("shopperReference" in body).toBe(false);
  });

  test("storeDetail, storeDetailAndSubmitThirdParty and submitThirdParty handlers are wired", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ pspReference: "1", resultCode: "Success", recurringDetailReference: "2" }), captured),
    });
    for (const [name, body] of [
      ["storeDetail", storeDetailBody],
      ["storeDetailAndSubmitThirdParty", storeAndSubmitBody],
      ["submitThirdParty", submitBody],
    ] as const) {
      const tool = tools.find((t) => t.name === name);
      if (!tool) throw new Error(`tool missing: ${name}`);
      await tool.handler(body);
    }
    expect(captured.map((c) => c.url.replace(DEFAULT_BASE_URL, ""))).toEqual([
      "/storeDetail",
      "/storeDetailAndSubmitThirdParty",
      "/submitThirdParty",
    ]);
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(modifyRequestInput.safeParse({}).success).toBe(false);
    expect(modifyRequestInput.safeParse({ ...modifyBody, unexpected: true }).success).toBe(false);
    expect(modifyRequestInput.safeParse(modifyBody).success).toBe(true);
    expect(payoutRequestInput.safeParse({ merchantAccount: "M", reference: "R" }).success).toBe(false);
    expect(payoutRequestInput.safeParse({ ...payoutBody, amount: { currency: "USD", value: 1.5 } }).success).toBe(false);
    expect(submitRequestInput.safeParse({ ...submitBody, nationality: "NL" }).success).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(6);
    expect(findTool("submitThirdParty")?.path).toBe("/submitThirdParty");
    expect(findTool("missing")).toBeUndefined();
  });
});
