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

const EXPECTED_ENDPOINTS: readonly string[] = [
  "GET /accounts",
  "GET /accounts/{id}",
  "PATCH /accounts/{id}",
  "PUT /accounts/{id}",
  "GET /billinginfo",
  "GET /billinginfo/{accountId}",
  "GET /billinginfo/{accountId}/{billingId}",
  "PATCH /billinginfo/{accountId}/{billingId}",
  "PUT /billinginfo/{accountId}/{billingId}",
  "GET /creatives",
  "POST /creatives",
  "GET /creatives/{accountId}/{buyerCreativeId}",
  "GET /directdeals",
  "GET /directdeals/{id}",
  "GET /performancereport",
  "GET /pretargetingconfigs/{accountId}",
  "POST /pretargetingconfigs/{accountId}",
  "DELETE /pretargetingconfigs/{accountId}/{configId}",
  "GET /pretargetingconfigs/{accountId}/{configId}",
  "PATCH /pretargetingconfigs/{accountId}/{configId}",
  "PUT /pretargetingconfigs/{accountId}/{configId}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([...EXPECTED_ENDPOINTS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("adexchangebuyer."))).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(EXPECTED_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listAccounts hits /accounts with common query params", async () => {
    const payload = { kind: "adexchangebuyer#accountsList", items: [{ id: 7 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "api-key" });
    const result = await client.listAccounts({ prettyPrint: true, quotaUser: "quota" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/adexchangebuyer/v1.3/accounts");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAccount expands the path parameter and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, kind: "adexchangebuyer#account" }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const account = await client.getAccount(42);
    expect(account.id).toBe(42);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/adexchangebuyer/v1.3/accounts/42");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("patchAccount sends a JSON body with the patch verb", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 5, cookieMatchingNid: "nid" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.patchAccount(5, { cookieMatchingNid: "nid" });
    expect(updated.cookieMatchingNid).toBe("nid");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ cookieMatchingNid: "nid" });
  });

  test("getBudget resolves two path placeholders", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountId: "1", billingId: "2", budgetAmount: "100" }));
    const client = new OrchidClient({ fetch });
    const budget = await client.getBudget("1", "2");
    expect(budget.budgetAmount).toBe("100");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/adexchangebuyer/v1.3/billinginfo/1/2");
  });

  test("listCreatives repeats array query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], nextPageToken: "next" }));
    const client = new OrchidClient({ fetch });
    const list = await client.listCreatives({
      accountId: [10, 20],
      buyerCreativeId: ["c1"],
      maxResults: 50,
      statusFilter: "approved",
    });
    expect(list.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("accountId")).toEqual(["10", "20"]);
    expect(url.searchParams.getAll("buyerCreativeId")).toEqual(["c1"]);
    expect(url.searchParams.get("maxResults")).toBe("50");
    expect(url.searchParams.get("statusFilter")).toBe("approved");
  });

  test("insertCreative posts to /creatives", async () => {
    const { fetch, calls } = mockFetch(() => json({ buyerCreativeId: "new", status: "pending" }));
    const client = new OrchidClient({ fetch });
    const creative = await client.insertCreative({ buyerCreativeId: "new", HTMLSnippet: "<b>hi</b>" });
    expect(creative.status).toBe("pending");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/adexchangebuyer/v1.3/creatives");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      buyerCreativeId: "new",
      HTMLSnippet: "<b>hi</b>",
    });
  });

  test("deletePretargetingConfig resolves an empty body to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deletePretargetingConfig("acct", "cfg");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/adexchangebuyer/v1.3/pretargetingconfigs/acct/cfg"
    );
  });

  test("listPerformanceReports forwards the required query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ performanceReport: [{ bidRate: 0.5 }] }));
    const client = new OrchidClient({ fetch });
    const report = await client.listPerformanceReports({
      accountId: "123",
      endDateTime: "2024-01-02T00:00:00Z",
      startDateTime: "2024-01-01T00:00:00Z",
    });
    expect(report.performanceReport?.[0]?.bidRate).toBe(0.5);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("accountId")).toBe("123");
    expect(url.searchParams.get("startDateTime")).toBe("2024-01-01T00:00:00Z");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ directDeals: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDirectDeals()).resolves.toEqual({ directDeals: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBillingInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAccounts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDirectDeals()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/adexchangebuyer/v1.3" });
    expect(() => client.buildUrl("/accounts/{id}", { id: "../evil" })).toThrow("Invalid path parameter");
    expect(() => client.buildUrl("/accounts/{id}", {})).toThrow("Missing path parameter");
    expect(() => client.buildUrl("/accounts/{id}", { id: 9 })).not.toThrow();
    expect(client.buildUrl("/accounts/{id}", { id: 9 }).pathname).toBe("/adexchangebuyer/v1.3/accounts/9");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/adexchangebuyer/v1.3" });
    expect(() => client.buildUrl("/accounts")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAccounts({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([...EXPECTED_ENDPOINTS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("accounts_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: 3, kind: "adexchangebuyer#account" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_get");
    if (!tool) {
      throw new Error("accounts_get tool missing");
    }
    const result = await tool.handler({ id: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ id: 3, kind: "adexchangebuyer#account" });
  });

  test("creatives_list rejects invalid input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("creatives_list", { maxResults: 5000 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("creatives_list", { statusFilter: "approved" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("pretargeting_config_insert validates the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ configId: "77", configName: "main" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("pretargeting_config_insert", {
      accountId: "acct",
      config: { configName: 5 },
    });
    expect(bad.isError).toBe(true);
    const good = await server.callTool("pretargeting_config_insert", {
      accountId: "acct",
      config: { configName: "main", isActive: true },
    });
    expect(good.isError).toBeUndefined();
    expect(JSON.parse(good.content[0]?.text ?? "{}")).toEqual({ configId: "77", configName: "main" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ configName: "main", isActive: true });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
