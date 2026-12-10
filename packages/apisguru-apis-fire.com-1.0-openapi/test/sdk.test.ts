import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { FireClient, FireApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string } = {}
): FireClient {
  return new FireClient({
    baseUrl: "https://api.fire.com/business",
    token: extra.token ?? "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("FireClient", () => {
  test("getAccounts issues a bearer-authenticated GET on the accounts path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { accounts: [{ ican: 42, name: "Main Account" }] })
    );
    const client = makeClient(fetch);
    const result = await client.getAccounts();
    expect(result.accounts?.[0]?.ican).toBe(42);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.fire.com/business/v1/accounts");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("addAccount sends a JSON body to the accounts collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { ican: 99, name: "Operating Account" }));
    const client = makeClient(fetch);
    const account = await client.addAccount({ accountName: "Operating Account", currency: "GBP", acceptFeesAndCharges: true });
    expect(account.ican).toBe(99);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      accountName: "Operating Account",
      currency: "GBP",
      acceptFeesAndCharges: true,
    });
  });

  test("getTransactionsByAccountIdFiltered repeats transactionTypes query values", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { total: 0, transactions: [] }));
    const client = makeClient(fetch);
    await client.getTransactionsByAccountIdFiltered(42, {
      dateRangeFrom: 1,
      dateRangeTo: 2,
      searchKeyword: "payroll",
      transactionTypes: ["LODGEMENT", "WITHDRAWAL"],
      offset: 0,
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/business/v1/accounts/42/transactions/filter");
    expect(url.searchParams.getAll("transactionTypes")).toEqual(["LODGEMENT", "WITHDRAWAL"]);
    expect(url.searchParams.get("searchKeyword")).toBe("payroll");
    expect(url.searchParams.get("offset")).toBe("0");
  });

  test("authenticate omits the bearer header on the token endpoint", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { accessToken: "abc", permissions: [] }));
    const client = makeClient(fetch);
    const token = await client.authenticate({
      clientId: "client",
      clientSecret: "secret",
      grantType: "AccessToken",
      nonce: 1,
      refreshToken: "refresh",
    });
    expect(token.accessToken).toBe("abc");
    expect(calls[0]?.url).toBe("https://api.fire.com/business/v1/apps/accesstokens");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("submitBatch accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.submitBatch("batch-uuid")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.fire.com/business/v1/batches/batch-uuid");
  });

  test("deleteBankTransferBatchPayment interpolates both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.deleteBankTransferBatchPayment("batch-1", "item-2");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.fire.com/business/v1/batches/batch-1/banktransfers/item-2");
  });

  test("addInternalTransferBatchPayment posts the transfer body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { batchItemUuid: "item-1" }));
    const client = makeClient(fetch);
    const item = await client.addInternalTransferBatchPayment("batch-1", {
      amount: 10000,
      icanFrom: 2001,
      icanTo: 3221,
      ref: "Moving funds",
    });
    expect(item.batchItemUuid).toBe("item-1");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      amount: 10000,
      icanFrom: 2001,
      icanTo: 3221,
      ref: "Moving funds",
    });
  });

  test("getUser encodes the numeric path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: 14059, role: "ADMIN" }));
    const client = makeClient(fetch);
    const user = await client.getUser(14059);
    expect(user.role).toBe("ADMIN");
    expect(calls[0]?.url).toBe("https://api.fire.com/business/v1/user/14059");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { accounts: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const accounts = await client.getAccounts();
    expect(accounts.accounts).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0" }) : jsonResponse(200, { cards: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const cards = await client.getListofCards();
    expect(cards.cards).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a FireApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { message: "Access Token is Invalid or missing" }));
    const client = makeClient(fetch);
    const err = await client.getAccounts().catch((e: unknown) => e);
    expect(err instanceof FireApiError).toBe(true);
    const apiError = err as FireApiError;
    expect(apiError.status).toBe(401);
    expect((apiError.body as { message: string }).message).toBe("Access Token is Invalid or missing");
  });

  test("coalesces concurrent token refreshes into a single call", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    const client = new FireClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 1));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getAccounts(), client.getUsers()]);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.fire.com/business", "/v1/user/{userId}", { userId: 14059 }, { limit: 10, cursor: undefined });
    expect(url).toBe("https://api.fire.com/business/v1/user/14059?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.fire.com/business", "/v1/batches/{batchUuid}", { batchUuid: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/accounts")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.fire.com/business", "/v1/accounts/{ican}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_accounts handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { accounts: [{ ican: 7 }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_accounts", {}, client);
    expect(result).toEqual({ accounts: [{ ican: 7 }] });
    expect(calls[0]?.url).toBe("https://api.fire.com/business/v1/accounts");
  });

  test("add_internal_transfer_batch_payment validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { batchItemUuid: "item-9" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "add_internal_transfer_batch_payment",
      { batchUuid: "batch-1", body: { amount: 500, icanFrom: 1, icanTo: 2, ref: "top up" } },
      client
    );
    expect(result).toEqual({ batchItemUuid: "item-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ amount: 500, icanFrom: 1, icanTo: 2, ref: "top up" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_account_by_id");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ican: 1, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ican: "1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ican: 1 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("get_payment_details handler is authenticated and parameterised", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { paymentUuid: "pay-1", status: "PAID" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_payment_details", { paymentUuid: "pay-1" }, client);
    expect(result).toEqual({ paymentUuid: "pay-1", status: "PAID" });
    expect(calls[0]?.url).toBe("https://api.fire.com/business/v1/payments/pay-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-fire.com-1.0-openapi", "test"))).toBe(true);
  });
});
