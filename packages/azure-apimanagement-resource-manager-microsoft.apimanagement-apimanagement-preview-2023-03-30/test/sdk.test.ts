import { describe, expect, test } from "bun:test";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

const SCOPE = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
  notificationName: "RequestPublisherNotificationMessage",
};

const SERVICE_SCOPE = {
  subscriptionId: SCOPE.subscriptionId,
  resourceGroupName: SCOPE.resourceGroupName,
  serviceName: SCOPE.serviceName,
};

const USER_SCOPE = { ...SCOPE, userId: "user-1" };
const EMAIL_SCOPE = { ...SCOPE, email: "ops@example.test" };

const NOTIFICATION_SAMPLE = {
  id: `/subscriptions/sub-123/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/notifications/${SCOPE.notificationName}`,
  type: "Microsoft.ApiManagement/service/notifications",
  name: SCOPE.notificationName,
  properties: {
    title: "Request Publisher Notification",
    description: "Notification sent to API publishers about requests.",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 spec operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(11);
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}"
    );
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one to one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(11);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    expect(findTool("notification_get")?.path).toContain("/notifications/{notificationName}");
  });
});

describe("ApiManagementClient", () => {
  test("lists notifications with pagination and api-version query parameters", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [NOTIFICATION_SAMPLE], count: 1, nextLink: "https://next" }),
    ]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-value" });
    const result = await client.listNotifications(SERVICE_SCOPE, { top: 10, skip: 5 });

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe(SCOPE.notificationName);
    expect(result.nextLink).toBe("https://next");

    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/notifications"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(call?.headers["authorization"]).toBe("Bearer token-value");
  });

  test("gets a notification and encodes path segments", async () => {
    const mock = makeFetch([jsonResponse(NOTIFICATION_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getNotification({ ...SCOPE, notificationName: "a/b c" });

    expect(result.properties?.title).toBe("Request Publisher Notification");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.endsWith("/notifications/a%2Fb%20c")).toBe(true);
  });

  test("creates or updates a notification and forwards If-Match", async () => {
    const mock = makeFetch([jsonResponse(NOTIFICATION_SAMPLE, 200)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateNotification(SCOPE, { ifMatch: "*" });

    expect(result.name).toBe(SCOPE.notificationName);
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers["if-match"]).toBe("*");
  });

  test("checks recipient user existence via HEAD returning 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const exists = await client.checkNotificationRecipientUserExists(USER_SCOPE);

    expect(exists).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("HEAD");
    expect(new URL(call?.url ?? "").pathname.endsWith("/recipientUsers/user-1")).toBe(true);
  });

  test("checks recipient email existence via HEAD returning 404", async () => {
    const mock = makeFetch([jsonResponse({ error: "missing" }, 404)]);
    const client = createClient({ fetch: mock.fetch });
    const exists = await client.checkNotificationRecipientEmailExists(EMAIL_SCOPE);

    expect(exists).toBe(false);
  });

  test("subscribes a recipient user and deletes a recipient email", async () => {
    const mock = makeFetch([
      jsonResponse({ name: "user-1", properties: { userId: "user-1" } }, 201),
      emptyResponse(204),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const created = await client.createOrUpdateNotificationRecipientUser(USER_SCOPE);
    expect(created.properties?.userId).toBe("user-1");

    await client.deleteNotificationRecipientEmail(EMAIL_SCOPE);
    expect(mock.calls[1]?.method).toBe("DELETE");
    expect(
      new URL(mock.calls[1]?.url ?? "").pathname.endsWith("/recipientEmails/ops%40example.test")
    ).toBe(true);
  });

  test("lists recipient emails and recipient users", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "ops@example.test" }] }),
      jsonResponse({ value: [{ name: "user-1" }] }),
    ]);
    const client = new ApiManagementClient({ fetch: mock.fetch });
    const emails = await client.listNotificationRecipientEmails(SCOPE);
    const users = await client.listNotificationRecipientUsers(SCOPE);

    expect(emails.value?.[0]?.name).toBe("ops@example.test");
    expect(users.value?.[0]?.name).toBe("user-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(NOTIFICATION_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getNotification(SCOPE);

    expect(result.name).toBe(SCOPE.notificationName);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(NOTIFICATION_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getNotification(SCOPE);

    expect(result.id).toContain("notifications");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getNotification(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getNotification(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing path parameters and CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(NOTIFICATION_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });

    await expect(client.getNotification({ ...SCOPE, serviceName: "" })).rejects.toThrow(
      "Missing path parameter: serviceName"
    );
    await expect(client.getNotification(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("notification_get handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(NOTIFICATION_SAMPLE)]);
    const tools = createTools({ fetch: mock.fetch });
    const target = tools.find((entry) => entry.name === "notification_get");
    expect(target).toBeDefined();
    if (!target) return;

    const parsed = target.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await target.handler(parsed.data)) as { name?: string };
    expect(result.name).toBe(SCOPE.notificationName);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe(
      "2023-03-01-preview"
    );
  });

  test("notification_list_by_service handler forwards pagination", async () => {
    const mock = makeFetch([jsonResponse({ value: [NOTIFICATION_SAMPLE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const fresh = tools.find((entry) => entry.name === "notification_list_by_service");
    expect(fresh).toBeDefined();
    if (!fresh) return;

    await fresh.handler({ ...SERVICE_SCOPE, top: 3 });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("notification_recipient_email_create_or_update handler returns the contract", async () => {
    const mock = makeFetch([jsonResponse({ name: "ops@example.test" }, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const target = tools.find(
      (entry) => entry.name === "notification_recipient_email_create_or_update"
    );
    expect(target).toBeDefined();
    if (!target) return;

    const result = (await target.handler(EMAIL_SCOPE)) as { name?: string };
    expect(result.name).toBe("ops@example.test");
  });

  test("schemas reject empty identifiers and unknown properties", () => {
    const getTool = findTool("notification_get");
    expect(getTool).toBeDefined();
    if (!getTool) return;

    expect(getTool.inputSchema.safeParse({ ...SCOPE, serviceName: "" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
    expect(getTool.inputSchema.safeParse(SCOPE).success).toBe(true);
  });
});
