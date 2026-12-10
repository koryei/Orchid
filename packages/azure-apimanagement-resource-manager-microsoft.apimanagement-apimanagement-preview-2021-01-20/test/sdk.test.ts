import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NOTIFICATION_NAMES,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  EMAIL,
  ERROR_BODY,
  NOTIFICATION,
  NOTIFICATION_NAME,
  NOTIFICATION_PAGE,
  NOTIFICATION_PATH,
  NOTIFICATIONS_PATH,
  RECIPIENT_EMAIL,
  RECIPIENT_EMAIL_PATH,
  RECIPIENT_EMAIL_PAGE,
  RECIPIENT_EMAILS_PATH,
  RECIPIENT_USER,
  RECIPIENT_USER_PATH,
  RECIPIENT_USER_PAGE,
  RECIPIENT_USERS_PATH,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
  USER_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url, method: init?.method ?? "GET", headers });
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

function decodedPath(url: URL): string {
  return decodeURIComponent(url.pathname);
}

const SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;
const NOTIFICATION_SCOPE = { ...SCOPE, notificationName: NOTIFICATION_NAME } as const;
const NOTIFICATIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications";
const NOTIFICATION_TEMPLATE = `${NOTIFICATIONS_TEMPLATE}/{notificationName}`;
const RECIPIENT_USER_TEMPLATE = `${NOTIFICATION_TEMPLATE}/recipientUsers/{userId}`;
const RECIPIENT_EMAIL_TEMPLATE = `${NOTIFICATION_TEMPLATE}/recipientEmails/{email}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
    expect(keys).toContain(`GET ${NOTIFICATIONS_TEMPLATE}`);
    expect(keys).toContain(`PUT ${RECIPIENT_USER_TEMPLATE}`);
    expect(keys.filter((key) => key.endsWith(RECIPIENT_EMAIL_TEMPLATE))).toEqual([
      `HEAD ${RECIPIENT_EMAIL_TEMPLATE}`,
      `PUT ${RECIPIENT_EMAIL_TEMPLATE}`,
      `DELETE ${RECIPIENT_EMAIL_TEMPLATE}`,
    ]);
  });
});

describe("OrchidClient notification operations", () => {
  test("notificationListByService sends $top/$skip, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(NOTIFICATION_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.notificationListByService({ ...SCOPE, top: 10, skip: 2 });
    expect(result).toEqual(NOTIFICATION_PAGE);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(NOTIFICATIONS_PATH);
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("2");
    expect(call?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("notificationGet and notificationCreateOrUpdate hit the notification path with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(NOTIFICATION));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    const got = await client.notificationGet(NOTIFICATION_SCOPE);
    expect(got.name).toBe(NOTIFICATION_NAME);
    const updated = await client.notificationCreateOrUpdate(NOTIFICATION_SCOPE, "W/\"etag-1\"");
    expect(updated.properties?.title).toBe(NOTIFICATION.properties?.title);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT"]);
    expect(calls[0]?.url.pathname).toBe(NOTIFICATION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("custom-version");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[1]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
  });
});

describe("OrchidClient recipient user operations", () => {
  test("list, create, check existence and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 404 });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json(RECIPIENT_USER, 200);
      }
      return json(RECIPIENT_USER_PAGE);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...NOTIFICATION_SCOPE, userId: USER_ID } as const;
    expect(await client.notificationRecipientUserListByNotification(NOTIFICATION_SCOPE)).toEqual(
      RECIPIENT_USER_PAGE
    );
    expect(await client.notificationRecipientUserCreateOrUpdate(params)).toEqual(RECIPIENT_USER);
    expect(await client.notificationRecipientUserCheckEntityExists(params)).toBe(false);
    expect(await client.notificationRecipientUserDelete(params)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
    expect(decodedPath(calls[0]!.url)).toBe(RECIPIENT_USERS_PATH);
    expect(calls.slice(1).every((call) => decodedPath(call.url) === RECIPIENT_USER_PATH)).toBe(true);
  });
});

describe("OrchidClient recipient email operations", () => {
  test("list, create, check existence and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(RECIPIENT_EMAIL, 201);
      }
      return json(RECIPIENT_EMAIL_PAGE);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...NOTIFICATION_SCOPE, email: EMAIL } as const;
    expect(await client.notificationRecipientEmailListByNotification(NOTIFICATION_SCOPE)).toEqual(
      RECIPIENT_EMAIL_PAGE
    );
    expect(await client.notificationRecipientEmailCreateOrUpdate(params)).toEqual(RECIPIENT_EMAIL);
    expect(await client.notificationRecipientEmailCheckEntityExists(params)).toBe(true);
    expect(await client.notificationRecipientEmailDelete(params)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
    expect(decodedPath(calls[0]!.url)).toBe(RECIPIENT_EMAILS_PATH);
    expect(calls.slice(1).every((call) => decodedPath(call.url) === RECIPIENT_EMAIL_PATH)).toBe(true);
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 with Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ERROR_BODY, 429, { "Retry-After": "0" }) : json(NOTIFICATION_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.notificationListByService(SCOPE)).resolves.toEqual(NOTIFICATION_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for 503 after exhausting retries and never retries 404", async () => {
    const unavailable = mockFetch(() => json(ERROR_BODY, 503));
    const retrying = new OrchidClient({ fetch: unavailable.fetch, baseDelayMs: 1, maxRetries: 1 });
    const failure = await retrying.notificationGet(NOTIFICATION_SCOPE).catch((error: unknown) => error);
    expect(failure instanceof ApiError).toBe(true);
    if (failure instanceof ApiError) {
      expect(failure.status).toBe(503);
      expect(failure.body).toEqual(ERROR_BODY);
    }
    expect(unavailable.calls).toHaveLength(2);

    const missing = mockFetch(() => json(ERROR_BODY, 404));
    const client = new OrchidClient({ fetch: missing.fetch, maxRetries: 3 });
    await expect(client.notificationGet(NOTIFICATION_SCOPE)).rejects.toThrow("HTTP 404");
    expect(missing.calls).toHaveLength(1);
  });

  test("rejects malformed JSON payloads on success", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.notificationGet(NOTIFICATION_SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("builds same-origin URLs and blocks traversal, missing params, bad protocols and CRLF", async () => {
    const client = new OrchidClient();
    expect(client.buildUrl(NOTIFICATION_TEMPLATE, NOTIFICATION_SCOPE).pathname).toBe(NOTIFICATION_PATH);
    expect(() =>
      client.buildUrl(NOTIFICATION_TEMPLATE, { ...NOTIFICATION_SCOPE, resourceGroupName: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(NOTIFICATION_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(NOTIFICATION_TEMPLATE, NOTIFICATION_SCOPE)
    ).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(NOTIFICATION));
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(crlf.notificationGet(NOTIFICATION_SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("honours an injected fetch and resolves lazy access tokens per request", async () => {
    const { fetch, calls } = mockFetch(() => json(NOTIFICATION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.notificationGet(NOTIFICATION_SCOPE);
    await client.notificationGet(NOTIFICATION_SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("notification tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch(() => json(NOTIFICATION_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_list_by_service", { ...SCOPE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NOTIFICATION_PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("recipient user tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD" ? new Response(null, { status: 204 }) : json(RECIPIENT_USER, 200)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const upsert = tools.find((entry) => entry.name === "notification_recipient_user_create_or_update");
    const exists = tools.find((entry) => entry.name === "notification_recipient_user_check_entity_exists");
    if (!upsert || !exists) {
      throw new Error("recipient user tools missing");
    }
    const created = await upsert.handler({ ...NOTIFICATION_SCOPE, userId: USER_ID });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe(JSON.stringify(RECIPIENT_USER));
    const checked = await exists.handler({ ...NOTIFICATION_SCOPE, userId: USER_ID });
    expect(checked.content[0]?.text).toBe("true");
    expect(calls).toHaveLength(2);
  });

  test("validates input, reports HTTP failures and rejects unknown tools", async () => {
    const { fetch } = mockFetch(() => json(ERROR_BODY, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("notification_get", { ...SCOPE, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("notification_get", NOTIFICATION_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-20"
    );
    expect(NOTIFICATION_NAMES).toContain(NOTIFICATION_NAME);
  });
});
