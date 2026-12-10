import { describe, expect, test } from "bun:test";
import {
  BalanceControlClient,
  BalanceControlError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_TOOLS, balanceTransferInput, createMcpTools, findTool } from "../src/mcp";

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

const SPEC_ENDPOINTS = [{ method: "POST", path: "/balanceTransfer", operationId: "post-balanceTransfer" }];

const TRANSFER_REQUEST = {
  amount: { currency: "EUR", value: 50000 },
  description: "Your description for the transfer",
  fromMerchant: "MerchantAccount_NL",
  reference: "Unique reference for the transfer",
  toMerchant: "MerchantAccount_DE",
  type: "debit" as const,
};

const TRANSFER_RESPONSE = {
  amount: { currency: "EUR", value: 50000 },
  createdAt: "2022-01-24T14:59:11+01:00",
  description: "Your description for the transfer",
  fromMerchant: "MerchantAccount_NL",
  pspReference: "8816080397613514",
  reference: "Unique reference for the transfer",
  status: "transferred",
  toMerchant: "MerchantAccount_DE",
  type: "debit",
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

describe("BalanceControlClient", () => {
  test("balanceTransfer posts JSON to the default base URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse(TRANSFER_RESPONSE), captured),
    });
    const result = await client.balanceTransfer(TRANSFER_REQUEST);
    expect(result.pspReference).toBe("8816080397613514");
    expect(result.status).toBe("transferred");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/balanceTransfer`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(TRANSFER_REQUEST);
  });

  test("honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new BalanceControlClient({
      baseUrl: "https://example.test/pal/servlet/BalanceControl/v1/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse(TRANSFER_RESPONSE), captured),
    });
    await client.balanceTransfer(TRANSFER_REQUEST);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/pal/servlet/BalanceControl/v1/balanceTransfer");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("throws BalanceControlError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "101", status: 401 }, 401)),
    });
    const error = await client.balanceTransfer(TRANSFER_REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BalanceControlError);
    const err = error as BalanceControlError;
    expect(err.status).toBe(401);
    expect((err.body as { errorCode?: string }).errorCode).toBe("101");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse(TRANSFER_RESPONSE)),
        captured
      ),
    });
    const result = await client.balanceTransfer(TRANSFER_REQUEST);
    expect(result.pspReference).toBe("8816080397613514");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.balanceTransfer(TRANSFER_REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BalanceControlError);
    expect((error as BalanceControlError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.balanceTransfer(TRANSFER_REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client.balanceTransfer(TRANSFER_REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BalanceControlError);
    expect((error as BalanceControlError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse(TRANSFER_RESPONSE)),
    });
    const error = await client.balanceTransfer(TRANSFER_REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BalanceControlError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({
      baseUrl: "file:///etc/passwd",
      fetch: mockFetch(() => jsonResponse(TRANSFER_RESPONSE)),
    });
    const error = await client.balanceTransfer(TRANSFER_REQUEST).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BalanceControlError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("balanceTransfer handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse(TRANSFER_RESPONSE), captured),
    });
    const tool = tools.find((t) => t.name === "balanceTransfer");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      amount: { currency: "EUR", value: 50000 },
      fromMerchant: "MerchantAccount_NL",
      toMerchant: "MerchantAccount_DE",
      type: "debit",
    })) as { status?: string };
    expect(result.status).toBe("transferred");
    expect(captured.length).toBe(1);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 50000 },
      fromMerchant: "MerchantAccount_NL",
      toMerchant: "MerchantAccount_DE",
      type: "debit",
    });
  });

  test("balanceTransfer handler forwards optional description and reference", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse(TRANSFER_RESPONSE), captured),
    });
    const tool = tools.find((t) => t.name === "balanceTransfer");
    if (!tool) throw new Error("tool missing");
    await tool.handler({ ...TRANSFER_REQUEST });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual(TRANSFER_REQUEST);
  });

  test("strict schema rejects unknown keys, bad currency and missing required fields", () => {
    expect(balanceTransferInput.safeParse({}).success).toBe(false);
    expect(balanceTransferInput.safeParse({ ...TRANSFER_REQUEST, unexpected: true }).success).toBe(false);
    expect(
      balanceTransferInput.safeParse({ ...TRANSFER_REQUEST, amount: { currency: "EURO", value: 1 } }).success
    ).toBe(false);
    expect(
      balanceTransferInput.safeParse({ ...TRANSFER_REQUEST, amount: { currency: "EUR", value: 1.5 } }).success
    ).toBe(false);
    expect(balanceTransferInput.safeParse({ ...TRANSFER_REQUEST, type: "unknown" }).success).toBe(false);
    expect(balanceTransferInput.safeParse(TRANSFER_REQUEST).success).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is non-empty", () => {
    expect(MCP_TOOLS.length).toBe(1);
    expect(findTool("balanceTransfer")?.path).toBe("/balanceTransfer");
    expect(findTool("missing")).toBeUndefined();
  });
});
