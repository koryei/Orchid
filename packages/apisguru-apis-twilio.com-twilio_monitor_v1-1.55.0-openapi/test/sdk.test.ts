import { describe, expect, test } from "bun:test";
import { MonitorApiError, MonitorClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://monitor.twilio.com";

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): MonitorClient {
  return new MonitorClient({
    baseUrl: BASE,
    accountSid: "AC1234567890abcdef1234567890abcdef",
    authToken: "test-auth-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const ALERT_SID = `NO${"a".repeat(32)}`;
const EVENT_SID = `AE${"b".repeat(32)}`;

describe("MonitorClient", () => {
  test("listAlerts issues an authenticated GET with query filters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { alerts: [{ sid: ALERT_SID }], meta: { page: 0, page_size: 50 } })
    );
    const client = makeClient(fetch);
    const result = await client.listAlerts({ LogLevel: "error", PageSize: 10 });
    expect(result.alerts?.[0]?.sid).toBe(ALERT_SID);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/v1/Alerts?LogLevel=error&PageSize=10`);
    expect(calls[0]?.headers.get("Authorization")).toBe(
      `Basic ${btoa("AC1234567890abcdef1234567890abcdef:test-auth-token")}`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAlerts omits undefined query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { alerts: [] }));
    const client = makeClient(fetch);
    await client.listAlerts();
    expect(calls[0]?.url).toBe(`${BASE}/v1/Alerts`);
  });

  test("fetchAlert interpolates the Sid path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: ALERT_SID, request_headers: "{}" }));
    const client = makeClient(fetch);
    const alert = await client.fetchAlert(ALERT_SID);
    expect(alert.sid).toBe(ALERT_SID);
    expect(calls[0]?.url).toBe(`${BASE}/v1/Alerts/${ALERT_SID}`);
  });

  test("listEvents forwards every documented filter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { events: [{ sid: EVENT_SID }], meta: {} }));
    const client = makeClient(fetch);
    const result = await client.listEvents({
      ActorSid: `US${"c".repeat(32)}`,
      EventType: "phone-number.created",
      ResourceSid: `PN${"d".repeat(32)}`,
      SourceIpAddress: "203.0.113.7",
      StartDate: "2024-01-01",
      EndDate: "2024-01-02",
      PageSize: 5,
      Page: 2,
      PageToken: "PT1",
    });
    expect(result.events).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/Events");
    expect(url.searchParams.get("ActorSid")).toBe(`US${"c".repeat(32)}`);
    expect(url.searchParams.get("EventType")).toBe("phone-number.created");
    expect(url.searchParams.get("ResourceSid")).toBe(`PN${"d".repeat(32)}`);
    expect(url.searchParams.get("SourceIpAddress")).toBe("203.0.113.7");
    expect(url.searchParams.get("StartDate")).toBe("2024-01-01");
    expect(url.searchParams.get("EndDate")).toBe("2024-01-02");
    expect(url.searchParams.get("PageSize")).toBe("5");
    expect(url.searchParams.get("Page")).toBe("2");
    expect(url.searchParams.get("PageToken")).toBe("PT1");
  });

  test("fetchEvent returns the parsed event body", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { sid: EVENT_SID, event_type: "resource.created", source: "api" })
    );
    const client = makeClient(fetch);
    const event = await client.fetchEvent(EVENT_SID);
    expect(event.event_type).toBe("resource.created");
    expect(event.source).toBe("api");
    expect(calls[0]?.url).toBe(`${BASE}/v1/Events/${EVENT_SID}`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "service unavailable" }) : jsonResponse(200, { alerts: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listAlerts();
    expect(result.alerts).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "too many requests" }, { "Retry-After": "1" }) : jsonResponse(200, {})
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.listEvents();
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces a MonitorApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: 20404, message: "The requested resource was not found", status: 404 })
    );
    const client = makeClient(fetch);
    const err = await client.fetchAlert(ALERT_SID).catch((e: unknown) => e);
    expect(err instanceof MonitorApiError).toBe(true);
    const apiError = err as MonitorApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { code: number }).code).toBe(20404);
  });

  test("refreshes credentials through getCredentials for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new MonitorClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { accountSid: `AC${counter}`, authToken: `token-${counter}` };
      },
    });
    await client.fetchEvent(EVENT_SID);
    await client.fetchEvent(EVENT_SID);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC1:token-1")}`);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC2:token-2")}`);
  });

  test("omits Authorization when no credentials are configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new MonitorClient({ baseUrl: BASE, fetch, maxRetries: 0 });
    await client.listAlerts();
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("tolerates an empty response body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.listEvents()).resolves.toBeUndefined();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(BASE, "/v1/Alerts/{Sid}", { Sid: "NO 1" }, { PageSize: 10, PageToken: undefined });
    expect(url).toBe(`${BASE}/v1/Alerts/NO%201?PageSize=10`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(BASE, "/v1/Alerts/{Sid}", { Sid: "../admin" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl(BASE, "/v1/Alerts/{Sid}", {})).toThrow("Missing required path parameter");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/Events")).toThrow();
  });

  test("percent-encodes CRLF in query values instead of injecting", () => {
    const url = buildUrl(BASE, "/v1/Events", undefined, { EventType: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(url).toContain("X-Injected");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("SDK_ENDPOINTS covers every documented operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual(
      ["GET /v1/Alerts", "GET /v1/Alerts/{Sid}", "GET /v1/Events", "GET /v1/Events/{Sid}"].sort()
    );
    const byOperation = new Map(SDK_ENDPOINTS.map((ep) => [ep.operationId, ep]));
    expect([...byOperation.keys()].sort()).toEqual(["FetchAlert", "FetchEvent", "ListAlert", "ListEvent"]);
  });

  test("list_alert handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { alerts: [{ sid: ALERT_SID }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_alert", { LogLevel: "warning" }, client);
    expect(result).toEqual({ alerts: [{ sid: ALERT_SID }] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/Alerts?LogLevel=warning`);
  });

  test("fetch_event handler validates and forwards the Sid", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: EVENT_SID }));
    const client = makeClient(fetch);
    const result = await callMcpTool("fetch_event", { Sid: EVENT_SID }, client);
    expect(result).toEqual({ sid: EVENT_SID });
    expect(calls[0]?.url).toBe(`${BASE}/v1/Events/${EVENT_SID}`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("fetch_alert");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: "AE" + "b".repeat(32) }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: ALERT_SID, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: ALERT_SID }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
