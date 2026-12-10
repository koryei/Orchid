import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const audit = {
  UserId: "A1435477",
  UserName: "John Smith",
  Organization: "Any Bank",
  Phone: "5555551234",
};

const tur = "DWSPMC00000000010906a349d9ca4eb1a4d53e3c90a11d9c";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /accountholdermessaging",
      "POST /search",
      "GET /systemstatus",
      "POST /token/activate",
      "POST /token/activationmethods",
      "POST /token/comments",
      "POST /token/delete",
      "POST /token/resendactivationcode",
      "POST /token/resetmobilepin",
      "POST /token/statushistory",
      "POST /token/suspend",
      "POST /token/unsuspend",
      "POST /token/update",
      "POST /transactions",
      "POST /updatetokenassurance",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("systemStatus performs a GET without a body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ SystemStatusResponse: { CommentText: "MDES is fully operational" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.systemStatus();
    expect(result).toEqual({ SystemStatusResponse: { CommentText: "MDES is fully operational" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mastercard.com/mdes/csapi/v2/systemstatus");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("search posts the SearchRequest envelope as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ SearchResponse: { Accounts: { Account: [] } } }));
    const client = createClient({ fetch });
    const result = await client.search({ SearchRequest: { TokenUniqueReference: tur, AuditInfo: audit } });
    expect(result).toEqual({ SearchResponse: { Accounts: { Account: [] } } });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/mdes/csapi/v2/search");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      SearchRequest: { TokenUniqueReference: tur, AuditInfo: audit },
    });
  });

  test("tokenSuspend and tokenUnsuspend hit their dedicated lifecycle paths", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ TokenSuspendResponse: { Token: { TokenUniqueReference: tur } } })
    );
    const client = new OrchidClient({ fetch });
    await client.tokenSuspend({
      TokenSuspendRequest: { TokenUniqueReference: tur, ReasonCode: "T", AuditInfo: audit },
    });
    await client.tokenUnsuspend({
      TokenUnsuspendRequest: { TokenUniqueReference: tur, ReasonCode: "F", AuditInfo: audit },
    });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/mdes/csapi/v2/token/suspend",
      "/mdes/csapi/v2/token/unsuspend",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("tokenUpdate serialises PAN mapping fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ TokenUpdateResponse: { Tokens: { Token: [{ TokenUniqueReference: tur, CommentId: "2345" }] } } })
    );
    const client = new OrchidClient({ fetch });
    await client.tokenUpdate({
      TokenUpdateRequest: {
        TokenUniqueReference: tur,
        NewAccountPan: "5412345678908888",
        ExpirationDate: "0125",
        AuditInfo: audit,
      },
    });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      TokenUpdateRequest: {
        TokenUniqueReference: tur,
        NewAccountPan: "5412345678908888",
        ExpirationDate: "0125",
        AuditInfo: audit,
      },
    });
  });

  test("execute rejects non-object payloads and strips prototype keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await expect(client.execute("POST", "/search", "nope")).rejects.toThrow("must be a JSON object");
    const payload = JSON.parse('{"__proto__":{"polluted":true},"SearchRequest":{}}') as Record<string, unknown>;
    const result = await client.execute("POST", "/search", payload);
    expect(result).toEqual({ ok: true });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ SearchRequest: {} });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Errors: [] }, 429, { "Retry-After": "0" }) : json({ SystemStatusResponse: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.systemStatus()).resolves.toEqual({ SystemStatusResponse: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: { Error: [] } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.systemStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Errors: { Error: [] } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: {} }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.systemStatus()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.systemStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.systemStatus({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP protocols and embedded credentials", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/systemstatus")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:secret@example.test" }).buildUrl("/systemstatus")
    ).toThrow("URL must not embed credentials");
    const url = new OrchidClient().buildUrl("/systemstatus", { page: 1, empty: "", skip: undefined });
    expect(url.toString()).toBe("https://api.mastercard.com/mdes/csapi/v2/systemstatus?page=1");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.systemStatus()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("system_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ SystemStatusResponse: { CommentText: "ok" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "system_status");
    if (!tool) {
      throw new Error("system_status tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"SystemStatusResponse":{"CommentText":"ok"}}');
  });

  test("token_comments handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Errors: {} }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("token_comments", { TokenUniqueReference: "short" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("token_comments", { TokenUniqueReference: tur });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("search_tokens handler forwards the parsed request", async () => {
    const { fetch, calls } = mockFetch(() => json({ SearchResponse: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_tokens", {
      AccountPan: "5412345678901234",
      ExcludeDeletedIndicator: "false",
      AuditInfo: audit,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      SearchRequest: {
        AccountPan: "5412345678901234",
        ExcludeDeletedIndicator: "false",
        AuditInfo: audit,
      },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
    expect(server.name).toBe("apisguru-apis-mastercard.com-mdes-2.0.7-swagger");
    expect(server.version).toBe("2.0.7");
  });
});
