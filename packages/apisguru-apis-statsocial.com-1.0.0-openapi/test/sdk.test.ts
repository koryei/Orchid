import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const EXPECTED_ENDPOINTS = [
  "GET /applications/status/",
  "GET /reports/",
  "POST /reports/",
  "GET /reports/custom/create/",
  "POST /reports/custom/create/",
  "GET /reports/custom/generate/",
  "POST /reports/custom/generate/",
  "GET /reports/custom/insert/",
  "POST /reports/custom/insert/",
  "GET /reports/dates/",
  "POST /reports/dates/",
  "GET /reports/status/",
  "POST /reports/status/",
  "GET /reports/tweet/create/",
  "POST /reports/tweet/create/",
  "GET /reports/twitter/create/",
  "POST /reports/twitter/create/",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(
      EXPECTED_ENDPOINTS
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(
      SDK_ENDPOINTS.length
    );
  });
});

describe("OrchidClient", () => {
  test("getApplicationsStatus sends the key query param and the api_key header", async () => {
    const payload = { success: "true", msg: "success", data: { remaining_count: 42 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "app-key" });
    const result = await client.getApplicationsStatus({ key: "app-key" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://api.statsocial.com");
    expect(url.pathname).toBe("/api/applications/status/");
    expect(url.searchParams.get("key")).toBe("app-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("api_key")).toBe("app-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getReports forwards report_hash, baseline, report_date and sample", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: "true", data: {} }));
    const client = createClient({ fetch });
    await client.getReports({ report_hash: "abc123", baseline: 7, report_date: 1700000000, sample: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/reports/");
    expect(url.searchParams.get("report_hash")).toBe("abc123");
    expect(url.searchParams.get("baseline")).toBe("7");
    expect(url.searchParams.get("report_date")).toBe("1700000000");
    expect(url.searchParams.get("sample")).toBe("1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("postReports uses POST and omits undefined optional params", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: "true" }));
    const client = new OrchidClient({ fetch });
    await client.postReports({ report_hash: "abc123", sample: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.has("baseline")).toBe(false);
    expect(url.searchParams.has("report_date")).toBe(false);
    expect(url.searchParams.get("sample")).toBe("1");
  });

  test("custom report flow: generate, insert (array ids), create", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: "true", data: {} }));
    const client = new OrchidClient({ fetch });
    await client.getCustomGenerate({ report_name: "my-report" });
    await client.postCustomInsert({ upload_hash: "u1", ids: ["177490485", "23423434"] });
    await client.getCustomCreate({ upload_hash: "u1", filter: '{"gender":["male"]}' });

    expect(new URL(calls[0]?.url ?? "").searchParams.get("report_name")).toBe("my-report");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("ids")).toBe("[177490485,23423434]");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("filter")).toBe('{"gender":["male"]}');
  });

  test("custom insert accepts a pre-formatted ids string", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: "true" }));
    const client = new OrchidClient({ fetch });
    await client.getCustomInsert({ upload_hash: "u1", ids: "[177490485]" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("ids")).toBe("[177490485]");
  });

  test("tweet and twitter creation endpoints hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: "true", data: {} }));
    const client = new OrchidClient({ fetch });
    await client.getTweetCreate({
      report_name: "tweets",
      start_date: 1,
      end_date: 2,
      terms: "orchid",
    });
    await client.postTwitterCreate({ twitter_handle: "orchid" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/reports/tweet/create/");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("terms")).toBe("orchid");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/reports/twitter/create/");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("twitter_handle")).toBe("orchid");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ msg: "slow down" }, 429, { "Retry-After": "0" }) : json({ success: "true" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getReportDates({ report_hash: "abc" })).resolves.toEqual({
      success: "true",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ msg: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getReportStatus({ report_hash: "abc" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ msg: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ msg: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getApplicationsStatus({ key: "nope" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReports({ report_hash: "abc", sample: 1 })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getReportDates({ report_hash: "abc" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/reports/")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ success: "true" }));
    const injectable = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(injectable.getReportDates({ report_hash: "abc" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call for a valid input", async () => {
    const { fetch } = mockFetch(() => json({ success: "true", data: { upload_hash: "u9" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_reports_custom_generate");
    if (!tool) {
      throw new Error("get_reports_custom_generate tool missing");
    }
    const result = await tool.handler({ report_name: "r" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"success":"true","data":{"upload_hash":"u9"}}');
  });

  test("invalid input and HTTP failures surface as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ msg: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_reports", { report_hash: "abc" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_reports", { report_hash: "abc", sample: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
