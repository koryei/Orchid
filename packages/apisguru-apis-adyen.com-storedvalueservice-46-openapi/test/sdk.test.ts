import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  StoredValueServiceClient,
  StoredValueServiceError,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  changeStatusInput,
  createMcpTools,
  findTool,
  loadInput,
  voidTransactionInput,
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
    captured.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    call += 1;
    return responder(captured[captured.length - 1] as Captured, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS = [
  { method: "POST", path: "/changeStatus", operationId: "post-changeStatus" },
  { method: "POST", path: "/checkBalance", operationId: "post-checkBalance" },
  { method: "POST", path: "/issue", operationId: "post-issue" },
  { method: "POST", path: "/load", operationId: "post-load" },
  { method: "POST", path: "/mergeBalance", operationId: "post-mergeBalance" },
  { method: "POST", path: "/voidTransaction", operationId: "post-voidTransaction" },
];

const paymentMethod = { type: "givex", number: "4123456789012345", "encrypted.expiryMonth": "03" };

function lastCall(captured: Captured[]): Captured {
  const call = captured[captured.length - 1];
  if (!call) throw new Error("expected a captured request");
  return call;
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

describe("StoredValueServiceClient", () => {
  test("changeStatus posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ pspReference: "p1", resultCode: "Success" }), captured),
    });
    const result = await client.changeStatus({
      amount: { currency: "EUR", value: 1000 },
      merchantAccount: "MerchantAccount",
      paymentMethod,
      reference: "ref-1",
      status: "active",
    });
    expect(result.pspReference).toBe("p1");
    expect(result.resultCode).toBe("Success");
    const call = lastCall(captured);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/changeStatus`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 1000 },
      merchantAccount: "MerchantAccount",
      paymentMethod,
      reference: "ref-1",
      status: "active",
    });
  });

  test("checkBalance honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new StoredValueServiceClient({
      baseUrl: "https://example.test/pal/servlet/StoredValue/v46/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ currentBalance: { currency: "USD", value: 500 } }), captured),
    });
    const result = await client.checkBalance({
      merchantAccount: "MerchantAccount",
      paymentMethod,
      reference: "ref-2",
    });
    expect(result.currentBalance).toEqual({ currency: "USD", value: 500 });
    const call = lastCall(captured);
    expect(call.url).toBe("https://example.test/pal/servlet/StoredValue/v46/checkBalance");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("issue, load, mergeBalance and voidTransaction hit their own paths", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    const base = { merchantAccount: "MerchantAccount", paymentMethod, reference: "ref" };
    await client.issue(base);
    await client.load({ ...base, amount: { currency: "EUR", value: 250 }, loadType: "load" });
    await client.mergeBalance({ ...base, sourcePaymentMethod: { type: "givex", number: "999" } });
    await client.voidTransaction({ merchantAccount: "MerchantAccount", originalReference: "PSP1" });
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "issue",
      "load",
      "mergeBalance",
      "voidTransaction",
    ]);
    expect(JSON.parse(captured[2]?.body ?? "{}").sourcePaymentMethod).toEqual({ type: "givex", number: "999" });
  });

  test("throws StoredValueServiceError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400 }, 400)),
    });
    const error = await client
      .checkBalance({ merchantAccount: "M", paymentMethod, reference: "r" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StoredValueServiceError);
    expect((error as StoredValueServiceError).status).toBe(400);
    expect(((error as StoredValueServiceError).body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 429 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ message: "rate limited" }, 429) : jsonResponse({ resultCode: "Success" }),
        captured
      ),
    });
    const result = await client.load({
      amount: { currency: "EUR", value: 1 },
      merchantAccount: "M",
      paymentMethod,
      reference: "r",
    });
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
    const error = await client
      .voidTransaction({ merchantAccount: "M", originalReference: "PSP1" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StoredValueServiceError);
    expect((error as StoredValueServiceError).status).toBe(503);
    expect(captured.length).toBe(2);
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client
      .issue({ merchantAccount: "M", paymentMethod, reference: "r" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StoredValueServiceError);
    expect((error as StoredValueServiceError).status).toBe(200);
  });

  test("blocks CRLF header injection and non-http base URLs", async () => {
    const injected = createClient({ apiKey: "key\r\nX-Injected: 1", fetch: mockFetch(() => jsonResponse({})) });
    const crlfError = await injected
      .issue({ merchantAccount: "M", paymentMethod, reference: "r" })
      .catch((e: unknown) => e);
    expect(crlfError).toBeInstanceOf(StoredValueServiceError);
    expect((crlfError as Error).message).toContain("CRLF");

    const fileClient = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const urlError = await fileClient
      .issue({ merchantAccount: "M", paymentMethod, reference: "r" })
      .catch((e: unknown) => e);
    expect(urlError).toBeInstanceOf(StoredValueServiceError);
    expect((urlError as Error).message).toContain("Unsupported protocol");
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client
      .checkBalance({ merchantAccount: "M", paymentMethod, reference: "r" })
      .catch((e: unknown) => e);
    expect((error as Error).message).toBe("aborted");
  });
});

describe("MCP tools", () => {
  test("every tool handler calls its endpoint through the SDK", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    const inputs: Record<string, unknown> = {
      changeStatus: {
        merchantAccount: "M",
        paymentMethod,
        reference: "r",
        status: "inactive",
      },
      checkBalance: { merchantAccount: "M", paymentMethod, reference: "r" },
      issue: { merchantAccount: "M", paymentMethod, reference: "r" },
      load: { amount: { currency: "EUR", value: 100 }, merchantAccount: "M", paymentMethod, reference: "r" },
      mergeBalance: {
        merchantAccount: "M",
        paymentMethod,
        reference: "r",
        sourcePaymentMethod: { type: "givex", number: "1" },
      },
      voidTransaction: { merchantAccount: "M", originalReference: "PSP1" },
    };
    for (const tool of tools) {
      const result = (await tool.handler(inputs[tool.name])) as { resultCode?: string };
      expect(result.resultCode).toBe("Success");
      expect(new URL(lastCall(captured).url).pathname.endsWith(tool.path)).toBe(true);
    }
    expect(captured.length).toBe(SPEC_ENDPOINTS.length);
  });

  test("tool handlers forward optional fields and drop absent ones", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({}), captured) });
    const load = tools.find((t) => t.name === "load");
    const change = tools.find((t) => t.name === "changeStatus");
    if (!load || !change) throw new Error("tools missing");
    await load.handler({
      amount: { currency: "USD", value: 42 },
      merchantAccount: "M",
      paymentMethod,
      reference: "r",
      loadType: "merchandiseReturn",
      shopperInteraction: "POS",
      shopperReference: "shopper-1",
      store: "Store A",
    });
    await change.handler({ merchantAccount: "M", paymentMethod, reference: "r", status: "active" });
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      amount: { currency: "USD", value: 42 },
      loadType: "merchandiseReturn",
      merchantAccount: "M",
      paymentMethod,
      reference: "r",
      shopperInteraction: "POS",
      shopperReference: "shopper-1",
      store: "Store A",
    });
    expect(JSON.parse(captured[1]?.body ?? "{}")).toEqual({
      merchantAccount: "M",
      paymentMethod,
      reference: "r",
      status: "active",
    });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(changeStatusInput.safeParse({}).success).toBe(false);
    expect(
      changeStatusInput.safeParse({ merchantAccount: "M", paymentMethod, reference: "r", status: "active", x: 1 })
        .success
    ).toBe(false);
    expect(changeStatusInput.safeParse({ merchantAccount: "M", paymentMethod, reference: "r", status: "open" }).success).toBe(
      false
    );
    expect(
      changeStatusInput.safeParse({ merchantAccount: "M", paymentMethod, reference: "r", status: "active" }).success
    ).toBe(true);
    expect(loadInput.safeParse({ merchantAccount: "M", paymentMethod, reference: "r" }).success).toBe(false);
    expect(
      loadInput.safeParse({
        amount: { currency: "EURO", value: 1 },
        merchantAccount: "M",
        paymentMethod,
        reference: "r",
      }).success
    ).toBe(false);
    expect(voidTransactionInput.safeParse({ merchantAccount: "M" }).success).toBe(false);
    expect(voidTransactionInput.safeParse({ merchantAccount: "M", originalReference: "PSP1" }).success).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    expect(findTool("voidTransaction")?.path).toBe("/voidTransaction");
    expect(findTool("missing")).toBeUndefined();
  });
});
