import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PayoutServiceClient,
  PayoutServiceError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  confirmThirdPartyInput,
  createMcpTools,
  findTool,
  payoutInput,
  storeDetailInput,
  submitThirdPartyInput,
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

describe("PayoutServiceClient", () => {
  test("payout posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ pspReference: "991617894325358C", resultCode: "Authorised" }), captured),
    });
    const result = await client.payout({
      amount: { currency: "EUR", value: 1000 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      reference: "PayoutPayment-0001",
    });
    expect(result.resultCode).toBe("Authorised");
    expect(result.pspReference).toBe("991617894325358C");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/payout`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 1000 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      reference: "PayoutPayment-0001",
    });
  });

  test("confirmThirdParty honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new PayoutServiceClient({
      baseUrl: "https://pal-test.adyen.com/pal/servlet/Payout/v51/",
      basicAuth: "storePayout@Company:secret",
      fetch: mockFetch(() => jsonResponse({ pspReference: "991617894325358C", response: "[payout-confirm-received]" }), captured),
    });
    const result = await client.confirmThirdParty({
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      originalReference: "9913140798220028",
    });
    expect(result.response).toBe("[payout-confirm-received]");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/confirmThirdParty`);
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("storePayout@Company:secret")}`);
  });

  test("declineThirdParty and storeDetail hit their own paths", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        () => jsonResponse({ pspReference: "991617894325360J", resultCode: "Success", recurringDetailReference: "1" }),
        captured
      ),
    });
    await client.declineThirdParty({ merchantAccount: "M", originalReference: "R" });
    await client.storeDetail({
      merchantAccount: "M",
      shopperEmail: "shopper@email.com",
      shopperReference: "SHOPPER",
      recurring: { contract: "PAYOUT" },
      dateOfBirth: "1990-01-01",
      nationality: "NL",
      entityType: "Company",
    });
    expect(captured.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/declineThirdParty`,
      `${DEFAULT_BASE_URL}/storeDetail`,
    ]);
  });

  test("storeDetailAndSubmitThirdParty and submitThirdParty return parsed payloads", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ pspReference: "1", resultCode: "payout-submit-received" })
            : jsonResponse({ pspReference: "2", resultCode: "payout-submit-received" }),
        captured
      ),
    });
    const stored = await client.storeDetailAndSubmitThirdParty({
      amount: { currency: "EUR", value: 2000 },
      merchantAccount: "M",
      reference: "Ref",
      shopperEmail: "s.hopper@test.com",
      shopperReference: "SHOPPER",
      recurring: { contract: "PAYOUT" },
      dateOfBirth: "1990-01-01",
      nationality: "NL",
      entityType: "Company",
    });
    const submitted = await client.submitThirdParty({
      amount: { currency: "EUR", value: 1000 },
      merchantAccount: "M",
      reference: "PayoutPayment-0001",
      shopperEmail: "shopper@email.com",
      shopperReference: "SHOPPER",
      recurring: { contract: "PAYOUT" },
      selectedRecurringDetailReference: "LATEST",
    });
    expect(stored.pspReference).toBe("1");
    expect(submitted.pspReference).toBe("2");
    expect(captured.length).toBe(2);
  });

  test("throws PayoutServiceError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 422 }, 422)),
    });
    const error = await client.payout({ merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutServiceError);
    const err = error as PayoutServiceError;
    expect(err.status).toBe(422);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }) : jsonResponse({ resultCode: "Success" }),
        captured
      ),
    });
    const result = await client.storeDetail({ merchantAccount: "M" });
    expect(result.resultCode).toBe("Success");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 503", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "unavailable" }, 503), captured),
    });
    const error = await client.submitThirdParty({ merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutServiceError);
    expect((error as PayoutServiceError).status).toBe(503);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.payout({ merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client.storeDetail({ merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutServiceError);
    expect((error as PayoutServiceError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.payout({ merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutServiceError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.payout({ merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutServiceError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("payout handler validates input, drops undefined fields and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Authorised", pspReference: "PSP" }), captured),
    });
    const tool = tools.find((t) => t.name === "payout");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      amount: { currency: "USD", value: 2500 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      reference: "P9999999999999999",
      shopperInteraction: "Ecommerce",
    })) as { resultCode?: string };
    expect(result.resultCode).toBe("Authorised");
    expect(captured.length).toBe(1);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      amount: { currency: "USD", value: 2500 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      reference: "P9999999999999999",
      shopperInteraction: "Ecommerce",
    });
  });

  test("confirmThirdParty handler forwards nested additionalData", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ response: "ok" }), captured) });
    const tool = tools.find((t) => t.name === "confirmThirdParty");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      merchantAccount: "M",
      originalReference: "R",
      additionalData: { key: "value" },
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/confirmThirdParty`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      additionalData: { key: "value" },
      merchantAccount: "M",
      originalReference: "R",
    });
  });

  test("storeDetail handler posts bank details for a company entity", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    const tool = tools.find((t) => t.name === "storeDetail");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      bank: { iban: "NL32ABNA0515071439", ownerName: "Adyen", countryCode: "NL" },
      entityType: "Company",
      merchantAccount: "M",
      nationality: "NL",
      recurring: { contract: "PAYOUT" },
      shopperEmail: "shopper@email.com",
      shopperReference: "YOUR_UNIQUE_SHOPPER_ID",
      dateOfBirth: "1990-01-01",
    });
    const body = JSON.parse(captured[0]?.body ?? "{}");
    expect(body.bank.iban).toBe("NL32ABNA0515071439");
    expect(body.entityType).toBe("Company");
    expect(body.recurring).toEqual({ contract: "PAYOUT" });
  });

  test("every MCP tool handler is wired to the SDK and rejects invalid input", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    expect(tools.length).toBe(SPEC_ENDPOINTS.length);
    const validInputs: Record<string, unknown> = {
      confirmThirdParty: { merchantAccount: "M", originalReference: "R" },
      declineThirdParty: { merchantAccount: "M", originalReference: "R" },
      payout: { amount: { currency: "EUR", value: 1 }, merchantAccount: "M", reference: "R" },
      storeDetail: {
        merchantAccount: "M",
        shopperEmail: "a@b.com",
        shopperReference: "S",
        recurring: { contract: "PAYOUT" },
        dateOfBirth: "1990-01-01",
        nationality: "NL",
        entityType: "Company",
      },
      storeDetailAndSubmitThirdParty: {
        amount: { currency: "EUR", value: 1 },
        merchantAccount: "M",
        reference: "R",
        shopperEmail: "a@b.com",
        shopperReference: "S",
        recurring: { contract: "PAYOUT" },
        dateOfBirth: "1990-01-01",
        nationality: "NL",
        entityType: "Company",
      },
      submitThirdParty: {
        amount: { currency: "EUR", value: 1 },
        merchantAccount: "M",
        reference: "R",
        shopperEmail: "a@b.com",
        shopperReference: "S",
        recurring: { contract: "PAYOUT" },
        selectedRecurringDetailReference: "LATEST",
      },
    };
    for (const tool of tools) {
      const input = validInputs[tool.name];
      if (!input) throw new Error(`missing fixture for ${tool.name}`);
      const parsed = tool.inputSchema.safeParse(input);
      expect(parsed.success).toBe(true);
      await tool.handler(input);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...input, unexpectedKey: true }).success).toBe(false);
    }
    expect(captured.length).toBe(tools.length);
  });

  test("strict schemas reject malformed values", () => {
    expect(confirmThirdPartyInput.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(payoutInput.safeParse({ amount: { currency: "EUR", value: 1.5 }, merchantAccount: "M", reference: "R" }).success).toBe(false);
    expect(payoutInput.safeParse({ amount: { currency: "EURO", value: 1 }, merchantAccount: "M", reference: "R" }).success).toBe(false);
    expect(storeDetailInput.safeParse({ merchantAccount: "M", shopperEmail: "not-an-email" }).success).toBe(false);
    expect(
      submitThirdPartyInput.safeParse({
        amount: { currency: "EUR", value: 1 },
        merchantAccount: "M",
        reference: "R",
        shopperEmail: "a@b.com",
        shopperReference: "S",
        recurring: { contract: "PAYOUT" },
      }).success
    ).toBe(false);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(6);
    expect(findTool("submitThirdParty")?.path).toBe("/submitThirdParty");
    expect(findTool("missing")).toBeUndefined();
  });
});
