import { describe, expect, test } from "bun:test";
import { ApiManagementError, NotificationsClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): NotificationsClient {
  return new NotificationsClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SERVICE = "apim-orchid";
const NOTIFICATION = "RequestPublisherNotificationMessage";
const SERVICE_ROOT = `https://management.azure.com/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;

describe("NotificationsClient", () => {
  test("listNotifications issues an authenticated GET with api-version and paging", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ name: NOTIFICATION, properties: { title: "Request" } }], count: 1 })
    );
    const client = makeClient(fetch);
    const page = await client.listNotifications(SUB, RG, SERVICE, { top: 10, skip: 5 });
    expect(page.count).toBe(1);
    expect(page.value?.[0]?.name).toBe(NOTIFICATION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(`${url.origin}${url.pathname}`).toBe(`${SERVICE_ROOT}/notifications`);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getNotification interpolates the notification name into the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: NOTIFICATION, properties: { title: "Request" } }));
    const client = makeClient(fetch);
    const notification = await client.getNotification(SUB, RG, SERVICE, NOTIFICATION);
    expect(notification.properties?.title).toBe("Request");
    expect(calls[0]?.method).toBe("GET");
    expect(String(calls[0]?.url).split("?")[0]).toBe(`${SERVICE_ROOT}/notifications/${NOTIFICATION}`);
  });

  test("createOrUpdateNotification forwards an If-Match header when provided", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: NOTIFICATION }));
    const client = makeClient(fetch);
    await client.createOrUpdateNotification(SUB, RG, SERVICE, NOTIFICATION, { ifMatch: "AAAA==" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("AAAA==");
  });

  test("checkRecipientUserExists maps a 204 HEAD to true and a 404 HEAD to false", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? new Response(null, { status: 204 }) : new Response(null, { status: 404 })
    );
    const client = makeClient(fetch);
    await expect(client.checkRecipientUserExists(SUB, RG, SERVICE, NOTIFICATION, "user-1")).resolves.toBe(true);
    await expect(client.checkRecipientUserExists(SUB, RG, SERVICE, NOTIFICATION, "user-2")).resolves.toBe(false);
    expect(calls[0]?.method).toBe("HEAD");
    expect(String(calls[1]?.url).split("?")[0]).toBe(`${SERVICE_ROOT}/notifications/${NOTIFICATION}/recipientUsers/user-2`);
  });

  test("addRecipientUser returns the created contract and deleteRecipientUser accepts 204", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(201, { name: "user-1", properties: { userId: "user-1" } }) : new Response(null, { status: 204 })
    );
    const client = makeClient(fetch);
    const created = await client.addRecipientUser(SUB, RG, SERVICE, NOTIFICATION, "user-1");
    expect(created.properties?.userId).toBe("user-1");
    await expect(client.deleteRecipientUser(SUB, RG, SERVICE, NOTIFICATION, "user-1")).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("listRecipientEmails and addRecipientEmail hit the recipientEmails collection", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(200, { value: [{ name: "a@b.com", properties: { email: "a@b.com" } }] })
        : jsonResponse(200, { name: "c@d.com", properties: { email: "c@d.com" } })
    );
    const client = makeClient(fetch);
    const page = await client.listRecipientEmails(SUB, RG, SERVICE, NOTIFICATION);
    expect(page.value?.[0]?.properties?.email).toBe("a@b.com");
    const added = await client.addRecipientEmail(SUB, RG, SERVICE, NOTIFICATION, "c@d.com");
    expect(added.properties?.email).toBe("c@d.com");
    expect(String(calls[0]?.url).split("?")[0]).toBe(`${SERVICE_ROOT}/notifications/${NOTIFICATION}/recipientEmails`);
    expect(String(calls[1]?.url).split("?")[0]).toBe(`${SERVICE_ROOT}/notifications/${NOTIFICATION}/recipientEmails/c%40d.com`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listNotifications(SUB, RG, SERVICE);
    expect(page.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: { message: "slow down" } }, { "Retry-After": "1" }) : jsonResponse(200, { count: 0 })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.listNotifications(SUB, RG, SERVICE);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Notification not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.getNotification(SUB, RG, SERVICE, NOTIFICATION).catch((e: unknown) => e);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ error: { code: "ResourceNotFound", message: "Notification not found" } });
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new NotificationsClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getNotification(SUB, RG, SERVICE, NOTIFICATION);
    await client.getNotification(SUB, RG, SERVICE, NOTIFICATION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://management.azure.com", "/service/{name}/notifications", { name: "apim 1" }, { top: 10, skip: undefined });
    expect(url).toBe("https://management.azure.com/service/apim%201/notifications?top=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/service/{name}", { name: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/notifications")).toThrow();
  });

  test("rejects header injection through query values", () => {
    const url = buildUrl("https://management.azure.com", "/notifications", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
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

  test("notification_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: NOTIFICATION }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "notification_list_by_service",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      client
    );
    expect(result).toEqual({ value: [{ name: NOTIFICATION }] });
    expect(String(calls[0]?.url).split("?")[0]).toBe(`${SERVICE_ROOT}/notifications`);
  });

  test("notification_recipient_email_create_or_update validates and forwards the email", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "ops@example.com" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "notification_recipient_email_create_or_update",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, notificationName: NOTIFICATION, email: "ops@example.com" },
      client
    );
    expect(result).toEqual({ name: "ops@example.com" });
    expect(calls[0]?.method).toBe("PUT");
    expect(String(calls[0]?.url).split("?")[0]).toBe(
      `${SERVICE_ROOT}/notifications/${NOTIFICATION}/recipientEmails/ops%40example.com`
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("notification_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        notificationName: NOTIFICATION,
        extra: true,
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        notificationName: "NotAKnownNotification",
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        notificationName: NOTIFICATION,
      }).success
    ).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("notification_recipient_user_check_entity_exists handler returns the HEAD probe result", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "notification_recipient_user_check_entity_exists",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, notificationName: NOTIFICATION, userId: "user-7" },
      client
    );
    expect(result).toBe(true);
    expect(calls[0]?.method).toBe("HEAD");
    expect(String(calls[0]?.url).split("?")[0]).toBe(
      `${SERVICE_ROOT}/notifications/${NOTIFICATION}/recipientUsers/user-7`
    );
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "PUT", "HEAD", "DELETE"]).toContain(ep.method);
    }
  });
});
