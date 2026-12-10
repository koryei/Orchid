import { describe, expect, test } from "bun:test";
import { AltoroClient, ApiError, SDK_ENDPOINTS, bearer, createClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /account",
      "GET /account/{accountNo}",
      "GET /account/{accountNo}/transactions",
      "POST /account/{accountNo}/transactions",
      "POST /admin/addUser",
      "POST /admin/changePassword",
      "POST /feedback/submit",
      "GET /feedback/{feedbackId}",
      "GET /login",
      "POST /login",
      "GET /logout",
      "POST /transfer",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("AltoroClient", () => {
  test("listAccounts sends the bearer token and decodes the account list", async () => {
    const payload = [{ accountNo: "800000", name: "Checking", balance: 1000 }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AltoroClient({ fetch, token: bearer("tok-1") });
    const accounts = await client.listAccounts();
    expect(accounts).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://demo.testfire.net/api/account");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAccountBalance interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountNo: "800002", balance: 42 }));
    const client = createClient({ fetch });
    const detail = await client.getAccountBalance("800002");
    expect(detail.balance).toBe(42);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/account/800002");
  });

  test("showLastTenTransactions rejects path traversal attempts", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new AltoroClient({ fetch });
    await expect(client.showLastTenTransactions("../admin")).rejects.toThrow("Unsafe path parameter accountNo");
    expect(calls).toHaveLength(0);
  });

  test("getTransactions posts the date range as a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json([{ date: "2012-03-12", amount: -20 }]));
    const client = new AltoroClient({ fetch, token: "Bearer tok-1" });
    const rows = await client.getTransactions("800000", { startDate: "2012-03-12", endDate: "2012-03-17" });
    expect(rows).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ startDate: "2012-03-12", endDate: "2012-03-17" });
  });

  test("addUser and changePassword post the admin payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const client = new AltoroClient({ fetch });
    await client.addUser({
      firstname: "Bilbo",
      lastname: "Baggins",
      username: "bilbob",
      password1: "p1",
      password2: "p1",
    });
    await client.changePassword({ username: "bilbob", password1: "n1", password2: "n1" });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual(["/api/admin/addUser", "/api/admin/changePassword"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ username: "bilbob", password1: "n1", password2: "n1" });
  });

  test("sendFeedback works without a token and getFeedback uses the auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "ok" }));
    const client = new AltoroClient({ fetch, token: "Bearer tok-2" });
    await client.sendFeedback({ name: "J Smith", email: "j@example.com", subject: "Hi", message: "Great" });
    await client.getFeedback("42");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok-2");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/feedback/42");
  });

  test("login posts credentials while checkLogin and logout use GET", async () => {
    const { fetch, calls } = mockFetch(() => json({ username: "jsmith" }));
    const client = new AltoroClient({ fetch });
    await client.login({ username: "jsmith", password: "demo1234" });
    await client.checkLogin();
    await client.logout();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /api/login",
      "GET /api/login",
      "GET /api/logout",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ username: "jsmith", password: "demo1234" });
  });

  test("transfer forwards the transfer payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const client = new AltoroClient({ fetch });
    await client.transfer({ fromAccount: "800003", toAccount: "800002", transferAmount: "200" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/transfer");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      fromAccount: "800003",
      toAccount: "800002",
      transferAmount: "200",
    });
  });

  test("honours a custom baseUrl without a trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new AltoroClient({ fetch, baseUrl: "https://bank.example.test/v2/" });
    await client.listAccounts();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://bank.example.test");
    expect(url.pathname).toBe("/v2/account");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ accountNo: "800000" }])
    );
    const client = new AltoroClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccounts()).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new AltoroClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const client = new AltoroClient({ fetch, maxRetries: 3 });
    await expect(client.listAccounts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AltoroClient({ fetch, maxRetries: 0 });
    await expect(client.listAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AltoroClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAccounts({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new AltoroClient({ baseUrl: "ftp://example.test" }).buildUrl("/account")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json([]));
    const client = new AltoroClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listAccounts()).rejects.toThrow("Invalid control character in header X-Evil");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_SERVER.listTools()).toHaveLength(MCP_TOOLS.length);
  });

  test("list_accounts handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ accountNo: "800000" }]));
    const tools = createMcpTools(new AltoroClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_accounts");
    if (!tool) {
      throw new Error("list_accounts tool missing");
    }
    const result = await tool.handler({ authorization: "Bearer tok-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"accountNo":"800000"}]');
  });

  test("get_transactions validates input and forwards the date range", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new AltoroClient({ fetch, token: "Bearer tok-3" }));
    const invalid = await server.callTool("get_transactions", { accountNo: "800000", startDate: "2012-03-12" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_transactions", {
      accountNo: "800000",
      startDate: "2012-03-12",
      endDate: "2012-03-17",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ startDate: "2012-03-12", endDate: "2012-03-17" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-3");
  });

  test("login handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new AltoroClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("login", { username: "jsmith", password: "bad" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new AltoroClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
