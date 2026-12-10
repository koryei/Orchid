import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, UpApiError, UpClient, buildUrl } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): UpClient {
  return new UpClient({
    baseUrl: "https://api.up.com.au/api/v1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const pagination = { prev: null, next: null };

describe("UpClient", () => {
  test("listAccounts issues a bearer-authenticated GET with serialised filters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [], links: pagination }));
    const client = makeClient(fetch);
    const result = await client.listAccounts({ "page[size]": 1, "filter[accountType]": "SAVER" });
    expect(result).toEqual({ data: [], links: pagination });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/accounts?page%5Bsize%5D=1&filter%5BaccountType%5D=SAVER");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getAccount interpolates the account identifier", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "acc-1", type: "accounts" } }));
    const client = makeClient(fetch);
    const account = await client.getAccount("acc-1");
    expect(account.data.id).toBe("acc-1");
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/accounts/acc-1");
  });

  test("listAccountTransactions combines path and query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [], links: pagination }));
    const client = makeClient(fetch);
    await client.listAccountTransactions("acc-1", { "filter[status]": "HELD", "filter[tag]": "Holiday" });
    expect(calls[0]?.url).toBe(
      "https://api.up.com.au/api/v1/accounts/acc-1/transactions?filter%5Bstatus%5D=HELD&filter%5Btag%5D=Holiday"
    );
  });

  test("listCategories passes the parent filter only when provided", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [] }));
    const client = makeClient(fetch);
    await client.listCategories();
    await client.listCategories("good-life");
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/categories");
    expect(calls[1]?.url).toBe("https://api.up.com.au/api/v1/categories?filter%5Bparent%5D=good-life");
  });

  test("getCategory and listTags hit their documented paths", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "home" }, links: pagination }));
    const client = makeClient(fetch);
    await client.getCategory("home");
    await client.listTags({ "page[size]": 2 });
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/categories/home");
    expect(calls[1]?.url).toBe("https://api.up.com.au/api/v1/tags?page%5Bsize%5D=2");
  });

  test("listTransactions and getTransaction return transaction payloads", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [{ id: "txn-1" }], links: pagination }));
    const client = makeClient(fetch);
    const list = await client.listTransactions({ "filter[since]": "2020-01-01T01:02:03+10:00" });
    expect(list.data).toHaveLength(1);
    await client.getTransaction("txn-1");
    expect(calls[0]?.url).toBe(
      "https://api.up.com.au/api/v1/transactions?filter%5Bsince%5D=2020-01-01T01%3A02%3A03%2B10%3A00"
    );
    expect(calls[1]?.url).toBe("https://api.up.com.au/api/v1/transactions/txn-1");
  });

  test("updateTransactionCategory sends a JSON PATCH and tolerates 204", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(
      client.updateTransactionCategory("txn-1", { data: { type: "categories", id: "restaurants-and-cafes" } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/transactions/txn-1/relationships/category");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ data: { type: "categories", id: "restaurants-and-cafes" } });
  });

  test("addTransactionTags and removeTransactionTags use POST and DELETE", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const tags = { data: [{ type: "tags", id: "Holiday" }] };
    await client.addTransactionTags("txn-1", tags);
    await client.removeTransactionTags("txn-1", tags);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/transactions/txn-1/relationships/tags");
    expect(calls[1]?.url).toBe("https://api.up.com.au/api/v1/transactions/txn-1/relationships/tags");
  });

  test("ping returns the meta payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { meta: { id: "abc", statusEmoji: "⚡️" } }));
    const client = makeClient(fetch);
    const result = await client.ping();
    expect(result.meta.statusEmoji).toBe("⚡️");
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/util/ping");
  });

  test("webhook lifecycle: list, create, get, logs, ping, delete", async () => {
    const { fetch, calls } = mockTransport((call) => {
      if (call.method === "POST" && call.url.endsWith("/ping")) {
        return jsonResponse(201, { data: { type: "webhook-events", id: "evt-1" } });
      }
      if (call.method === "POST") {
        return jsonResponse(201, { data: { id: "wh-1", type: "webhooks" } });
      }
      if (call.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (call.url.includes("/logs")) {
        return jsonResponse(200, { data: [], links: pagination });
      }
      return jsonResponse(200, { data: { id: "wh-1" }, links: pagination });
    });
    const client = makeClient(fetch);
    await client.listWebhooks({ "page[size]": 1 });
    const created = await client.createWebhook({ data: { attributes: { url: "http://example.com/webhook" } } });
    expect(created.data.id).toBe("wh-1");
    await client.getWebhook("wh-1");
    await client.listWebhookLogs("wh-1");
    const event = await client.pingWebhook("wh-1");
    expect(event.data.id).toBe("evt-1");
    await expect(client.deleteWebhook("wh-1")).resolves.toBeUndefined();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /api/v1/webhooks",
      "POST /api/v1/webhooks",
      "GET /api/v1/webhooks/wh-1",
      "GET /api/v1/webhooks/wh-1/logs",
      "POST /api/v1/webhooks/wh-1/ping",
      "DELETE /api/v1/webhooks/wh-1",
    ]);
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ data: { attributes: { url: "http://example.com/webhook" } } });
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { errors: [] }, { "Retry-After": "0" })
        : jsonResponse(200, { meta: { id: "abc", statusEmoji: "⚡️" } })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.ping();
    expect(result.meta.id).toBe("abc");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an UpApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(401, { errors: [{ status: "401", title: "Not Authorized", detail: "bad token" }] })
    );
    const client = makeClient(fetch);
    const err = await client.ping().catch((e: unknown) => e);
    expect(err instanceof UpApiError).toBe(true);
    const apiError = err as UpApiError;
    expect(apiError.status).toBe(401);
    expect((apiError.body as { errors: { title: string }[] }).errors[0]?.title).toBe("Not Authorized");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new UpClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.ping();
    await client.ping();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.up.com.au/api/v1", "/webhooks/{id}/logs", { id: "wh 1" }, { limit: 10, cursor: undefined });
    expect(url).toBe("https://api.up.com.au/api/v1/webhooks/wh%201/logs?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.up.com.au/api/v1", "/webhooks/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/util/ping")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.up.com.au/api/v1", "/webhooks/{id}")).toThrow("Missing required path parameter");
  });

  test("never lets CR/LF reach a request URL", () => {
    const url = buildUrl("https://api.up.com.au/api/v1", "/util/ping", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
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
    const sdkKeys = [...new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`))].sort();
    const mcpKeys = [...new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))].sort();
    expect(sdkKeys).toEqual(mcpKeys);
  });

  test("list_accounts handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [], links: pagination }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_accounts", { "page[size]": 1 }, client);
    expect(result).toEqual({ data: [], links: pagination });
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/accounts?page%5Bsize%5D=1");
  });

  test("create_webhook handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { data: { id: "wh-1" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_webhook",
      { url: "http://example.com/webhook", description: "Example webhook" },
      client
    );
    expect(result).toEqual({ data: { id: "wh-1" } });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      data: { attributes: { url: "http://example.com/webhook", description: "Example webhook" } },
    });
  });

  test("update_transaction_category handler accepts a null data payload", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool("update_transaction_category", { transactionId: "txn-1", data: null }, client);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ data: null });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_account");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "acc-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "acc-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("ping handler is parameterless and authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { meta: { id: "abc", statusEmoji: "⚡️" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("ping", {}, client);
    expect(result).toEqual({ meta: { id: "abc", statusEmoji: "⚡️" } });
    expect(calls[0]?.url).toBe("https://api.up.com.au/api/v1/util/ping");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is fully formed", () => {
    const uniqueKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    expect(uniqueKeys.size).toBe(SDK_ENDPOINTS.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-up.com.au-v1-openapi", "test"))).toBe(true);
  });
});
