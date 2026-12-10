import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /accounts",
      "GET /accounts/{id}",
      "PATCH /accounts/{id}",
      "PUT /accounts/{id}",
      "GET /creatives",
      "POST /creatives",
      "GET /creatives/{accountId}/{buyerCreativeId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("adexchangebuyer."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAccounts hits /accounts and decodes the feed", async () => {
    const feed = { kind: "adexchangebuyer#accountsList", items: [{ id: 7 }] };
    const { fetch, calls } = mockFetch(() => json(feed));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const accounts = await client.listAccounts({ prettyPrint: true });
    expect(accounts).toEqual(feed);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/adexchangebuyer/v1.2/accounts");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("getAccount encodes the id path segment and forwards the api key", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 12, kind: "adexchangebuyer#account" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const account = await client.getAccount(12);
    expect(account.id).toBe(12);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/adexchangebuyer/v1.2/accounts/12");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("patchAccount and updateAccount send JSON bodies with the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      json({ id: 3, kind: "adexchangebuyer#account", cookieMatchingNid: init?.method ?? "" })
    );
    const client = new OrchidClient({ fetch });
    const patched = await client.patchAccount(3, { id: 3, maximumTotalQps: 5 });
    const updated = await client.updateAccount(3, { id: 3, maximumTotalQps: 6 });
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "PUT"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: 3, maximumTotalQps: 5 });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ id: 3, maximumTotalQps: 6 });
    expect(patched.cookieMatchingNid).toBe("PATCH");
    expect(updated.cookieMatchingNid).toBe("PUT");
  });

  test("listCreatives forwards paging and status filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], nextPageToken: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listCreatives({
      maxResults: 25,
      pageToken: "p1",
      statusFilter: "approved",
    });
    expect(result.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/adexchangebuyer/v1.2/creatives");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("p1");
    expect(url.searchParams.get("statusFilter")).toBe("approved");
  });

  test("insertCreative posts the creative and getCreative encodes both segments", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json({ pathname: url.pathname, buyerCreativeId: url.pathname.split("/").pop() ?? "" })
    );
    const client = new OrchidClient({ fetch });
    const inserted = await client.insertCreative({ buyerCreativeId: "c 1", width: 300 });
    expect(inserted.buyerCreativeId).toBe("creatives");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ buyerCreativeId: "c 1", width: 300 });

    const fetched = await client.getCreative(9, "buyer/one");
    expect(fetched.buyerCreativeId).toBe("buyer%2Fone");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/adexchangebuyer/v1.2/creatives/9/buyer%2Fone"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccounts()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAccounts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAccounts({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/accounts")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    expect(injected.buildUrl("/accounts").origin).toBe("https://www.googleapis.com");
  });

  test("strips empty query values from the URL", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/creatives", {
      pageToken: "",
      maxResults: 10,
      statusFilter: undefined,
    });
    expect(url.search).toBe("?maxResults=10");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /accounts",
      "GET /accounts/{id}",
      "PATCH /accounts/{id}",
      "PUT /accounts/{id}",
      "GET /creatives",
      "POST /creatives",
      "GET /creatives/{accountId}/{buyerCreativeId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 44, kind: "adexchangebuyer#account" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_get");
    if (!tool) {
      throw new Error("accounts_get tool missing");
    }
    const result = await tool.handler({ id: 44 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":44,"kind":"adexchangebuyer#account"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/adexchangebuyer/v1.2/accounts/44");
  });

  test("creatives_insert handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("creatives_insert", { creative: { width: "wide" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("creatives_insert", { creative: { width: 300 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("creatives_list handler forwards filters to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ buyerCreativeId: "abc" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("creatives_list", {
      statusFilter: "not_checked",
      maxResults: 5,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("statusFilter")).toBe("not_checked");
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("rejects out-of-range paging parameters", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("creatives_list", { maxResults: 5000 });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
