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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
      "GET /v1/accountReports:search",
      "GET /v1/detailedLeadReports:search",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "localservices.accountReports.search",
      "localservices.detailedLeadReports.search",
    ]);
  });
});

describe("OrchidClient", () => {
  test("searchAccountReports hits the accountReports path and decodes the page", async () => {
    const payload = {
      accountReports: [{ accountId: "42", businessName: "ACME Plumbing", totalReview: 7 }],
      nextPageToken: "next-1",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc", apiKey: "key-xyz" });
    const page = await client.searchAccountReports({ query: "manager_customer_id:123" });
    expect(page).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://localservices.googleapis.com");
    expect(url.pathname).toBe("/v1/accountReports:search");
    expect(url.searchParams.get("query")).toBe("manager_customer_id:123");
    expect(url.searchParams.get("key")).toBe("key-xyz");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("searchDetailedLeadReports forwards dates, paging and system parameters", async () => {
    const payload = { detailedLeadReports: [{ leadId: "9", leadType: "PHONE_CALL" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.searchDetailedLeadReports({
      startDate: { year: 2024, month: 1, day: 2 },
      endDate: { year: 2024, month: 2 },
      pageSize: 25,
      pageToken: "tok",
      prettyPrint: false,
      xgafv: "2",
      quotaUser: "worker",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/detailedLeadReports:search");
    expect(url.searchParams.get("startDate.year")).toBe("2024");
    expect(url.searchParams.get("startDate.month")).toBe("1");
    expect(url.searchParams.get("startDate.day")).toBe("2");
    expect(url.searchParams.get("endDate.year")).toBe("2024");
    expect(url.searchParams.get("endDate.month")).toBe("2");
    expect(url.searchParams.has("endDate.day")).toBe(false);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("quotaUser")).toBe("worker");
    expect(url.searchParams.has("key")).toBe(false);
  });

  test("honours a custom base URL and drops empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/proxy/" });
    await client.searchAccountReports({ query: "manager_customer_id:1", pageToken: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/proxy/v1/accountReports:search");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ accountReports: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchAccountReports()).resolves.toEqual({ accountReports: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchDetailedLeadReports().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchAccountReports()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchDetailedLeadReports()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchAccountReports({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/accountReports:search")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.searchAccountReports()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/accountReports:search",
      "GET /v1/detailedLeadReports:search",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("account_reports_search handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ accountReports: [{ accountId: "1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "account_reports_search");
    if (!tool) {
      throw new Error("account_reports_search tool missing");
    }
    const result = await tool.handler({ query: "manager_customer_id:1", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"accountReports":[{"accountId":"1"}]}');
  });

  test("detailed_lead_reports_search validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("detailed_lead_reports_search", { pageSize: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("detailed_lead_reports_search", { query: "manager_customer_id:1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools().map((tool) => tool.name)).toEqual([
      "account_reports_search",
      "detailed_lead_reports_search",
    ]);
  });
});
