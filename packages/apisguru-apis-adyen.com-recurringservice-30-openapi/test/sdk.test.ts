import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RecurringClient,
  RecurringError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  disableInput,
  findTool,
  listRecurringDetailsInput,
  notifyShopperInput,
  scheduleAccountUpdaterInput,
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
  { method: "POST", path: "/disable", operationId: "post-disable" },
  { method: "POST", path: "/listRecurringDetails", operationId: "post-listRecurringDetails" },
  { method: "POST", path: "/notifyShopper", operationId: "post-notifyShopper" },
  { method: "POST", path: "/scheduleAccountUpdater", operationId: "post-scheduleAccountUpdater" },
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

describe("RecurringClient", () => {
  test("disable posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ response: "[detail-successfully-disabled]" }), captured),
    });
    const result = await client.disable({
      merchantAccount: "MerchantAccount",
      shopperReference: "shopper-1",
      recurringDetailReference: "8314442372419167",
    });
    expect(result.response).toBe("[detail-successfully-disabled]");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/disable`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "MerchantAccount",
      shopperReference: "shopper-1",
      recurringDetailReference: "8314442372419167",
    });
  });

  test("listRecurringDetails honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new RecurringClient({
      baseUrl: "https://example.test/pal/servlet/Recurring/v30/",
      basicAuth: "user:pass",
      fetch: mockFetch(
        () =>
          jsonResponse({
            shopperReference: "shopper-1",
            details: [{ RecurringDetail: { recurringDetailReference: "8415", variant: "visa" } }],
          }),
        captured
      ),
    });
    const result = await client.listRecurringDetails({
      merchantAccount: "MerchantAccount",
      shopperReference: "shopper-1",
      recurring: { contract: "RECURRING" },
    });
    expect(result.details?.length).toBe(1);
    expect(result.details?.[0]?.RecurringDetail?.variant).toBe("visa");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/pal/servlet/Recurring/v30/listRecurringDetails");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("notifyShopper sends the amount and returns the issuer result", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        () => jsonResponse({ resultCode: "Success", shopperNotificationReference: "9915003646742627" }),
        captured
      ),
    });
    const result = await client.notifyShopper({
      amount: { currency: "INR", value: 1000 },
      merchantAccount: "MerchantAccount",
      reference: "Example reference",
      shopperReference: "shopper-1",
      billingDate: "2021-03-16",
    });
    expect(result.resultCode).toBe("Success");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}").amount).toEqual({ currency: "INR", value: 1000 });
  });

  test("scheduleAccountUpdater returns the psp reference and result", async () => {
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ pspReference: "991559660454807J", result: "Success" })),
    });
    const result = await client.scheduleAccountUpdater({
      merchantAccount: "MerchantAccount",
      reference: "YOUR_REFERENCE",
      card: { expiryMonth: "03", expiryYear: "2030", holderName: "Adyen Test", number: "4111111111111111" },
    });
    expect(result.result).toBe("Success");
    expect(result.pspReference).toBe("991559660454807J");
  });

  test("throws RecurringError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "000", status: 422 }, 422)),
    });
    const error = await client
      .disable({ merchantAccount: "MerchantAccount", shopperReference: "shopper-1" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RecurringError);
    const err = error as RecurringError;
    expect(err.status).toBe(422);
    expect((err.body as { errorCode?: string }).errorCode).toBe("000");
  });

  test("retries 429 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }) : jsonResponse({ result: "Success", pspReference: "abc" }),
        captured
      ),
    });
    const result = await client.scheduleAccountUpdater({ merchantAccount: "MerchantAccount", reference: "ref" });
    expect(result.result).toBe("Success");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 503", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "unavailable" }, 503), captured),
    });
    const error = await client
      .notifyShopper({
        amount: { currency: "INR", value: 1 },
        merchantAccount: "MerchantAccount",
        reference: "ref",
        shopperReference: "shopper-1",
      })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RecurringError);
    expect((error as RecurringError).status).toBe(503);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client
      .listRecurringDetails({ merchantAccount: "MerchantAccount", shopperReference: "shopper-1" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client
      .disable({ merchantAccount: "MerchantAccount", shopperReference: "shopper-1" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RecurringError);
    expect((error as RecurringError).status).toBe(200);
  });

  test("blocks CRLF header injection and non-http base URLs", async () => {
    const injected = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const crlfError = await injected
      .disable({ merchantAccount: "MerchantAccount", shopperReference: "shopper-1" })
      .catch((e: unknown) => e);
    expect(crlfError).toBeInstanceOf(RecurringError);
    expect((crlfError as Error).message).toContain("CRLF");

    const unsafe = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const urlError = await unsafe
      .disable({ merchantAccount: "MerchantAccount", shopperReference: "shopper-1" })
      .catch((e: unknown) => e);
    expect(urlError).toBeInstanceOf(RecurringError);
    expect((urlError as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("disable handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ response: "[all-details-successfully-disabled]" }), captured),
    });
    const tool = tools.find((t) => t.name === "disable");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ merchantAccount: "MerchantAccount", shopperReference: "shopper-1" })) as {
      response?: string;
    };
    expect(result.response).toBe("[all-details-successfully-disabled]");
    expect(captured.length).toBe(1);
  });

  test("listRecurringDetails handler forwards the recurring contract", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ details: [] }), captured) });
    const tool = tools.find((t) => t.name === "listRecurringDetails");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      merchantAccount: "MerchantAccount",
      shopperReference: "shopper-1",
      recurring: { contract: "ONECLICK", tokenService: "TOKEN_SHARING" },
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "MerchantAccount",
      shopperReference: "shopper-1",
      recurring: { contract: "ONECLICK", tokenService: "TOKEN_SHARING" },
    });
  });

  test("notifyShopper handler parses the amount and optional fields", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    const tool = tools.find((t) => t.name === "notifyShopper");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      amount: { currency: "INR", value: 1000 },
      merchantAccount: "MerchantAccount",
      reference: "ref",
      shopperReference: "shopper-1",
      billingDate: "2021-03-16",
      storedPaymentMethodId: "8415995487234100",
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "INR", value: 1000 },
      merchantAccount: "MerchantAccount",
      reference: "ref",
      shopperReference: "shopper-1",
      billingDate: "2021-03-16",
      storedPaymentMethodId: "8415995487234100",
    });
  });

  test("scheduleAccountUpdater handler forwards card data", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ result: "Success", pspReference: "abc" }), captured),
    });
    const tool = tools.find((t) => t.name === "scheduleAccountUpdater");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      merchantAccount: "MerchantAccount",
      reference: "YOUR_REFERENCE",
      card: { expiryMonth: "03", expiryYear: "2030", holderName: "Adyen Test", number: "4111111111111111" },
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}").card).toEqual({
      expiryMonth: "03",
      expiryYear: "2030",
      holderName: "Adyen Test",
      number: "4111111111111111",
    });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(disableInput.safeParse({}).success).toBe(false);
    expect(disableInput.safeParse({ merchantAccount: "M", shopperReference: "s", unexpected: true }).success).toBe(
      false
    );
    expect(listRecurringDetailsInput.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(notifyShopperInput.safeParse({ merchantAccount: "M", reference: "r", shopperReference: "s" }).success).toBe(
      false
    );
    expect(
      notifyShopperInput.safeParse({
        amount: { currency: "INR", value: 1 },
        merchantAccount: "M",
        reference: "r",
        shopperReference: "s",
      }).success
    ).toBe(true);
    expect(scheduleAccountUpdaterInput.safeParse({ merchantAccount: "M", reference: "r", card: { number: "1" } }).success).toBe(
      false
    );
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(4);
    expect(findTool("notifyShopper")?.path).toBe("/notifyShopper");
    expect(findTool("missing")).toBeUndefined();
  });
});
