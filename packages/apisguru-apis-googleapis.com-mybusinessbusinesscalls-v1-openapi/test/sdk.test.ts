import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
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

const LOCATION = "locations/1234567890";
const SETTINGS_NAME = `${LOCATION}/businesscallssettings`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/businesscallsinsights",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "mybusinessbusinesscalls.locations.getBusinesscallssettings",
      "mybusinessbusinesscalls.locations.updateBusinesscallssettings",
      "mybusinessbusinesscalls.locations.businesscallsinsights.list",
    ]);
  });
});

describe("OrchidClient", () => {
  test("getBusinessCallsSettings encodes the resource name and sends auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: SETTINGS_NAME, callsState: "ENABLED" })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-1", apiKey: "api-key" });
    const result = await client.getBusinessCallsSettings({ name: SETTINGS_NAME });
    expect(result).toEqual({ name: SETTINGS_NAME, callsState: "ENABLED" });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://mybusinessbusinesscalls.googleapis.com");
    expect(url.pathname).toBe("/v1/locations/1234567890/businesscallssettings");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.headers.get("Content-Type")).toBeNull();
    expect(call.body).toBeNull();
  });

  test("updateBusinessCallsSettings sends the PATCH body and updateMask", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: SETTINGS_NAME, callsState: "DISABLED" })
    );
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.updateBusinessCallsSettings({
      name: SETTINGS_NAME,
      updateMask: "callsState",
      body: { callsState: "DISABLED", consentTime: "2024-01-01T00:00:00Z" },
      quotaUser: "quota-1",
      prettyPrint: false,
    });
    expect(result.callsState).toBe("DISABLED");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/locations/1234567890/businesscallssettings");
    expect(url.searchParams.get("updateMask")).toBe("callsState");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.body).toBe(
      JSON.stringify({ callsState: "DISABLED", consentTime: "2024-01-01T00:00:00Z" })
    );
  });

  test("listBusinessCallsInsights forwards filter, pageSize and pageToken", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ businessCallsInsights: [{ metricType: "AGGREGATE_COUNT" }], nextPageToken: "next" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.listBusinessCallsInsights({
      parent: LOCATION,
      filter: 'start_date="2021-08-01" AND metric_type=AGGREGATE_COUNT',
      pageSize: 20,
      pageToken: "token",
      alt: "json",
    });
    expect(result.nextPageToken).toBe("next");
    expect(result.businessCallsInsights?.[0]?.metricType).toBe("AGGREGATE_COUNT");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/v1/locations/1234567890/businesscallsinsights");
    expect(url.searchParams.get("pageSize")).toBe("20");
    expect(url.searchParams.get("pageToken")).toBe("token");
    expect(url.searchParams.get("filter")).toBe(
      'start_date="2021-08-01" AND metric_type=AGGREGATE_COUNT'
    );
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: SETTINGS_NAME })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBusinessCallsSettings({ name: SETTINGS_NAME })).resolves.toEqual({
      name: SETTINGS_NAME,
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listBusinessCallsInsights({ parent: LOCATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .getBusinessCallsSettings({ name: SETTINGS_NAME })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ error: { code: 403 } });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF injection, empty names and path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-test": "a\r\nb" } });
    await expect(client.getBusinessCallsSettings({ name: SETTINGS_NAME })).rejects.toThrow("CRLF");
    const clean = new OrchidClient({ fetch });
    await expect(clean.getBusinessCallsSettings({ name: "  " })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(clean.getBusinessCallsSettings({ name: "locations/../../etc" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("expandPath encodes segments and buildUrl rejects non-HTTP protocols", () => {
    expect(expandPath("/v1/{name}", { name: "locations/1 2/settings" })).toBe(
      "/v1/locations/1%202/settings"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(3);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/businesscallsinsights",
    ]);
  });

  test("get_business_calls_settings handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: SETTINGS_NAME, callsState: "ENABLED" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_business_calls_settings");
    if (!tool) throw new Error("get_business_calls_settings tool missing");
    const result = await tool.handler({ name: SETTINGS_NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: SETTINGS_NAME,
      callsState: "ENABLED",
    });
  });

  test("update_business_calls_settings validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SETTINGS_NAME }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_business_calls_settings", {
      name: SETTINGS_NAME,
      updateMask: "callsState",
      body: { callsState: "ENABLED" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ callsState: "ENABLED" }));

    const invalid = await server.callTool("update_business_calls_settings", { name: "" });
    expect(invalid.isError).toBe(true);
  });

  test("list_business_calls_insights reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("list_business_calls_insights", { parent: LOCATION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(server.name).toBe("apisguru-apis-googleapis.com-mybusinessbusinesscalls-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
