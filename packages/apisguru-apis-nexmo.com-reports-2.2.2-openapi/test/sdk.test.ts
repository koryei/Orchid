import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Report,
  type ReportList,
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

const REPORT: Report = {
  request_id: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab",
  request_status: "SUCCESS",
  product: "SMS",
  account_id: "abcd1234",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v2/reports",
      "POST /v2/reports",
      "GET /v2/reports/records",
      "DELETE /v2/reports/{report_id}",
      "GET /v2/reports/{report_id}",
      "GET /v3/media/{file_id}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listReports forwards filters as query params and decodes the listing", async () => {
    const payload: ReportList = {
      items_count: 1,
      reports: [REPORT],
      self_link: "https://api.nexmo.com/v2/reports/",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listReports({
      account_id: "abcd1234",
      status: "SUCCESS, FAILED",
      date_from: "2019-06-28T00:00:00-00:00",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/reports");
    expect(url.searchParams.get("account_id")).toBe("abcd1234");
    expect(url.searchParams.get("status")).toBe("SUCCESS, FAILED");
    expect(url.searchParams.get("date_from")).toBe("2019-06-28T00:00:00-00:00");
    expect(url.searchParams.has("date_to")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAsyncReport posts a JSON body and returns the report", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...REPORT, request_status: "PENDING" }));
    const client = createClient({ fetch, apiKey: "key", apiSecret: "secret" });
    const report = await client.createAsyncReport({
      product: "SMS",
      account_id: "abcd1234",
      direction: "outbound",
      include_subaccounts: false,
    });
    expect(report.request_id).toBe(REPORT.request_id);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("key:secret")}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      product: "SMS",
      account_id: "abcd1234",
      direction: "outbound",
      include_subaccounts: false,
    });
  });

  test("getRecords serializes booleans and encodes the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ items_count: 0, records: [] }));
    const client = new OrchidClient({ fetch });
    await client.getRecords({
      account_id: "abcd1234",
      product: "SMS",
      include_message: true,
      show_concatenated: false,
      date_start: "2017-12-01T00:00:00+0000",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/reports/records");
    expect(url.searchParams.get("product")).toBe("SMS");
    expect(url.searchParams.get("include_message")).toBe("true");
    expect(url.searchParams.get("show_concatenated")).toBe("false");
    expect(url.searchParams.get("date_start")).toBe("2017-12-01T00:00:00+0000");
  });

  test("getReport and cancelReport encode the report id path parameter", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(REPORT) : json({ ...REPORT, request_status: "ABORTED" })
    );
    const client = new OrchidClient({ fetch });
    const id = "aaaaaaaa-bbbb-cccc-dddd-0123456789ab";
    await client.getReport(id);
    const cancelled = await client.cancelReport(id);
    expect(cancelled.request_status).toBe("ABORTED");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v2/reports/${id}`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v2/reports/${id}`);
  });

  test("downloadReport returns raw archive bytes and content type", async () => {
    const bytes = new Uint8Array([80, 75, 3, 4]);
    const { fetch, calls } = mockFetch(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "application/zip" } })
    );
    const client = new OrchidClient({ fetch });
    const archive = await client.downloadReport("aaaaaaaa-bbbb-cccc-dddd-0123456789ab");
    expect(archive.contentType).toBe("application/zip");
    expect(Array.from(archive.bytes)).toEqual([80, 75, 3, 4]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/media/aaaaaaaa-bbbb-cccc-dddd-0123456789ab");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "rate limited" }, 429, { "Retry-After": "0" }) : json(REPORT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getReport("abc")).resolves.toEqual(REPORT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getReport("abc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getReport("abc")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReport("abc")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getReport("abc", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and resolves same-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/reports")).toThrow("Unsupported protocol");
    const sameOrigin = new OrchidClient({ baseUrl: "https://example.test/api/" });
    expect(sameOrigin.buildUrl("/v2/reports").toString()).toBe("https://example.test/api/v2/reports");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v2/reports",
      "POST /v2/reports",
      "GET /v2/reports/records",
      "DELETE /v2/reports/{report_id}",
      "GET /v2/reports/{report_id}",
      "GET /v3/media/{file_id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_report handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(REPORT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_report");
    if (!tool) {
      throw new Error("get_report tool missing");
    }
    const result = await tool.handler({ report_id: REPORT.request_id });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(REPORT);
  });

  test("list_reports handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_reports", { account_id: "short", status: "SUCCESS" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_reports", { account_id: "abcd1234", status: "SUCCESS" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("download_report handler base64-encodes the archive", async () => {
    const bytes = new Uint8Array([80, 75, 3, 4]);
    const { fetch } = mockFetch(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "application/zip" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("download_report", { file_id: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.contentType).toBe("application/zip");
    expect(parsed.base64).toBe(btoa(String.fromCharCode(80, 75, 3, 4)));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
