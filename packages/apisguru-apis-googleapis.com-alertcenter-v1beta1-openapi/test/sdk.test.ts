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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /v1beta1/alerts",
      "DELETE /v1beta1/alerts/{alertId}",
      "GET /v1beta1/alerts/{alertId}",
      "GET /v1beta1/alerts/{alertId}/feedback",
      "POST /v1beta1/alerts/{alertId}/feedback",
      "GET /v1beta1/alerts/{alertId}/metadata",
      "POST /v1beta1/alerts/{alertId}:undelete",
      "POST /v1beta1/alerts:batchDelete",
      "POST /v1beta1/alerts:batchUndelete",
      "GET /v1beta1/settings",
      "PATCH /v1beta1/settings",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("alertsList hits /v1beta1/alerts and forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ alerts: [{ alertId: "a1" }], nextPageToken: "t2" }));
    const client = new OrchidClient({ fetch });
    const page = await client.alertsList({ pageSize: 25, pageToken: "t1", filter: "type=phishing", orderBy: "create_time desc" });
    expect(page.alerts).toEqual([{ alertId: "a1" }]);
    expect(page.nextPageToken).toBe("t2");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://alertcenter.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/alerts");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("filter")).toBe("type=phishing");
    expect(url.searchParams.get("orderBy")).toBe("create_time desc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("alertsGet interpolates and escapes the alertId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ alertId: "a b/c" }));
    const client = createClient({ fetch });
    const alert = await client.alertsGet("a b/c");
    expect(alert.alertId).toBe("a b/c");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/alerts/a%20b%2Fc");
  });

  test("alertsDelete uses DELETE and returns the empty body envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.alertsDelete("a1")).resolves.toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("feedbackCreate posts a JSON body with the content type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ feedbackId: "f1", type: "VERY_USEFUL" }));
    const client = new OrchidClient({ fetch });
    const feedback = await client.feedbackCreate("a1", { type: "VERY_USEFUL" });
    expect(feedback.feedbackId).toBe("f1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ type: "VERY_USEFUL" }));
  });

  test("feedbackList forwards the filter and the alertId path", async () => {
    const { fetch, calls } = mockFetch(() => json({ feedback: [] }));
    const client = new OrchidClient({ fetch });
    await client.feedbackList("-", { filter: "type=NOT_USEFUL" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/alerts/-/feedback");
    expect(url.searchParams.get("filter")).toBe("type=NOT_USEFUL");
  });

  test("getMetadata reads alert metadata", async () => {
    const { fetch, calls } = mockFetch(() => json({ alertId: "a1", severity: "HIGH", status: "OPEN" }));
    const client = new OrchidClient({ fetch });
    const metadata = await client.getMetadata("a1");
    expect(metadata.severity).toBe("HIGH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/alerts/a1/metadata");
  });

  test("undelete posts the customerId body to the colon-suffixed path", async () => {
    const { fetch, calls } = mockFetch(() => json({ alertId: "a1", deleted: false }));
    const client = new OrchidClient({ fetch });
    await client.undelete("a1", { customerId: "046psxkn" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/alerts/a1:undelete");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ customerId: "046psxkn" }));
  });

  test("batchDelete and batchUndelete post their request bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ successAlertIds: ["a1"] }) : json({ successAlertIds: ["a2"] })
    );
    const client = new OrchidClient({ fetch });
    const deleted = await client.batchDelete({ alertId: ["a1"] });
    const undeleted = await client.batchUndelete({ alertId: ["a2"] });
    expect(deleted.successAlertIds).toEqual(["a1"]);
    expect(undeleted.successAlertIds).toEqual(["a2"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/alerts:batchDelete");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta1/alerts:batchUndelete");
  });

  test("settings get and patch share the /v1beta1/settings path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH"
        ? json({ notifications: [{ cloudPubsubTopic: { topicName: "projects/p/topics/t" } }] })
        : json({ notifications: [] })
    );
    const client = new OrchidClient({ fetch });
    const current = await client.getSettings();
    expect(current.notifications).toEqual([]);
    const updated = await client.updateSettings({ notifications: [{ cloudPubsubTopic: { topicName: "projects/p/topics/t" } }] });
    expect(updated.notifications?.[0]?.cloudPubsubTopic?.topicName).toBe("projects/p/topics/t");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta1/settings");
  });

  test("sends the bearer token header and the API key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token-123", apiKey: "key-abc" });
    await client.getSettings();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("key-abc");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.alertsGet("")).rejects.toThrow("Missing path parameter: alertId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ alerts: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.alertsList()).resolves.toEqual({ alerts: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSettings().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.alertsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSettings()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSettings({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/alerts")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getSettings()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(new Set(keys).size).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("alerts_list handler executes the SDK call and serialises the result", async () => {
    const { fetch } = mockFetch(() => json({ alerts: [{ alertId: "a1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "alerts_list");
    if (!tool) {
      throw new Error("alerts_list tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"alerts\":[{\"alertId\":\"a1\"}]}");
  });

  test("alerts_get handler passes the alertId through as a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ alertId: "a9" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("alerts_get", { alertId: "a9" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/alerts/a9");
  });

  test("settings_update handler builds the nested notification payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ notifications: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("settings_update", {
      notifications: [{ topicName: "projects/p/topics/t", payloadFormat: "JSON" }],
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(
      JSON.stringify({ notifications: [{ cloudPubsubTopic: { topicName: "projects/p/topics/t", payloadFormat: "JSON" } }] })
    );
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("alerts_list", { pageSize: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("alerts_get", { alertId: "a1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
    expect(server.name).toBe("apisguru-apis-googleapis.com-alertcenter-v1beta1-openapi");
  });
});
