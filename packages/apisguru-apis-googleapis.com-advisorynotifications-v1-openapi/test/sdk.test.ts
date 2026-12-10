import { describe, expect, test } from "bun:test";
import {
  AdvisoryNotificationsApiError,
  AdvisoryNotificationsClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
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
      body: init?.body,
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

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): AdvisoryNotificationsClient {
  return new AdvisoryNotificationsClient({
    baseUrl: "https://advisorynotifications.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const settingsName = "organizations/123/locations/global/settings";
const notificationName = "projects/demo/locations/global/notifications/n-1";
const parentName = "organizations/123/locations/global";

describe("AdvisoryNotificationsClient", () => {
  test("getNotification issues a bearer-authenticated GET and forwards languageCode", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: notificationName, notificationType: "NOTIFICATION_TYPE_SENSITIVE_ACTIONS" })
    );
    const client = makeClient(fetch);
    const notification = await client.getNotification(notificationName, { languageCode: "fr" });
    expect(notification.name).toBe(notificationName);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://advisorynotifications.googleapis.com/v1/${notificationName}?languageCode=fr`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("updateSettings sends a JSON PATCH body with the settings resource name", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: settingsName, etag: "abc", notificationSettings: { SENSITIVE_ACTIONS: { enabled: true } } })
    );
    const client = makeClient(fetch);
    const body = { etag: "abc", notificationSettings: { SENSITIVE_ACTIONS: { enabled: true } } };
    const updated = await client.updateSettings(settingsName, body);
    expect(updated.etag).toBe("abc");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`https://advisorynotifications.googleapis.com/v1/${settingsName}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("listNotifications serialises pagination, view and system query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { notifications: [{ name: notificationName }], nextPageToken: "next", totalSize: 1 })
    );
    const client = makeClient(fetch);
    const page = await client.listNotifications(parentName, {
      pageSize: 25,
      pageToken: "cursor",
      view: "FULL",
      prettyPrint: false,
      quotaUser: "user-1",
    });
    expect(page.totalSize).toBe(1);
    expect(page.nextPageToken).toBe("next");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${parentName}/notifications`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(503, { error: { message: "unavailable" } })
        : jsonResponse(200, { notifications: [], totalSize: 0 })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listNotifications(parentName);
    expect(result).toEqual({ notifications: [], totalSize: 0 });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate" } }, { "Retry-After": "0" })
        : jsonResponse(200, { name: settingsName, etag: "e" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const settings = await client.updateSettings(settingsName, { etag: "e" });
    expect(settings.etag).toBe("e");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AdvisoryNotificationsApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(403, { error: { code: 403, message: "Permission denied", status: "PERMISSION_DENIED" } })
    );
    const client = makeClient(fetch);
    const err = await client.getNotification(notificationName).catch((caught: unknown) => caught);
    expect(err instanceof AdvisoryNotificationsApiError).toBe(true);
    const apiError = err as AdvisoryNotificationsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Permission denied");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AdvisoryNotificationsClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getNotification(notificationName);
    await client.listNotifications(parentName);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const slowFetch = ((input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => resolve(jsonResponse(200, {})), 500);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error(`aborted ${String(input)}`));
        });
      })) as typeof globalThis.fetch;
    const client = new AdvisoryNotificationsClient({
      fetch: slowFetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.getNotification(notificationName)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("keeps resource-name slashes but encodes unsafe characters per segment", () => {
    const url = buildUrl(
      "https://advisorynotifications.googleapis.com",
      "/v1/{name}",
      { name: "organizations/12 3/locations/global/settings" },
      { languageCode: "en", view: undefined }
    );
    expect(url).toBe(
      "https://advisorynotifications.googleapis.com/v1/organizations/12%203/locations/global/settings?languageCode=en"
    );
  });

  test("rejects path traversal segments", () => {
    expect(() =>
      buildUrl("https://advisorynotifications.googleapis.com", "/v1/{name}", { name: "organizations/../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "a/b" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://advisorynotifications.googleapis.com", "/v1/{parent}/notifications")).toThrow(
      "Missing required path parameter: parent"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://advisorynotifications.googleapis.com", "/v1/{name}", { name: "a/b" }, {
      q: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("rejects CR/LF inside path parameters", () => {
    expect(() =>
      buildUrl("https://advisorynotifications.googleapis.com", "/v1/{name}", { name: "a/b\r\nX: 1" })
    ).toThrow();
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

  test("get_notification handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: notificationName }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_notification", { name: notificationName, languageCode: "de" }, client);
    expect(result).toEqual({ name: notificationName });
    expect(calls[0]?.url).toBe(
      `https://advisorynotifications.googleapis.com/v1/${notificationName}?languageCode=de`
    );
  });

  test("list_notifications handler validates and forwards the query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { notifications: [], totalSize: 0 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_notifications", { parent: parentName, pageSize: 10, view: "BASIC" }, client);
    expect(result).toEqual({ notifications: [], totalSize: 0 });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${parentName}/notifications`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("view")).toBe("BASIC");
  });

  test("update_settings handler forwards the validated body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: settingsName, etag: "next" }));
    const client = makeClient(fetch);
    const body = { etag: "prev", notificationSettings: { THREAT_HORIZONS: { enabled: false } } };
    const result = await callMcpTool("update_settings", { name: settingsName, body }, client);
    expect(result).toEqual({ name: settingsName, etag: "next" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_notification");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: notificationName, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "not-a-resource-name" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: notificationName }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });
});
