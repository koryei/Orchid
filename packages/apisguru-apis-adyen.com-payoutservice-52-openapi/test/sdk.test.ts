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
  confirmThirdPartyInput,
  createMcpTools,
  findTool,
  payoutInput,
  storeDetailAndSubmitInput,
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
    const headers = new Headers(init?.headers);
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers,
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

describe("PayoutClient", () => {
  test("payout posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ pspReference: "991", resultCode: "Authorised" }), captured),
    });
    const result = await client.payout({
      amount: { currency: "USD", value: 2500 },
      merchantAccount: "MerchantAccount",
      reference: "P9999999999999999",
    });
    expect(result.pspReference).toBe("991");
    expect(result.resultCode).toBe("Authorised");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/payout`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "USD", value: 2500 },
      merchantAccount: "MerchantAccount",
      reference: "P9999999999999999",
    });
  });

  test("confirmThirdParty and declineThirdParty hit their own paths", async () => {
    const captured: Captured[] = [];
    const client = new PayoutClient({
      baseUrl: "https://example.test/pal/servlet/Payout/v52/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ pspReference: "1", response: "[payout-confirm-received]" }), captured),
    });
    await client.confirmThirdParty({ merchantAccount: "M", originalReference: "9913140798220028" });
    await client.declineThirdParty({ merchantAccount: "M", originalReference: "9913140798220028" });
    expect(captured.map((c) => c.url)).toEqual([
      "https://example.test/pal/servlet/Payout/v52/confirmThirdParty",
      "https://example.test/pal/servlet/Payout/v52/declineThirdParty",
    ]);
    expect(captured[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("storeDetail, storeDetailAndSubmitThirdParty and submitThirdParty are reachable", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ pspReference: "1", resultCode: "payout-submit-received" }), captured),
    });
    await client.storeDetail({ merchantAccount: "M", shopperEmail: "a@b.c", shopperReference: "ref" });
    await client.storeDetailAndSubmitThirdParty({
      amount: { currency: "EUR", value: 2000 },
      dateOfBirth: "1990-01-01",
      entityType: "Company",
      merchantAccount: "M",
      nationality: "NL",
      recurring: { contract: "PAYOUT" },
      reference: "Your Reference",
      shopperEmail: "s.hopper@test.com",
      shopperReference: "ref",
    });
    await client.submitThirdParty({
      amount: { currency: "EUR", value: 1000 },
      merchantAccount: "M",
      recurring: { contract: "PAYOUT" },
      reference: "PayoutPayment-0001",
      selectedRecurringDetailReference: "LATEST",
      shopperEmail: "shopper@email.com",
      shopperReference: "ref",
    });
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "storeDetail",
      "storeDetailAndSubmitThirdParty",
      "submitThirdParty",
    ]);
  });

  test("throws PayoutError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400 }, 400)),
    });
    const error = await client.payout({ merchantAccount: "M", reference: "r" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    const err = error as PayoutError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Received" })),
        captured
      ),
    });
    const result = await client.submitThirdParty({
      amount: { currency: "EUR", value: 1 },
      merchantAccount: "M",
      reference: "r",
    });
    expect(result.resultCode).toBe("Received");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.storeDetail({ merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    expect((error as PayoutError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
            : jsonResponse({ pspReference: "2", response: "ok" }),
        captured
      ),
    });
    const result = await client.confirmThirdParty({ merchantAccount: "M", originalReference: "1" });
    expect(result.response).toBe("ok");
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.payout({ merchantAccount: "M", reference: "r" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client.payout({ merchantAccount: "M", reference: "r" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    expect((error as PayoutError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.payout({ merchantAccount: "M", reference: "r" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.payout({ merchantAccount: "M", reference: "r" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PayoutError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("every tool handler issues exactly one request to its own path", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ pspReference: "1", response: "ok" }), captured) });
    const inputs: Record<string, unknown> = {
      confirmThirdParty: { merchantAccount: "M", originalReference: "1" },
      declineThirdParty: { merchantAccount: "M", originalReference: "1" },
      payout: { amount: { currency: "USD", value: 1 }, merchantAccount: "M", reference: "r" },
      storeDetail: { merchantAccount: "M", shopperEmail: "a@b.c", shopperReference: "ref" },
      storeDetailAndSubmitThirdParty: {
        amount: { currency: "EUR", value: 1 },
        dateOfBirth: "1990-01-01",
        entityType: "Company",
        merchantAccount: "M",
        nationality: "NL",
        recurring: { contract: "PAYOUT" },
        reference: "r",
        shopperEmail: "a@b.c",
        shopperReference: "ref",
      },
      submitThirdParty: {
        amount: { currency: "EUR", value: 1 },
        merchantAccount: "M",
        recurring: { contract: "PAYOUT" },
        reference: "r",
        selectedRecurringDetailReference: "LATEST",
        shopperEmail: "a@b.c",
        shopperReference: "ref",
      },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result).toBeDefined();
    }
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual(
      SPEC_ENDPOINTS.map((e) => e.path.slice(1))
    );
  });

  test("payout handler forwards every optional field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Authorised" }), captured) });
    const tool = tools.find((t) => t.name === "payout");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      amount: { currency: "USD", value: 2500 },
      billingAddress: { city: "Beverly Hills", country: "US", houseNumberOrName: "121", postalCode: "90210" },
      card: { expiryMonth: "03", expiryYear: "2030", holderName: "John Smith", number: "4111111111111111" },
      fraudOffset: 2,
      merchantAccount: "MerchantAccount",
      recurring: { contract: "PAYOUT" },
      reference: "P9999999999999999",
      shopperEmail: "shopper@email.com",
      shopperInteraction: "Ecommerce",
      shopperName: { firstName: "John", lastName: "Smith" },
      shopperReference: "shopper-1",
      telephoneNumber: "3112345678",
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "USD", value: 2500 },
      merchantAccount: "MerchantAccount",
      reference: "P9999999999999999",
      billingAddress: { city: "Beverly Hills", country: "US", houseNumberOrName: "121", postalCode: "90210" },
      card: { expiryMonth: "03", expiryYear: "2030", holderName: "John Smith", number: "4111111111111111" },
      fraudOffset: 2,
      recurring: { contract: "PAYOUT" },
      shopperEmail: "shopper@email.com",
      shopperInteraction: "Ecommerce",
      shopperName: { firstName: "John", lastName: "Smith" },
      shopperReference: "shopper-1",
      telephoneNumber: "3112345678",
    });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(confirmThirdPartyInput.safeParse({}).success).toBe(false);
    expect(confirmThirdPartyInput.safeParse({ merchantAccount: "M", originalReference: "1", extra: true }).success).toBe(
      false
    );
    expect(payoutInput.safeParse({ merchantAccount: "M", reference: "r" }).success).toBe(false);
    expect(payoutInput.safeParse({ amount: { currency: "USD", value: 1 }, merchantAccount: "M", reference: "r" }).success).toBe(
      true
    );
    expect(
      storeDetailAndSubmitInput.safeParse({
        amount: { currency: "EUR", value: 1 },
        dateOfBirth: "1990-01-01",
        entityType: "Alien",
        merchantAccount: "M",
        nationality: "NL",
        recurring: { contract: "PAYOUT" },
        reference: "r",
        shopperEmail: "a@b.c",
        shopperReference: "ref",
      }).success
    ).toBe(false);
    expect(
      submitThirdPartyInput.safeParse({
        amount: { currency: "EUR", value: 1 },
        merchantAccount: "M",
        recurring: { contract: "PAYOUT" },
        reference: "r",
        selectedRecurringDetailReference: "LATEST",
        shopperEmail: "a@b.c",
        shopperReference: "ref",
      }).success
    ).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(6);
    expect(findTool("submitThirdParty")?.path).toBe("/submitThirdParty");
    expect(findTool("missing")).toBeUndefined();
  });
});
