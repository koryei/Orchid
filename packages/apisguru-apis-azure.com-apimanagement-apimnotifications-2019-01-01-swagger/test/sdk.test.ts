import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NOTIFICATION_NAMES,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NotificationContract,
  type NotificationName,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const NOTIFICATION = "RequestPublisherNotificationMessage";
const EMAIL = "contoso@live.com";
const USER = "576823d0a40f7e74ec07d642";

const SERVICE_TPL =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS_TPL = `${SERVICE_TPL}/notifications`;
const NOTIFICATION_TPL = `${NOTIFICATIONS_TPL}/{notificationName}`;
const RECIPIENT_EMAILS_TPL = `${NOTIFICATION_TPL}/recipientEmails`;
const RECIPIENT_EMAIL_TPL = `${RECIPIENT_EMAILS_TPL}/{email}`;
const RECIPIENT_USERS_TPL = `${NOTIFICATION_TPL}/recipientUsers`;
const RECIPIENT_USER_TPL = `${RECIPIENT_USERS_TPL}/{userId}`;

const SERVICE_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const NOTIFICATIONS_PATH = `${SERVICE_ROOT}/notifications`;
const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/${NOTIFICATION}`;
const PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

const NOTIFICATION_CONTRACT: NotificationContract = {
  id: NOTIFICATION_PATH,
  name: NOTIFICATION,
  type: "Microsoft.ApiManagement/service/notifications",
  properties: {
    description: "The following email recipients and users will receive email notifications.",
    recipients: { emails: [`${NOTIFICATION_PATH}/recipientEmails/${EMAIL}`], users: [] },
    title: "Subscription requests (requiring approval)",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${NOTIFICATIONS_TPL}`,
      `GET ${NOTIFICATION_TPL}`,
      `PUT ${NOTIFICATION_TPL}`,
      `GET ${RECIPIENT_EMAILS_TPL}`,
      `DELETE ${RECIPIENT_EMAIL_TPL}`,
      `HEAD ${RECIPIENT_EMAIL_TPL}`,
      `PUT ${RECIPIENT_EMAIL_TPL}`,
      `GET ${RECIPIENT_USERS_TPL}`,
      `DELETE ${RECIPIENT_USER_TPL}`,
      `HEAD ${RECIPIENT_USER_TPL}`,
      `PUT ${RECIPIENT_USER_TPL}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Notification_ListByService",
      "Notification_Get",
      "Notification_CreateOrUpdate",
      "NotificationRecipientEmail_ListByNotification",
      "NotificationRecipientEmail_Delete",
      "NotificationRecipientEmail_CheckEntityExists",
      "NotificationRecipientEmail_CreateOrUpdate",
      "NotificationRecipientUser_ListByNotification",
      "NotificationRecipientUser_Delete",
      "NotificationRecipientUser_CheckEntityExists",
      "NotificationRecipientUser_CreateOrUpdate",
    ]);
  });

  test("exposes all seven notification names", () => {
    expect(NOTIFICATION_NAMES).toHaveLength(7);
    expect(NOTIFICATION_NAMES).toContain("BCC");
  });
});

describe("OrchidClient", () => {
  test("listNotifications hits the notifications collection with api-version and paging", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nextLink: "https://next", value: [NOTIFICATION_CONTRACT] })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listNotifications({ ...PARAMS, top: 10, skip: 5 });
    expect(result.value?.[0]?.name).toBe(NOTIFICATION);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(NOTIFICATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getNotification returns the entity and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(NOTIFICATION_CONTRACT));
    const client = createClient({ fetch });
    const result = await client.getNotification(
      { ...PARAMS, notificationName: NOTIFICATION },
      { apiVersion: "2020-01-01" }
    );
    expect(result.properties?.title).toBe("Subscription requests (requiring approval)");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(NOTIFICATION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("createOrUpdateNotification PUTs with If-Match when supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(NOTIFICATION_CONTRACT));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateNotification({
      ...PARAMS,
      notificationName: NOTIFICATION,
      ifMatch: "*",
    });
    expect(result.id).toBe(NOTIFICATION_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("listNotificationRecipientEmails returns the paged collection", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nextLink: "", value: [{ name: EMAIL, properties: { email: EMAIL } }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.listNotificationRecipientEmails({
      ...PARAMS,
      notificationName: NOTIFICATION,
    });
    expect(result.value?.[0]?.properties?.email).toBe(EMAIL);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NOTIFICATION_PATH}/recipientEmails`);
  });

  test("deleteNotificationRecipientEmail returns the status of the empty response", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteNotificationRecipientEmail({
      ...PARAMS,
      notificationName: NOTIFICATION,
      email: EMAIL,
    });
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${NOTIFICATION_PATH}/recipientEmails/${encodeURIComponent(EMAIL)}`
    );
  });

  test("checkNotificationRecipientEmailExists issues a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => empty(204, { ETag: 'W/"etag-1"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkNotificationRecipientEmailExists({
      ...PARAMS,
      notificationName: NOTIFICATION,
      email: EMAIL,
    });
    expect(result.exists).toBe(true);
    expect(result.etag).toBe('W/"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("checkNotificationRecipientUserExists reports 404 as not existing", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.checkNotificationRecipientUserExists({
      ...PARAMS,
      notificationName: NOTIFICATION,
      userId: USER,
    });
    expect(result).toEqual({ exists: false, etag: null });
  });

  test("createOrUpdateNotificationRecipientEmail returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: EMAIL, properties: { email: EMAIL } }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateNotificationRecipientEmail({
      ...PARAMS,
      notificationName: NOTIFICATION,
      email: EMAIL,
    });
    expect(result.properties?.email).toBe(EMAIL);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("recipient user operations target the recipientUsers path", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new OrchidClient({ fetch });
    await client.deleteNotificationRecipientUser({
      ...PARAMS,
      notificationName: NOTIFICATION,
      userId: USER,
    });
    await client.listNotificationRecipientUsers({ ...PARAMS, notificationName: NOTIFICATION });
    await client.createOrUpdateNotificationRecipientUser({
      ...PARAMS,
      notificationName: NOTIFICATION,
      userId: USER,
    });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "GET", "PUT"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NOTIFICATION_PATH}/recipientUsers/${USER}`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NOTIFICATION_PATH}/recipientUsers`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listNotifications(PARAMS);
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNotifications(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listNotifications(PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listNotifications(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and invalid identifiers", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getNotification({
        ...PARAMS,
        resourceGroupName: "../other",
        notificationName: NOTIFICATION,
      })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(
      client.deleteNotificationRecipientEmail({
        ...PARAMS,
        notificationName: NOTIFICATION,
        email: "bad/email",
      })
    ).rejects.toThrow("Invalid email");
    await expect(
      client.getNotification({ ...PARAMS, serviceName: "-bad-", notificationName: NOTIFICATION })
    ).rejects.toThrow("Invalid serviceName");
    await expect(
      client.getNotification({
        ...PARAMS,
        notificationName: "UnknownNotification" as NotificationName,
      })
    ).rejects.toThrow("Invalid notificationName");
    await expect(
      client.deleteNotificationRecipientUser({
        ...PARAMS,
        notificationName: NOTIFICATION,
        userId: "x".repeat(81),
      })
    ).rejects.toThrow("Invalid userId");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listNotifications(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listNotifications(PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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
    expect(MCP_TOOLS).toHaveLength(11);
  });

  test("every tool handler executes its SDK call", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/notifications") || url.pathname.includes("recipient")
        ? json({ value: [] })
        : json(NOTIFICATION_CONTRACT)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const service = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
    const notification = { ...service, notificationName: NOTIFICATION };
    const email = { ...notification, email: EMAIL };
    const user = { ...notification, userId: USER };
    const inputs: Record<string, unknown> = {
      api_management_list_notifications: service,
      api_management_get_notification: notification,
      api_management_create_or_update_notification: notification,
      api_management_list_notification_recipient_emails: notification,
      api_management_delete_notification_recipient_email: email,
      api_management_check_notification_recipient_email_exists: email,
      api_management_create_or_update_notification_recipient_email: email,
      api_management_list_notification_recipient_users: notification,
      api_management_delete_notification_recipient_user: user,
      api_management_check_notification_recipient_user_exists: user,
      api_management_create_or_update_notification_recipient_user: user,
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(11);
    expect(calls.map((call) => call.method).sort()).toEqual([
      "DELETE",
      "DELETE",
      "GET",
      "GET",
      "GET",
      "GET",
      "HEAD",
      "HEAD",
      "PUT",
      "PUT",
      "PUT",
    ]);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(NOTIFICATION_CONTRACT)).fetch })
    );
    const invalid = await server.callTool("api_management_get_notification", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-apimanagement-apimnotifications-2019-01-01-swagger"
    );
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_get_notification", {
      ...PARAMS,
      notificationName: NOTIFICATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
