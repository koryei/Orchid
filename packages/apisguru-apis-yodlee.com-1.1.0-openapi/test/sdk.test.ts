import { describe, expect, test } from "bun:test";
import { YodleeApiError, YodleeClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport: records every call and replays scripted responses. */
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
): YodleeClient {
  return new YodleeClient({
    baseUrl: "https://api.yodlee.com/ysl",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("YodleeClient", () => {
  test("getAllAccounts issues an authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { account: [{ id: 1, accountName: "Checking" }] }));
    const client = makeClient(fetch);
    const result = await client.getAllAccounts({ status: "ACTIVE", container: "bank" });
    expect(result).toEqual({ account: [{ id: 1, accountName: "Checking" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.yodlee.com/ysl/accounts?status=ACTIVE&container=bank");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Api-Version")).toBe("1.1");
  });

  test("createManualAccount posts a JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { account: [{ id: 7 }] }));
    const client = makeClient(fetch);
    const body = { account: { accountName: "My Bank", accountType: "SAVINGS" } };
    const created = await client.createManualAccount(body);
    expect(created).toEqual({ account: [{ id: 7 }] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("getAccount interpolates the path parameter and keeps query params", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { account: [{ id: 42 }] }));
    const client = makeClient(fetch);
    const account = await client.getAccount(42, { include: "holder" });
    expect(account).toEqual({ account: [{ id: 42 }] });
    expect(calls[0]?.url).toBe("https://api.yodlee.com/ysl/accounts/42?include=holder");
  });

  test("deleteAccount accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteAccount(9)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.yodlee.com/ysl/accounts/9");
  });

  test("generateAccessToken sends an url encoded form body", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(201, { token: { accessToken: "abc", expiresIn: 1800 } })
    );
    const client = makeClient(fetch);
    const token = await client.generateAccessToken({ loginName: "user@example.com" });
    expect(token).toEqual({ token: { accessToken: "abc", expiresIn: 1800 } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(String(calls[0]?.body)).toBe("loginName=user%40example.com");
  });

  test("getTransactions forwards every pagination and filter parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { transaction: [] }));
    const client = makeClient(fetch);
    await client.getTransactions({ accountId: "1,2", fromDate: "2024-01-01", skip: 0, top: 500 });
    expect(calls[0]?.url).toBe(
      "https://api.yodlee.com/ysl/transactions?accountId=1%2C2&fromDate=2024-01-01&skip=0&top=500"
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { errorMessage: "unavailable" }) : jsonResponse(200, { user: { id: 1 } })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const user = await client.getUser();
    expect(user).toEqual({ user: { id: 1 } });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { errorMessage: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { provider: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const providers = await client.getAllProviders();
    expect(providers).toEqual({ provider: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a YodleeApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(401, { errorCode: "Y007", errorMessage: "Authorization header missing" })
    );
    const client = makeClient(fetch);
    const caught = await client.getUser().catch((err: unknown) => err);
    expect(caught instanceof YodleeApiError).toBe(true);
    const apiError = caught as YodleeApiError;
    expect(apiError.status).toBe(401);
    expect((apiError.body as { errorCode: string }).errorCode).toBe("Y007");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new YodleeClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getUser();
    await client.getUser();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("supports a raw cobSession/userSession authorization header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new YodleeClient({ fetch, maxRetries: 0, authorization: "cobSession=abc,userSession=def" });
    await client.getUser();
    expect(calls[0]?.headers.get("Authorization")).toBe("cobSession=abc,userSession=def");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://api.yodlee.com/ysl",
      "/providerAccounts/{providerAccountId}",
      { providerAccountId: 12 },
      { include: "credentials", requestId: undefined }
    );
    expect(url).toBe("https://api.yodlee.com/ysl/providerAccounts/12?include=credentials");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.yodlee.com/ysl", "/accounts/{accountId}", { accountId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/user")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.yodlee.com/ysl", "/accounts/{accountId}")).toThrow(
      "Missing required path parameter: accountId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.yodlee.com/ysl", "/user", undefined, { q: "a\r\nX-Injected: 1" });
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
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_all_accounts handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { account: [{ id: 1 }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_all_accounts", { container: "bank", status: "ACTIVE" }, client);
    expect(result).toEqual({ account: [{ id: 1 }] });
    expect(calls[0]?.url).toBe("https://api.yodlee.com/ysl/accounts?container=bank&status=ACTIVE");
  });

  test("create_manual_account handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { account: [{ id: 3 }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_manual_account",
      { account: { accountName: "Brokerage", accountType: "BROKERAGE_CASH" } },
      client
    );
    expect(result).toEqual({ account: [{ id: 3 }] });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      account: { accountName: "Brokerage", accountType: "BROKERAGE_CASH" },
    });
  });

  test("update_preferences handler wraps the preferences object", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "update_preferences",
      { providerAccountId: 55, preferences: { isAutoRefreshEnabled: false } },
      client
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.yodlee.com/ysl/providerAccounts/55/preferences");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ preferences: { isAutoRefreshEnabled: false } });
  });

  test("run_transaction_categorization_rule defaults action to run", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool("run_transaction_categorization_rule", { ruleId: 8 }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.yodlee.com/ysl/transactions/categories/rules/8?action=run");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_networth");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ unknownParam: "x" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ top: "not-a-number" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ top: 5 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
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
});
