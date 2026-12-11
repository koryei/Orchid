import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  NOTIFICATIONS_PATH,
  createClient,
  type ClientOptions,
  type ServiceScope,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: Recorded[] = [];
const throttled: number[] = [];
let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";

const SERVICE = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const NOTIFICATION = `${SERVICE}/notifications/RequestPublisherNotificationMessage`;
const RECIPIENT_EMAIL = `${NOTIFICATION}/recipientEmails/bounce@example.com`;
const RECIPIENT_USER = `${NOTIFICATION}/recipientUsers/user-1`;

beforeAll(() => {
  const started = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const path = decodeURIComponent(url.pathname);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path,
        query: url.searchParams,
        headers: request.headers,
        body,
      });

      if (path.includes("/service/apim-throttle/")) {
        throttled.push(1);
        if (throttled.length < 3) {
          return Response.json({ message: "slow down" }, { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ value: [], count: 0 });
      }
      if (path.includes("/service/apim-broken/")) {
        return new Response("{not-json", { status: 200 });
      }
      if (path.includes("/service/apim-boom/")) {
        return Response.json({ error: { message: "nope" } }, { status: 400 });
      }
      if (path === RECIPIENT_EMAIL && request.method === "HEAD") {
        return new Response(null, { status: 404 });
      }
      if (path === RECIPIENT_EMAIL && request.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (path === RECIPIENT_EMAIL) {
        return Response.json({ id: RECIPIENT_EMAIL, email: "bounce@example.com" });
      }
      if (path.endsWith("/recipientEmails")) {
        return Response.json({ value: [{ email: "ops@example.com" }], count: 1 });
      }
      if (path === RECIPIENT_USER && request.method === "HEAD") {
        return new Response(null, { status: 204 });
      }
      if (path === RECIPIENT_USER && request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (path === RECIPIENT_USER) {
        return Response.json({ id: RECIPIENT_USER, userId: "user-1" }, { status: 201 });
      }
      if (path.endsWith("/recipientUsers")) {
        return Response.json({ value: [{ userId: "user-1" }], count: 1 });
      }
      if (path.endsWith("/notifications")) {
        return Response.json({ value: [{ name: "RequestPublisherNotificationMessage" }], count: 1 });
      }
      if (path.includes("/notifications/")) {
        if (request.method === "PUT") {
          return Response.json({ name: "RequestPublisherNotificationMessage", properties: {} });
        }
        return Response.json({ name: "RequestPublisherNotificationMessage", properties: { title: "Request" } });
      }
      return Response.json({ message: "unmatched" }, { status: 500 });
    },
  });
  server = started;
  baseUrl = `http://127.0.0.1:${started.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function client(extra: ClientOptions = {}): OrchidClient {
  return createClient({ baseUrl, accessToken: "token-abc", maxRetries: 0, ...extra });
}

const scope: ServiceScope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const notification = { ...scope, notificationName: "RequestPublisherNotificationMessage" };

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(`GET ${NOTIFICATIONS_PATH}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("lists notifications with paging and api-version", async () => {
    recorded.length = 0;
    const result = await client().listNotifications(scope, { top: 5, skip: 10 });
    expect(result.count).toBe(1);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe(`${SERVICE}/notifications`);
    expect(call?.query.get("top")).toBe("5");
    expect(call?.query.get("skip")).toBe("10");
    expect(call?.query.get("api-version")).toBe("2023-05-01-preview");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("gets and updates a notification, sending If-Match and a JSON body", async () => {
    recorded.length = 0;
    const fetched = await client().getNotification(notification);
    expect(fetched.name).toBe("RequestPublisherNotificationMessage");
    const updated = await client().createOrUpdateNotification(
      notification,
      { properties: { title: "Request" } },
      { ifMatch: "*" }
    );
    expect(updated.name).toBe("RequestPublisherNotificationMessage");
    const put = recorded[1];
    expect(put?.method).toBe("PUT");
    expect(put?.path).toBe(NOTIFICATION);
    expect(put?.headers.get("If-Match")).toBe("*");
    expect(put?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(put?.body ?? "{}")).toEqual({ properties: { title: "Request" } });
  });

  test("handles recipient user existence, add, list and remove", async () => {
    const api = client();
    const userScope = { ...notification, userId: "user-1" };
    await expect(api.checkNotificationRecipientUserExists(userScope)).resolves.toBe(true);
    const added = await api.addNotificationRecipientUser(userScope);
    expect(added.userId).toBe("user-1");
    const list = await api.listNotificationRecipientUsers(notification);
    expect(list.value?.[0]?.userId).toBe("user-1");
    await expect(api.removeNotificationRecipientUser(userScope)).resolves.toBe(204);
  });

  test("handles recipient email existence, add, list and remove", async () => {
    const api = client();
    const emailScope = { ...notification, email: "bounce@example.com" };
    await expect(api.checkNotificationRecipientEmailExists(emailScope)).resolves.toBe(false);
    const added = await api.addNotificationRecipientEmail(emailScope);
    expect(added.email).toBe("bounce@example.com");
    const list = await api.listNotificationRecipientEmails(notification);
    expect(list.value?.[0]?.email).toBe("ops@example.com");
    await expect(api.removeNotificationRecipientEmail(emailScope)).resolves.toBe(200);
  });

  test("retries a 429 response honouring Retry-After", async () => {
    throttled.length = 0;
    const api = createClient({ baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const result = await api.listNotifications({ ...scope, serviceName: "apim-throttle" });
    expect(result.count).toBe(0);
    expect(throttled.length).toBeGreaterThanOrEqual(3);
  });

  test("rejects malformed JSON and non-retryable HTTP errors", async () => {
    const api = client();
    await expect(api.listNotifications({ ...scope, serviceName: "apim-broken" })).rejects.toThrow(
      "Malformed JSON response"
    );
    const error = await api.listNotifications({ ...scope, serviceName: "apim-boom" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
  });

  test("blocks SSRF, CRLF header injection and missing path parameters", async () => {
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => client().expand("/a/{missing}", {})).toThrow("Missing path parameter: missing");
    const injected = client({ headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.getNotification(notification)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("callTool runs the notification list handler", async () => {
    const serverRef = createMcpServer(client());
    const result = await serverRef.callTool("notification_list_by_service", { ...scope, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("RequestPublisherNotificationMessage");
    expect(serverRef.listTools()).toHaveLength(11);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const tools = createMcpTools(client());
    const check = tools.find((tool) => tool.name === "notification_recipient_email_check");
    if (!check) {
      throw new Error("recipient email check tool missing");
    }
    const missing = await createMcpServer(client()).callTool("notification_recipient_email_check", {
      ...notification,
    });
    expect(missing.isError).toBe(true);
    const ok = await check.handler({ ...notification, email: "any@example.com" });
    expect(ok.isError).toBeUndefined();
    const failure = await createMcpServer(client({ baseUrl })).callTool("notification_get", {
      ...notification,
      serviceName: "apim-boom",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    const unknown = await createMcpServer(client()).callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
