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
  createPermitInput,
  disableInput,
  findTool,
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
  { method: "POST", path: "/createPermit", operationId: "post-createPermit" },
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
  test("listRecurringDetails posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () =>
          jsonResponse({
            shopperReference: "shopper-1",
            details: [{ RecurringDetail: { recurringDetailReference: "8314442372419167", variant: "visa" } }],
          }),
        captured
      ),
    });
    const result = await client.listRecurringDetails({
      merchantAccount: "MerchantAccount",
      recurring: { contract: "RECURRING" },
      shopperReference: "shopper-1",
    });
    expect(result.details?.[0]?.RecurringDetail?.variant).toBe("visa");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/listRecurringDetails`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "MerchantAccount",
      recurring: { contract: "RECURRING" },
      shopperReference: "shopper-1",
    });
  });

  test("disable and createPermit hit their own paths with basic auth", async () => {
    const captured: Captured[] = [];
    const client = new RecurringClient({
      baseUrl: "https://example.test/pal/servlet/Recurring/v49/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ response: "[detail-successfully-disabled]", pspReference: "1" }), captured),
    });
    await client.disable({ merchantAccount: "M", shopperReference: "shopper-1" });
    await client.createPermit({
      merchantAccount: "M",
      permits: [{ resultKey: "permit-1", restriction: { singleUse: true } }],
      recurringDetailReference: "8314442372419167",
      shopperReference: "shopper-1",
    });
    expect(captured.map((c) => c.url)).toEqual([
      "https://example.test/pal/servlet/Recurring/v49/disable",
      "https://example.test/pal/servlet/Recurring/v49/createPermit",
    ]);
    expect(captured[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("notifyShopper and scheduleAccountUpdater are reachable", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ resultCode: "Success", shopperNotificationReference: "9915003646742627" })
            : jsonResponse({ pspReference: "991", result: "Success" }),
        captured
      ),
    });
    const notified = await client.notifyShopper({
      amount: { currency: "INR", value: 1000 },
      billingDate: "2021-03-16",
      merchantAccount: "M",
      reference: "Example reference",
      shopperReference: "shopper-1",
    });
    expect(notified.resultCode).toBe("Success");
    const scheduled = await client.scheduleAccountUpdater({
      merchantAccount: "M",
      reference: "YOUR_REFERENCE",
      selectedRecurringDetailReference: "8814232895168272",
      shopperReference: "shopper-1",
    });
    expect(scheduled.result).toBe("Success");
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "notifyShopper",
      "scheduleAccountUpdater",
    ]);
  });

  test("throws RecurringError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400 }, 400)),
    });
    const error = await client.disable({ merchantAccount: "M", shopperReference: "s" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RecurringError);
    const err = error as RecurringError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ response: "[ok]" }),
        captured
      ),
    });
    const result = await client.disable({ merchantAccount: "M", shopperReference: "s" });
    expect(result.response).toBe("[ok]");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.listRecurringDetails({ merchantAccount: "M", shopperReference: "s" }).catch(
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(RecurringError);
    expect((error as RecurringError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonResponse({ result: "ok" }),
        captured
      ),
    });
    const result = await client.scheduleAccountUpdater({ merchantAccount: "M", reference: "r" });
    expect(result.result).toBe("ok");
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.disable({ merchantAccount: "M", shopperReference: "s" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client.disable({ merchantAccount: "M", shopperReference: "s" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RecurringError);
    expect((error as RecurringError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.disable({ merchantAccount: "M", shopperReference: "s" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RecurringError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.disable({ merchantAccount: "M", shopperReference: "s" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RecurringError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("every tool handler issues exactly one request to its own path", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ pspReference: "1", response: "ok", result: "Success" }), captured),
    });
    const inputs: Record<string, unknown> = {
      createPermit: {
        merchantAccount: "M",
        permits: [{ resultKey: "permit-1" }],
        recurringDetailReference: "8314442372419167",
        shopperReference: "shopper-1",
      },
      disable: { merchantAccount: "M", shopperReference: "shopper-1" },
      listRecurringDetails: { merchantAccount: "M", recurring: { contract: "RECURRING" }, shopperReference: "shopper-1" },
      notifyShopper: {
        amount: { currency: "INR", value: 1000 },
        billingDate: "2021-03-16",
        merchantAccount: "M",
        reference: "r",
        shopperReference: "shopper-1",
      },
      scheduleAccountUpdater: { merchantAccount: "M", reference: "r", shopperReference: "shopper-1" },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result).toBeDefined();
    }
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual(
      SPEC_ENDPOINTS.map((e) => e.path.slice(1))
    );
  });

  test("notifyShopper handler forwards every optional field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    const tool = tools.find((t) => t.name === "notifyShopper");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      amount: { currency: "INR", value: 1000 },
      billingDate: "2021-03-16",
      billingSequenceNumber: "2",
      displayedReference: "exampleDisplayedReference",
      merchantAccount: "M",
      recurringDetailReference: "8314442372419167",
      reference: "Example reference",
      shopperReference: "shopper-1",
      storedPaymentMethodId: "8415995487234100",
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "INR", value: 1000 },
      merchantAccount: "M",
      reference: "Example reference",
      shopperReference: "shopper-1",
      billingDate: "2021-03-16",
      billingSequenceNumber: "2",
      displayedReference: "exampleDisplayedReference",
      recurringDetailReference: "8314442372419167",
      storedPaymentMethodId: "8415995487234100",
    });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(createPermitInput.safeParse({}).success).toBe(false);
    expect(
      createPermitInput.safeParse({
        merchantAccount: "M",
        permits: [{ resultKey: "k" }],
        recurringDetailReference: "ref",
        shopperReference: "s",
        extra: true,
      }).success
    ).toBe(false);
    expect(disableInput.safeParse({ merchantAccount: "M", shopperReference: "s" }).success).toBe(true);
    expect(disableInput.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(
      notifyShopperInput.safeParse({ amount: { currency: "INR", value: 1 }, merchantAccount: "M", shopperReference: "s" })
        .success
    ).toBe(false);
    expect(
      scheduleAccountUpdaterInput.safeParse({
        card: { expiryMonth: "03", expiryYear: "2030", holderName: "Adyen Test", number: "4111111111111111" },
        merchantAccount: "M",
        reference: "r",
      }).success
    ).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(5);
    expect(findTool("scheduleAccountUpdater")?.path).toBe("/scheduleAccountUpdater");
    expect(findTool("missing")).toBeUndefined();
  });
});
