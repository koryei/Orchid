import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  YouTubeAnalyticsClient,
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

const base = "https://youtubeanalytics.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v2/groupItems",
      "GET /v2/groupItems",
      "POST /v2/groupItems",
      "DELETE /v2/groups",
      "GET /v2/groups",
      "POST /v2/groups",
      "PUT /v2/groups",
      "GET /v2/reports",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("youtubeAnalytics."))).toBe(true);
  });
});

describe("YouTubeAnalyticsClient", () => {
  test("listGroups sends query parameters to /v2/groups", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ kind: "youtube#groupListResponse", items: [{ id: "g1", snippet: { title: "Mine" } }] })
    );
    const client = new YouTubeAnalyticsClient({ fetch });
    const response = await client.listGroups({ mine: true, pageToken: "tok", alt: "json" });
    expect(response.items?.[0]?.snippet?.title).toBe("Mine");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe(`${base}/v2/groups`);
    expect(url.searchParams.get("mine")).toBe("true");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("insertGroup posts a JSON body and updateGroup puts one", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      json({ id: call === 1 ? "new-group" : "existing-group", kind: "youtube#group" })
    );
    const client = createClient({ fetch });
    const created = await client.insertGroup({ snippet: { title: "Fresh" } });
    expect(created.id).toBe("new-group");
    const updated = await client.updateGroup({ id: "existing-group", snippet: { title: "Renamed" } });
    expect(updated.id).toBe("existing-group");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PUT"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ snippet: { title: "Fresh" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      id: "existing-group",
      snippet: { title: "Renamed" },
    });
  });

  test("group item operations cover delete, list and insert", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ errors: { requestId: "deleted" } });
      }
      if (call === 2) {
        return json({ etag: "e", items: [{ id: "i1" }] });
      }
      return json({ groupId: "g1", id: "i1", resource: { id: "vid", kind: "youtube#video" } });
    });
    const client = new YouTubeAnalyticsClient({ fetch });
    const deleted = await client.deleteGroupItem({ id: "i1" });
    expect(deleted.errors?.requestId).toBe("deleted");
    const listed = await client.listGroupItems({ groupId: "g1" });
    expect(listed.items).toHaveLength(1);
    const inserted = await client.insertGroupItem({ groupId: "g1", resource: { id: "vid" } });
    expect(inserted.resource?.id).toBe("vid");
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "GET", "POST"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("id")).toBe("i1");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("groupId")).toBe("g1");
  });

  test("queryReports forwards every report parameter", async () => {
    const payload = {
      kind: "youtubeAnalytics#resultTable",
      columnHeaders: [{ name: "views", columnType: "METRIC", dataType: "INTEGER" }],
      rows: [["42"]],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new YouTubeAnalyticsClient({ fetch, baseUrl: "https://example.test/analytics/" });
    const result = await client.queryReports({
      ids: "channel==UC123",
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      metrics: "views,likes",
      dimensions: "day",
      currency: "USD",
      maxResults: 5,
      startIndex: 2,
      sort: "-views",
      filters: "country==US",
      includeHistoricalChannelData: true,
    });
    expect(result.rows?.[0]?.[0]).toBe("42");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/analytics/v2/reports");
    expect(url.searchParams.get("ids")).toBe("channel==UC123");
    expect(url.searchParams.get("metrics")).toBe("views,likes");
    expect(url.searchParams.get("dimensions")).toBe("day");
    expect(url.searchParams.get("endDate")).toBe("2024-01-31");
    expect(url.searchParams.get("startIndex")).toBe("2");
    expect(url.searchParams.get("includeHistoricalChannelData")).toBe("true");
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const client = new YouTubeAnalyticsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listGroups()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(() =>
      new YouTubeAnalyticsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/groups")
    ).toThrow("Unsupported protocol");
    expect(() => new YouTubeAnalyticsClient({ baseUrl: base }).buildUrl("/v2/{missing}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "rate" }, 429, { "Retry-After": "0" })
        : json({ errors: { requestId: "ok" } })
    );
    const client = new YouTubeAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.deleteGroup({ id: "g1" })).resolves.toEqual({
      errors: { requestId: "ok" },
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries and skips retries on 404", async () => {
    const down = mockFetch(() => json({ message: "down" }, 503));
    const flaky = new YouTubeAnalyticsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await flaky.listGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);

    const missing = mockFetch(() => json({ message: "missing" }, 404));
    const client = new YouTubeAnalyticsClient({ fetch: missing.fetch, maxRetries: 3 });
    await expect(client.deleteGroupItem({ id: "nope" })).rejects.toThrow("HTTP 404");
    expect(missing.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new YouTubeAnalyticsClient({ fetch, maxRetries: 0 });
    await expect(client.listGroups()).rejects.toThrow("Malformed JSON response");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("groups_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ id: "g1" }] }));
    const tools = createMcpTools(new YouTubeAnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "groups_list");
    if (!tool) {
      throw new Error("groups_list tool missing");
    }
    const result = await tool.handler({ mine: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"items":[{"id":"g1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("mine")).toBe("true");
  });

  test("reports_query validates its input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ rows: [] }));
    const server = createMcpServer(new YouTubeAnalyticsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("reports_query", { ids: "channel==UC123", metrics: "views" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const traversal = await server.callTool("reports_query", {
      ids: "../../etc/passwd",
      metrics: "views",
      startDate: "2024-01-01",
      endDate: "2024-01-02",
    });
    expect(traversal.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("HTTP failures and unknown tools become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new YouTubeAnalyticsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("groups_delete", { id: "g1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-youtubeanalytics-v2-openapi");
  });
});
