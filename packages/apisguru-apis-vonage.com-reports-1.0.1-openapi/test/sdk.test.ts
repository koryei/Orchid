import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VonageReportsClient,
  buildUrl,
  createClient,
  type CallLogsHalResponse,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const callLogsResponse = JSON.stringify({
  page: 1,
  page_size: 10,
  total_items: 1,
  total_page: 1,
  _embedded: { call_logs: [{ id: "call-1", direction: "Inbound", from: "17325550100", length: 60 }] },
  _links: { self: { href: "https://api.vonage.test/accounts/913874/call-logs?page=1" } },
});

const baseQuery = {
  "start:gte": "2019-01-01 00:00:00",
  "start:lte": "2019-01-31 23:59:59",
  page_size: 10,
  page: 0,
};

describe("SDK endpoint manifest", () => {
  test("declares the single OpenAPI operation with a unique key", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(1);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getCallLogs");
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/accounts/{account_id}/call-logs");
  });
});

describe("VonageReportsClient", () => {
  test("fetches call logs with every query parameter and parses the HAL response", async () => {
    const { fetch, calls } = mockFetch([{ body: callLogsResponse }]);
    const client = createClient({ baseUrl: "https://api.vonage.test", fetch });
    const result: CallLogsHalResponse = await client.getCallLogs("913874", {
      ...baseQuery,
      "end:gte": "2019-01-01 00:00:00",
      "end:lte": "2019-01-31 23:59:59",
      to: "17325550101",
      from: "17325550100",
      source_user: "JSmith",
      destination_user: "ASmith",
      direction: "Inbound",
    });

    expect(result.total_items).toBe(1);
    expect(result._embedded?.call_logs?.[0]?.id).toBe("call-1");

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.vonage.test");
    expect(url.pathname).toBe("/accounts/913874/call-logs");
    expect(url.searchParams.get("start:gte")).toBe("2019-01-01 00:00:00");
    expect(url.searchParams.get("start:lte")).toBe("2019-01-31 23:59:59");
    expect(url.searchParams.get("end:gte")).toBe("2019-01-01 00:00:00");
    expect(url.searchParams.get("end:lte")).toBe("2019-01-31 23:59:59");
    expect(url.searchParams.get("page_size")).toBe("10");
    expect(url.searchParams.get("page")).toBe("0");
    expect(url.searchParams.get("to")).toBe("17325550101");
    expect(url.searchParams.get("from")).toBe("17325550100");
    expect(url.searchParams.get("source_user")).toBe("JSmith");
    expect(url.searchParams.get("destination_user")).toBe("ASmith");
    expect(url.searchParams.get("direction")).toBe("Inbound");
  });

  test("omits optional query parameters that are not supplied", async () => {
    const { fetch, calls } = mockFetch([{ body: callLogsResponse }]);
    const client = createClient({ baseUrl: "https://api.vonage.test", fetch });
    await client.getCallLogs("913874", baseQuery);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("end:gte")).toBe(false);
    expect(url.searchParams.has("direction")).toBe(false);
    expect(url.searchParams.get("page_size")).toBe("10");
  });

  test("keeps the reports path prefix of the default base URL", () => {
    const url = buildUrl(
      "https://api.vonage.com/t/vbc.prod/reports",
      "/accounts/{account_id}/call-logs",
      { account_id: "913874" }
    );
    expect(url.toString()).toBe("https://api.vonage.com/t/vbc.prod/reports/accounts/913874/call-logs");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: callLogsResponse }]);
    const client = createClient({ baseUrl: "https://api.vonage.test", fetch });
    await client.getCallLogs("a b", baseQuery);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/accounts/a%20b/call-logs");
    expect(() =>
      buildUrl("https://api.vonage.test", "/accounts/{account_id}/call-logs", { account_id: "../admin" })
    ).toThrow();
    expect(() =>
      buildUrl("https://api.vonage.test", "/accounts/{account_id}/call-logs", { account_id: "" })
    ).toThrow();
  });

  test("sends a bearer token header", async () => {
    const { fetch, calls } = mockFetch([{ body: callLogsResponse }]);
    const client = createClient({ baseUrl: "https://api.vonage.test", fetch, token: "abc123" });
    await client.getCallLogs("913874", baseQuery);
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer abc123");
    expect(calls[0]?.headers.get("accept")).toBe("application/json");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: callLogsResponse }]);
    const client = createClient({ baseUrl: "https://api.vonage.test", fetch, baseDelayMs: 1 });
    const result = await client.getCallLogs("913874", baseQuery);
    expect(result.page_size).toBe(10);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: callLogsResponse },
    ]);
    const client = createClient({ baseUrl: "https://api.vonage.test", fetch, baseDelayMs: 1 });
    await client.getCallLogs("913874", baseQuery);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable validation failure", async () => {
    const payload = JSON.stringify({ status: 400, title: "Bad Request", instance: "track-1" });
    const { fetch } = mockFetch([{ status: 400, body: payload }]);
    const client = createClient({ baseUrl: "https://api.vonage.test", fetch, baseDelayMs: 1 });
    const failure = client.getCallLogs("913874", baseQuery);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { title?: string }).title).toBe("Bad Request");
    }
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new VonageReportsClient({
      baseUrl: "https://api.vonage.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getCallLogs("913874", baseQuery)).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(MCP_TOOLS[0]?.operationId).toBe("getCallLogs");
    expect(listTools().length).toBe(1);
  });

  test("invokes the SDK client through the tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: callLogsResponse }]);
    const context = createToolContext({ baseUrl: "https://api.vonage.test", fetch });
    const result = (await callTool(
      "vonage_reports_getCallLogs",
      { accountId: "913874", ...baseQuery, direction: "Outbound" },
      context
    )) as CallLogsHalResponse;

    expect(result.total_items).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/accounts/913874/call-logs");
    expect(url.searchParams.get("direction")).toBe("Outbound");
    expect(url.searchParams.get("page")).toBe("0");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://api.vonage.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("vonage_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool("vonage_reports_getCallLogs", { accountId: "", ...baseQuery }, context)
    ).rejects.toThrow();
    await expect(
      callTool("vonage_reports_getCallLogs", { accountId: "913874", ...baseQuery, extra: 1 }, context)
    ).rejects.toThrow();
    await expect(
      callTool("vonage_reports_getCallLogs", { accountId: "913874", page: 0, page_size: 10 }, context)
    ).rejects.toThrow();
  });
});
