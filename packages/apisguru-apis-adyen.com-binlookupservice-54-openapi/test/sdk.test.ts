import { describe, expect, test } from "bun:test";
import {
  BinLookupClient,
  BinLookupError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, costEstimateInput, createMcpTools, findTool, threeDSAvailabilityInput } from "../src/mcp";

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
  { method: "POST", path: "/get3dsAvailability", operationId: "post-get3dsAvailability" },
  { method: "POST", path: "/getCostEstimate", operationId: "post-getCostEstimate" },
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

describe("BinLookupClient", () => {
  test("get3dsAvailability posts JSON to the default base URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ threeDS1Supported: true, threeDS2supported: false }), captured),
    });
    const result = await client.get3dsAvailability({ merchantAccount: "MerchantAccount", cardNumber: "4111111111111111" });
    expect(result.threeDS1Supported).toBe(true);
    expect(result.threeDS2supported).toBe(false);
    const call = captured[0];
    expect(call).toBeDefined();
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/get3dsAvailability`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "MerchantAccount",
      cardNumber: "4111111111111111",
    });
  });

  test("getCostEstimate honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new BinLookupClient({
      baseUrl: "https://example.test/pal/servlet/BinLookup/v54/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success", surchargeType: "PASSTHROUGH" }), captured),
    });
    const result = await client.getCostEstimate({
      amount: { currency: "EUR", value: 1234 },
      merchantAccount: "MerchantAccount",
    });
    expect(result.resultCode).toBe("Success");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/pal/servlet/BinLookup/v54/getCostEstimate");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("throws BinLookupError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400 }, 400)),
    });
    const error = await client.get3dsAvailability({ merchantAccount: "MerchantAccount" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BinLookupError);
    const err = error as BinLookupError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ threeDS2supported: true })),
        captured
      ),
    });
    const result = await client.get3dsAvailability({ merchantAccount: "MerchantAccount" });
    expect(result.threeDS2supported).toBe(true);
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.getCostEstimate({ amount: { value: 1, currency: "EUR" }, merchantAccount: "M" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BinLookupError);
    expect((error as BinLookupError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.get3dsAvailability({ merchantAccount: "MerchantAccount" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client.getCostEstimate({ amount: { value: 1, currency: "EUR" }, merchantAccount: "M" }).catch(
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(BinLookupError);
    expect((error as BinLookupError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.get3dsAvailability({ merchantAccount: "MerchantAccount" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BinLookupError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.get3dsAvailability({ merchantAccount: "MerchantAccount" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BinLookupError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("get3dsAvailability handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ threeDS1Supported: true, dsPublicKeys: [] }), captured),
    });
    const tool = tools.find((t) => t.name === "get3dsAvailability");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ merchantAccount: "MerchantAccount", brands: ["visa"] })) as {
      threeDS1Supported?: boolean;
    };
    expect(result.threeDS1Supported).toBe(true);
    expect(captured.length).toBe(1);
  });

  test("getCostEstimate handler forwards every optional field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured),
    });
    const tool = tools.find((t) => t.name === "getCostEstimate");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      amount: { currency: "EUR", value: 1234 },
      assumptions: { assume3DSecureAuthenticated: true },
      merchantAccount: "MerchantAccount",
      merchantDetails: { countryCode: "NL", mcc: "7411" },
      shopperInteraction: "Ecommerce",
      shopperReference: "shopper-1",
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 1234 },
      merchantAccount: "MerchantAccount",
      assumptions: { assume3DSecureAuthenticated: true },
      merchantDetails: { countryCode: "NL", mcc: "7411" },
      shopperInteraction: "Ecommerce",
      shopperReference: "shopper-1",
    });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(threeDSAvailabilityInput.safeParse({}).success).toBe(false);
    expect(threeDSAvailabilityInput.safeParse({ merchantAccount: "M", unexpected: true }).success).toBe(false);
    expect(costEstimateInput.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(
      costEstimateInput.safeParse({ merchantAccount: "M", amount: { currency: "EURO", value: 1 } }).success
    ).toBe(false);
    expect(
      costEstimateInput.safeParse({ merchantAccount: "M", amount: { currency: "EUR", value: 1 } }).success
    ).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(2);
    expect(findTool("getCostEstimate")?.path).toBe("/getCostEstimate");
    expect(findTool("missing")).toBeUndefined();
  });
});
