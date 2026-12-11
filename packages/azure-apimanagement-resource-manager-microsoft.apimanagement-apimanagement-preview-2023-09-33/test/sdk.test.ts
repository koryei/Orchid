import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE_NAME = "apim-orchid";
const NOTIFICATION_NAME = "RequestPublisherNotificationMessage";
const MISSING_NAME = "unknown-notification";
const USER_ID = "user-1";
const EMAIL = "dev@example.test";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly search: URLSearchParams;
  readonly headers: Headers;
}

const calls: Recorded[] = [];
const users = new Set<string>();
const emails = new Set<string>();
let throttled = 0;

const SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;
const NOTIFICATION_SCOPE = { ...SCOPE, notificationName: NOTIFICATION_NAME } as const;

const NOTIFICATION = {
  id: `/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/notifications/${NOTIFICATION_NAME}`,
  name: NOTIFICATION_NAME,
  type: "Microsoft.ApiManagement/service/notifications",
  properties: { title: "Request publisher notification message", description: "Publisher notification" },
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function methodNotAllowed(): Response {
  return json({ error: { code: "MethodNotAllowed", message: "method not allowed" } }, 405);
}

function notFound(): Response {
  return json({ error: { code: "NotFound", message: "entity does not exist" } }, 404);
}

function route(url: URL, method: string): Response {
  const segments = url.pathname.split("/").filter((segment) => segment.length > 0).map((s) => decodeURIComponent(s));
  const notifIndex = segments.indexOf("notifications");
  if (notifIndex < 0) {
    return notFound();
  }
  const rest = segments.slice(notifIndex + 1);
  if (rest.length === 0) {
    return method === "GET" ? json({ value: [NOTIFICATION], count: 1 }) : methodNotAllowed();
  }
  const notificationName = rest[0] ?? "";
  if (notificationName === MISSING_NAME) {
    return notFound();
  }
  if (rest.length === 1) {
    return method === "GET" || method === "PUT" ? json({ ...NOTIFICATION, name: notificationName }) : methodNotAllowed();
  }
  const collection = rest[1];
  const itemId = rest[2];
  if (collection !== "recipientUsers" && collection !== "recipientEmails") {
    return notFound();
  }
  const store = collection === "recipientUsers" ? users : emails;
  const key = collection === "recipientUsers" ? "userId" : "email";
  if (itemId === undefined) {
    const value = [...store].map((entry) => ({ name: entry, properties: { [key]: entry } }));
    return method === "GET" ? json({ value, count: value.length }) : methodNotAllowed();
  }
  if (method === "HEAD") {
    return store.has(itemId) ? new Response(null, { status: 204 }) : new Response(null, { status: 404 });
  }
  if (method === "PUT") {
    const created = !store.has(itemId);
    store.add(itemId);
    return json({ name: itemId, properties: { [key]: itemId } }, created ? 201 : 200);
  }
  if (method === "DELETE") {
    store.delete(itemId);
    return new Response(null, { status: 204 });
  }
  return methodNotAllowed();
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const method = request.method.toUpperCase();
      calls.push({ method, path: decodeURIComponent(url.pathname), search: url.searchParams, headers: request.headers });
      if (throttled > 0) {
        throttled -= 1;
        return json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, { "Retry-After": "0" });
      }
      return route(url, method);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  calls.length = 0;
  users.clear();
  emails.clear();
  throttled = 0;
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
    expect(keys.filter((key) => key.startsWith("HEAD ")).length).toBe(2);
    expect(keys.filter((key) => key.startsWith("DELETE ")).length).toBe(2);
  });
});

describe("OrchidClient over a local mock HTTP server", () => {
  test("notificationListByService sends $top/$skip, api-version and bearer auth", async () => {
    const client = new OrchidClient({ baseUrl, accessToken: "token-123" });
    const page = await client.notificationListByService({ ...SCOPE, top: 10, skip: 2 });
    expect(page.value?.length).toBe(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.path.endsWith(`/service/${SERVICE_NAME}/notifications`)).toBe(true);
    expect(call?.search.get("$top")).toBe("10");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("notificationGet and notificationCreateOrUpdate hit the notification path with If-Match", async () => {
    const client = createClient({ baseUrl, apiVersion: "custom-version" });
    const got = await client.notificationGet(NOTIFICATION_SCOPE);
    expect(got.name).toBe(NOTIFICATION_NAME);
    const updated = await client.notificationCreateOrUpdate(NOTIFICATION_SCOPE, 'W/"etag-1"');
    expect(updated.properties?.title).toBe(NOTIFICATION.properties.title);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT"]);
    expect(calls[0]?.path).toBe(calls[1]?.path);
    expect(calls[0]?.path.endsWith(`/notifications/${NOTIFICATION_NAME}`)).toBe(true);
    expect(calls[0]?.search.get("api-version")).toBe("custom-version");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[1]?.headers.get("If-Match")).toBe('W/"etag-1"');
  });

  test("recipient user operations are stateful: list, create, check, delete", async () => {
    const client = new OrchidClient({ baseUrl });
    const params = { ...NOTIFICATION_SCOPE, userId: USER_ID } as const;
    expect(await client.notificationRecipientUserListByNotification(NOTIFICATION_SCOPE)).toEqual({ value: [], count: 0 });
    const created = await client.notificationRecipientUserCreateOrUpdate(params);
    expect(created.properties?.userId).toBe(USER_ID);
    expect(await client.notificationRecipientUserCheckEntityExists(params)).toBe(true);
    expect((await client.notificationRecipientUserListByNotification(NOTIFICATION_SCOPE)).value?.length).toBe(1);
    expect(await client.notificationRecipientUserDelete(params)).toBeUndefined();
    expect(await client.notificationRecipientUserCheckEntityExists(params)).toBe(false);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "GET", "DELETE", "HEAD"]);
    expect(calls[1]?.path.endsWith(`/recipientUsers/${USER_ID}`)).toBe(true);
  });

  test("recipient email operations are stateful: list, create, check, delete", async () => {
    const client = new OrchidClient({ baseUrl });
    const params = { ...NOTIFICATION_SCOPE, email: EMAIL } as const;
    expect(await client.notificationRecipientEmailListByNotification(NOTIFICATION_SCOPE)).toEqual({
      value: [],
      count: 0,
    });
    const created = await client.notificationRecipientEmailCreateOrUpdate(params);
    expect(created.properties?.email).toBe(EMAIL);
    expect(await client.notificationRecipientEmailCheckEntityExists(params)).toBe(true);
    expect(await client.notificationRecipientEmailDelete(params)).toBeUndefined();
    expect(await client.notificationRecipientEmailCheckEntityExists(params)).toBe(false);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE", "HEAD"]);
    expect(calls[3]?.path.endsWith(`/recipientEmails/${EMAIL}`)).toBe(true);
  });

  test("retries 429 responses then succeeds", async () => {
    throttled = 1;
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.notificationListByService(SCOPE);
    expect(page.value?.length).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for 404 without retrying", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    const failure = await client
      .notificationGet({ ...NOTIFICATION_SCOPE, notificationName: MISSING_NAME })
      .catch((error: unknown) => error);
    expect(failure instanceof ApiError).toBe(true);
    if (failure instanceof ApiError) {
      expect(failure.status).toBe(404);
    }
    expect(calls).toHaveLength(1);
  });

  test("builds same-origin URLs and blocks traversal, missing params and bad protocols", () => {
    const client = new OrchidClient({ baseUrl });
    const template = SDK_ENDPOINTS[0]?.path ?? "";
    expect(client.buildUrl(template, SCOPE).origin).toBe(baseUrl);
    expect(() => client.buildUrl(template, { ...SCOPE, resourceGroupName: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(template, { subscriptionId: SUB_ID })).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(template, SCOPE)).toThrow(
      "Unsupported protocol"
    );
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

  test("tool handlers execute real SDK calls against the mock server", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const listed = await mcp.callTool("notification_list_by_service", { ...SCOPE, top: 5 });
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toContain(NOTIFICATION_NAME);
    expect(calls[0]?.search.get("$top")).toBe("5");

    const created = await mcp.callTool("notification_recipient_user_create_or_update", {
      ...NOTIFICATION_SCOPE,
      userId: USER_ID,
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toContain(USER_ID);

    const exists = await mcp.callTool("notification_recipient_user_check_entity_exists", {
      ...NOTIFICATION_SCOPE,
      userId: USER_ID,
    });
    expect(exists.content[0]?.text).toBe("true");
  });

  test("validates input, reports HTTP failures and rejects unknown tools", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const invalid = await mcp.callTool("notification_get", { ...SCOPE, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const failure = await mcp.callTool("notification_get", { ...NOTIFICATION_SCOPE, notificationName: MISSING_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
