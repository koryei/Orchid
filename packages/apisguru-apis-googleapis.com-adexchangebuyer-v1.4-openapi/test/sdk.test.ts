import { describe, expect, test } from "bun:test";
import {
  AdExchangeBuyerClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(38);
    expect(keys).toContain("GET /accounts");
    expect(keys).toContain("PATCH /accounts/{id}");
    expect(keys).toContain("POST /proposals/{proposalId}/deals/update");
    expect(keys).toContain("GET /publisher/{accountId}/profiles");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("adexchangebuyer."))).toBe(
      true
    );
  });
});

describe("AdExchangeBuyerClient", () => {
  test("accountsList hits /accounts with default base url", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ id: 1 }], kind: "adexchangebuyer#accountsList" }));
    const client = new AdExchangeBuyerClient({ fetch });
    const result = await client.accountsList();
    expect(result.kind).toBe("adexchangebuyer#accountsList");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.googleapis.com/adexchangebuyer/v1.4/accounts");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsGet interpolates the id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, kind: "adexchangebuyer#account" }));
    const client = createClient({ fetch });
    const account = await client.accountsGet(42);
    expect(account.id).toBe(42);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/adexchangebuyer/v1.4/accounts/42");
  });

  test("accountsPatch sends a JSON body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }));
    const client = new AdExchangeBuyerClient({ fetch });
    await client.accountsPatch(7, { bidderLocation: [] }, { confirmUnsafeAccountChange: true });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ bidderLocation: [] }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/adexchangebuyer/v1.4/accounts/7");
    expect(url.searchParams.get("confirmUnsafeAccountChange")).toBe("true");
  });

  test("creativesList serialises array query parameters as repeated keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new AdExchangeBuyerClient({ fetch });
    await client.creativesList({
      accountId: [10, 20],
      maxResults: 5,
      dealsStatusFilter: "approved",
      pageToken: undefined,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("accountId")).toEqual(["10", "20"]);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("dealsStatusFilter")).toBe("approved");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("budgetGet and budgetPatch share the billing info path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/budget") ? json({ budgetAmount: "100" }) : json({ budgetAmount: "200" })
    );
    const client = new AdExchangeBuyerClient({ fetch });
    await client.budgetGet("123", "456");
    await client.budgetPatch("123", "456", { budgetAmount: "200" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/adexchangebuyer/v1.4/billinginfo/123/456"
    );
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.body).toBe(JSON.stringify({ budgetAmount: "200" }));
  });

  test("pretargetingConfigDelete uses DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new AdExchangeBuyerClient({ fetch });
    const result = await client.pretargetingConfigDelete("acct", "cfg");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/adexchangebuyer/v1.4/pretargetingconfigs/acct/cfg"
    );
  });

  test("rejects path traversal and missing path parameters", () => {
    const client = new AdExchangeBuyerClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/products/{productId}", { productId: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/products/{productId}", { productId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/products/{productId}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps custom base paths", () => {
    expect(() => new AdExchangeBuyerClient({ baseUrl: "ftp://example.test" }).buildUrl("/accounts")).toThrow(
      "Unsupported protocol"
    );
    const client = new AdExchangeBuyerClient({ baseUrl: "https://example.test/adx/v1.4/" });
    expect(client.buildUrl("/accounts").toString()).toBe("https://example.test/adx/v1.4/accounts");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new AdExchangeBuyerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.accountsList()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AdExchangeBuyerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.accountsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new AdExchangeBuyerClient({ fetch, maxRetries: 3 });
    await expect(client.proposalsGet("p1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AdExchangeBuyerClient({ fetch, maxRetries: 0 });
    await expect(client.accountsList()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new AdExchangeBuyerClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.accountsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new AdExchangeBuyerClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.accountsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((entry) => entry.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ items: [{ id: 3 }], kind: "adexchangebuyer#accountsList" }));
    const tools = createMcpTools(new AdExchangeBuyerClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "accounts_list");
    if (!listTool) {
      throw new Error("accounts_list tool missing");
    }
    const result = await listTool.handler({ prettyPrint: false });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      JSON.stringify({ items: [{ id: 3 }], kind: "adexchangebuyer#accountsList" })
    );
  });

  test("proposals_patch validates enum input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new AdExchangeBuyerClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("proposals_patch", {
      proposalId: "p1",
      revisionNumber: "1",
      updateAction: "explode",
      body: {},
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("proposals_patch", {
      proposalId: "p1",
      revisionNumber: "1",
      updateAction: "accept",
      body: { name: "x" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/adexchangebuyer/v1.4/proposals/p1/1/accept"
    );
  });

  test("unknown tools return an error and listTools covers every endpoint", async () => {
    const server = createMcpServer(new AdExchangeBuyerClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-adexchangebuyer-v1.4-openapi");
  });
});
