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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}",
      "POST /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}/watch",
      "GET /admin/reports/v1/usage/dates/{date}",
      "GET /admin/reports/v1/usage/users/{userKey}/dates/{date}",
      "GET /admin/reports/v1/usage/{entityType}/{entityKey}/dates/{date}",
      "POST /admin/reports_v1/channels/stop",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("activitiesList fills path params and query filters", async () => {
    const payload = { kind: "admin#reports#activities", items: [{ etag: "abc" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.activitiesList({
      userKey: "all",
      applicationName: "admin",
      eventName: "CHANGE_SETTING",
      maxResults: 5,
      startTime: "2024-01-01T00:00:00.000Z",
      prettyPrint: true,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/admin/reports/v1/activity/users/all/applications/admin");
    expect(calls[0]?.method).toBe("GET");
    expect(url.searchParams.get("eventName")).toBe("CHANGE_SETTING");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("activitiesWatch posts the channel body and sends the bearer token", async () => {
    const channel = { kind: "api#channel", id: "chan-1", type: "web_hook" };
    const { fetch, calls } = mockFetch(() => json(channel));
    const client = createClient({ fetch, accessToken: "secret-token", apiKey: "api-key" });
    const result = await client.activitiesWatch({
      userKey: "admin@example.com",
      applicationName: "drive",
      body: channel,
    });
    expect(result).toEqual(channel);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(channel);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/admin/reports/v1/activity/users/admin%40example.com/applications/drive/watch");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("customerUsageReportGet and userUsageReportGet hit their dated routes", async () => {
    const reports = { kind: "admin#reports#usageReports", usageReports: [{ date: "2024-05-01" }] };
    const { fetch, calls } = mockFetch(() => json(reports));
    const client = new OrchidClient({ fetch });

    await expect(client.customerUsageReportGet({ date: "2024-05-01", parameters: "accounts:num_users" })).resolves.toEqual(
      reports
    );
    await expect(
      client.userUsageReportGet({ userKey: "all", date: "2024-05-01", maxResults: 100 })
    ).resolves.toEqual(reports);

    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/admin/reports/v1/usage/dates/2024-05-01");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("parameters")).toBe("accounts:num_users");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/admin/reports/v1/usage/users/all/dates/2024-05-01");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("maxResults")).toBe("100");
  });

  test("entityUsageReportGet interpolates both entity path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ usageReports: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.entityUsageReportGet({
      entityType: "gplus_communities",
      entityKey: "all",
      date: "2024-05-02",
      filters: "gplus:num_total_members>0",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/admin/reports/v1/usage/gplus_communities/all/dates/2024-05-02");
    expect(url.searchParams.get("filters")).toBe("gplus:num_total_members>0");
  });

  test("channelsStop posts the channel and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.channelsStop({ body: { id: "chan-1", address: "https://example.test/hook" } })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/admin/reports_v1/channels/stop");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "chan-1", address: "https://example.test/hook" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ usageReports: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.customerUsageReportGet({ date: "2024-05-01" })).resolves.toEqual({ usageReports: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "backend down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.customerUsageReportGet({ date: "2024-05-01" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "backend down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.customerUsageReportGet({ date: "2024-05-01" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.customerUsageReportGet({ date: "2024-05-01" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.customerUsageReportGet({ date: "2024-05-01" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and missing path params", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/admin/reports/v1/usage/dates/2024-05-01")).toThrow("Unsupported protocol");
    const fetchClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(fetchClient.customerUsageReportGet({ date: "" })).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.customerUsageReportGet({ date: "2024-05-01" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("reports_activities_list handler executes the SDK call", async () => {
    const payload = { items: [{ etag: "x" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_activities_list");
    if (!tool) {
      throw new Error("reports_activities_list tool missing");
    }
    const result = await tool.handler({ userKey: "all", applicationName: "login" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/admin/reports/v1/activity/users/all/applications/login");
  });

  test("handlers validate input and surface HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("reports_user_usage_report_get", { userKey: "all" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reports_customer_usage_reports_get", { date: "2024-05-01" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("channels stop and watch tools run end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "api#channel" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const stopped = await server.callTool("admin_channels_stop", { body: { id: "chan-1" } });
    expect(stopped.isError).toBeUndefined();
    const watched = await server.callTool("reports_activities_watch", {
      userKey: "all",
      applicationName: "admin",
      body: { id: "chan-2", type: "web_hook" },
    });
    expect(watched.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
