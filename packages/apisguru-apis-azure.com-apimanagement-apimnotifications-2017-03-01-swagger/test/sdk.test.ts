import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementNotificationsClient,
  NOTIFICATION_NAMES,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
  type NotificationName,
} from "../src/client.js";
import {
  MCP_TOOLS,
  NotificationCreateOrUpdateInput,
  NotificationListByServiceInput,
  NotificationRecipientEmailListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const SERVICE_TPL =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS_TPL = `${SERVICE_TPL}/notifications`;
const NOTIFICATION_TPL = `${NOTIFICATIONS_TPL}/{notificationName}`;
const RECIPIENT_EMAILS_TPL = `${NOTIFICATION_TPL}/recipientEmails`;
const RECIPIENT_EMAIL_TPL = `${RECIPIENT_EMAILS_TPL}/{email}`;
const RECIPIENT_USERS_TPL = `${NOTIFICATION_TPL}/recipientUsers`;
const RECIPIENT_USER_TPL = `${RECIPIENT_USERS_TPL}/{uid}`;

const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";
const NOTIFICATIONS_PATH = `${SERVICE_PATH}/notifications`;
const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/RequestPublisherNotificationMessage`;
const RECIPIENT_EMAILS_PATH = `${NOTIFICATION_PATH}/recipientEmails`;
const RECIPIENT_EMAIL_PATH = `${RECIPIENT_EMAILS_PATH}/contoso%40live.com`;
const RECIPIENT_USERS_PATH = `${NOTIFICATION_PATH}/recipientUsers`;
const RECIPIENT_USER_PATH = `${RECIPIENT_USERS_PATH}/576823d0a40f7e74ec07d642`;

const NOTIFICATION = {
  id: NOTIFICATION_PATH,
  name: "RequestPublisherNotificationMessage",
  type: "Microsoft.ApiManagement/service/notifications",
  properties: {
    description: "The following email recipients and users will receive email notifications.",
    recipients: { emails: [RECIPIENT_EMAIL_PATH], users: [RECIPIENT_USER_PATH] },
    title: "Subscription requests (requiring approval)",
  },
};

const RECIPIENT_EMAIL = {
  id: RECIPIENT_EMAIL_PATH,
  name: "contoso@live.com",
  type: "Microsoft.ApiManagement/service/notifications/recipientEmails",
  properties: { email: "contoso@live.com" },
};

const RECIPIENT_USER = {
  id: RECIPIENT_USER_PATH,
  name: "576823d0a40f7e74ec07d642",
  type: "Microsoft.ApiManagement/service/notifications/recipientUsers",
  properties: {
    userId: `${SERVICE_PATH}/users/576823d0a40f7e74ec07d642`,
  },
};

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg1", serviceName: "apimService1" };
const NOTIFICATION_NAME: NotificationName = "RequestPublisherNotificationMessage";
const NOTIFICATION_SCOPE = { ...SCOPE, notificationName: NOTIFICATION_NAME };
const EMAIL_SCOPE = { ...NOTIFICATION_SCOPE, email: "contoso@live.com" };
const USER_SCOPE = { ...NOTIFICATION_SCOPE, uid: "576823d0a40f7e74ec07d642" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 notification operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${NOTIFICATIONS_TPL}`)).toBe(true);
    expect(keys.has(`GET ${NOTIFICATION_TPL}`)).toBe(true);
    expect(keys.has(`PUT ${NOTIFICATION_TPL}`)).toBe(true);
    expect(keys.has(`GET ${RECIPIENT_EMAILS_TPL}`)).toBe(true);
    expect(keys.has(`DELETE ${RECIPIENT_EMAIL_TPL}`)).toBe(true);
    expect(keys.has(`HEAD ${RECIPIENT_EMAIL_TPL}`)).toBe(true);
    expect(keys.has(`PUT ${RECIPIENT_EMAIL_TPL}`)).toBe(true);
    expect(keys.has(`GET ${RECIPIENT_USERS_TPL}`)).toBe(true);
    expect(keys.has(`DELETE ${RECIPIENT_USER_TPL}`)).toBe(true);
    expect(keys.has(`HEAD ${RECIPIENT_USER_TPL}`)).toBe(true);
    expect(keys.has(`PUT ${RECIPIENT_USER_TPL}`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("apim_notifications_get")?.path).toBe(NOTIFICATION_TPL);
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("NOTIFICATION_NAMES matches the OpenAPI NotificationName enumeration", () => {
    expect(NOTIFICATION_NAMES.length).toBe(7);
    expect(NOTIFICATION_NAMES[0]).toBe("RequestPublisherNotificationMessage");
    expect(NOTIFICATION_NAMES[3]).toBe("BCC");
    expect(NOTIFICATION_NAMES[6]).toBe("QuotaLimitApproachingPublisherNotificationMessage");
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(RECIPIENT_EMAIL_TPL, { ...NOTIFICATION_SCOPE, email: "a@b.com" })).toBe(
      `${RECIPIENT_EMAILS_PATH}/a%40b.com`
    );
    expect(buildPath(RECIPIENT_USER_TPL, USER_SCOPE)).toBe(RECIPIENT_USER_PATH);
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ApiManagementNotificationsClient", () => {
  test("listByService calls the collection endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [NOTIFICATION], nextLink: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByService(SCOPE);

    expect(result?.value?.[0]?.name).toBe("RequestPublisherNotificationMessage");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(NOTIFICATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("listByService forwards $top and $skip", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listByService({ ...SCOPE, top: 10, skip: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get returns the notification contract", async () => {
    const mock = makeFetch([jsonResponse(NOTIFICATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get(NOTIFICATION_SCOPE);

    expect(result?.properties?.title).toBe("Subscription requests (requiring approval)");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(NOTIFICATION_PATH);
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(NOTIFICATION)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { title: "Updated title", description: "Updated", recipients: { emails: [], users: [] } };
    const result = await client.createOrUpdate({ ...NOTIFICATION_SCOPE, body });

    expect(result?.name).toBe("RequestPublisherNotificationMessage");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(call?.headers.get("Content-Type")).toBe("application/json");
  });

  test("listRecipientEmails returns the recipient email collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECIPIENT_EMAIL] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRecipientEmails(NOTIFICATION_SCOPE);

    expect(result?.value?.[0]?.properties?.email).toBe("contoso@live.com");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(RECIPIENT_EMAILS_PATH);
  });

  test("deleteRecipientEmail accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteRecipientEmail(EMAIL_SCOPE);

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(new URL(call?.url ?? "").pathname).toBe(RECIPIENT_EMAIL_PATH);
  });

  test("getRecipientEmail issues a HEAD request and returns the ETag", async () => {
    const mock = makeFetch([emptyResponse(204, { ETag: '"etag-email"' })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRecipientEmail(EMAIL_SCOPE);

    expect(result.etag).toBe('"etag-email"');
    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(RECIPIENT_EMAIL_PATH);
  });

  test("createRecipientEmail PUTs the recipient email", async () => {
    const mock = makeFetch([jsonResponse(RECIPIENT_EMAIL, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createRecipientEmail(EMAIL_SCOPE);

    expect(result?.properties?.email).toBe("contoso@live.com");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("listRecipientUsers returns the recipient user collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECIPIENT_USER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRecipientUsers(NOTIFICATION_SCOPE);

    expect(result?.value?.[0]?.properties?.userId).toContain("/users/576823d0a40f7e74ec07d642");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(RECIPIENT_USERS_PATH);
  });

  test("deleteRecipientUser accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteRecipientUser(USER_SCOPE);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(RECIPIENT_USER_PATH);
  });

  test("getRecipientUser issues a HEAD request and returns the ETag", async () => {
    const mock = makeFetch([emptyResponse(204, { ETag: '"etag-user"' })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRecipientUser(USER_SCOPE);

    expect(result.etag).toBe('"etag-user"');
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("createRecipientUser PUTs the recipient user", async () => {
    const mock = makeFetch([jsonResponse(RECIPIENT_USER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createRecipientUser(USER_SCOPE);

    expect(result?.name).toBe("576823d0a40f7e74ec07d642");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [NOTIFICATION] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByService(SCOPE);

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listByService(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(NOTIFICATION_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByService(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByService({ ...SCOPE, subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a serviceName violating the OpenAPI pattern", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByService({ ...SCOPE, serviceName: "-bad-name-" })).rejects.toThrow(
      "serviceName does not match the required pattern"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unknown notificationName", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.get({ ...SCOPE, notificationName: "NotANotification" as NotificationName })
    ).rejects.toThrow("notificationName is not a known NotificationName value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a uid violating the OpenAPI pattern", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getRecipientUser({ ...NOTIFICATION_SCOPE, uid: "bad*id" })).rejects.toThrow(
      "uid does not match the required pattern"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence in x-test header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listByService(SCOPE)).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new ApiManagementNotificationsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listByService(SCOPE);

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/subid/");
  });
});

describe("MCP tool handlers", () => {
  test("apim_notifications_list_by_service handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [NOTIFICATION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_notifications_list_by_service");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...SCOPE, top: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("apim_notifications_create_or_update handler sends the notification body", async () => {
    const mock = makeFetch([jsonResponse(NOTIFICATION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_notifications_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...NOTIFICATION_SCOPE,
      body: { title: "New title", description: "Desc" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("New title");
  });

  test("apim_notification_recipient_emails_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_notification_recipient_emails_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(EMAIL_SCOPE);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("apim_notification_recipient_users_get handler returns the ETag", async () => {
    const mock = makeFetch([emptyResponse(204, { ETag: '"tool-etag"' })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_notification_recipient_users_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(USER_SCOPE);
    expect(result).toEqual({ etag: '"tool-etag"' });
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("apim_notification_recipient_users_create_or_update handler PUTs the user", async () => {
    const mock = makeFetch([jsonResponse(RECIPIENT_USER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_notification_recipient_users_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(USER_SCOPE);
    expect(result).toEqual(RECIPIENT_USER);
    expect(mock.calls[0]?.method).toBe("PUT");
  });
});

describe("Zod schemas", () => {
  test("NotificationListByServiceInput rejects unknown properties", () => {
    expect(NotificationListByServiceInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
  });

  test("NotificationListByServiceInput rejects an empty subscription id", () => {
    expect(NotificationListByServiceInput.safeParse({ ...SCOPE, subscriptionId: "" }).success).toBe(false);
  });

  test("NotificationListByServiceInput rejects a negative skip", () => {
    expect(NotificationListByServiceInput.safeParse({ ...SCOPE, skip: -1 }).success).toBe(false);
  });

  test("NotificationRecipientEmailListInput requires a known notification name", () => {
    expect(NotificationRecipientEmailListInput.safeParse({ ...SCOPE, notificationName: "BCC" }).success).toBe(true);
    expect(NotificationRecipientEmailListInput.safeParse({ ...SCOPE, notificationName: "Nope" }).success).toBe(false);
  });

  test("NotificationCreateOrUpdateInput validates the optional body", () => {
    expect(NotificationCreateOrUpdateInput.safeParse(NOTIFICATION_SCOPE).success).toBe(true);
    expect(NotificationCreateOrUpdateInput.safeParse({ ...NOTIFICATION_SCOPE, body: { title: "" } }).success).toBe(
      false
    );
    expect(
      NotificationCreateOrUpdateInput.safeParse({
        ...NOTIFICATION_SCOPE,
        body: { title: "Ok", recipients: { emails: ["a@b.com"], users: [] } },
      }).success
    ).toBe(true);
  });
});
