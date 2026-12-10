import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NotificationContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SERVICE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const NOTIFICATION_TEMPLATE = `${SERVICE_TEMPLATE}/notifications/{notificationName}`;
const RECIPIENT_EMAIL_TEMPLATE = `${NOTIFICATION_TEMPLATE}/recipientEmails/{email}`;
const RECIPIENT_USER_TEMPLATE = `${NOTIFICATION_TEMPLATE}/recipientUsers/{uid}`;

const NOTIFICATION_NAME = "RequestPublisherNotificationMessage";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/notifications`,
      `GET ${NOTIFICATION_TEMPLATE}`,
      `PUT ${NOTIFICATION_TEMPLATE}`,
      `GET ${NOTIFICATION_TEMPLATE}/recipientEmails`,
      `DELETE ${RECIPIENT_EMAIL_TEMPLATE}`,
      `HEAD ${RECIPIENT_EMAIL_TEMPLATE}`,
      `PUT ${RECIPIENT_EMAIL_TEMPLATE}`,
      `GET ${NOTIFICATION_TEMPLATE}/recipientUsers`,
      `DELETE ${RECIPIENT_USER_TEMPLATE}`,
      `HEAD ${RECIPIENT_USER_TEMPLATE}`,
      `PUT ${RECIPIENT_USER_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("notificationsList decodes the collection and forwards paging", async () => {
    const payload = { nextLink: "", value: [{ name: NOTIFICATION_NAME }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.notificationsList({ ...SERVICE, top: 10, skip: 5 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/notifications`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("notificationGet encodes path parameters and uses the client subscription id", async () => {
    const payload: NotificationContract = {
      name: NOTIFICATION_NAME,
      properties: { title: "Subscription requests (requiring approval)" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: "subid", accessToken: "token-value" });
    const result = await client.notificationGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      notificationName: "BCC",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/notifications/BCC`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("notificationCreateOrUpdate sends the JSON body and optional If-Match header", async () => {
    const body = {
      properties: { title: "New subscriptions", recipients: { emails: ["a@b.c"] } },
    };
    const { fetch, calls } = mockFetch(() => json({ name: NOTIFICATION_NAME, ...body }, 200));
    const client = new OrchidClient({ fetch });
    await client.notificationCreateOrUpdate({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      body,
      ifMatch: "*",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("recipientEmailList and recipientUserList hit the nested collection paths", async () => {
    const emails = { value: [{ name: "contoso@live.com" }] };
    const users = { value: [{ name: "576823d0a40f7e74ec07d642" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? emails : users));
    const client = new OrchidClient({ fetch });
    const emailResult = await client.recipientEmailList({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
    });
    const userResult = await client.recipientUserList({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
    });
    expect(emailResult).toEqual(emails);
    expect(userResult).toEqual(users);
    const firstUrl = new URL(calls[0]?.url ?? "");
    const secondUrl = new URL(calls[1]?.url ?? "");
    expect(firstUrl.pathname).toBe(
      `${SERVICE_PATH}/notifications/${NOTIFICATION_NAME}/recipientEmails`
    );
    expect(secondUrl.pathname).toBe(
      `${SERVICE_PATH}/notifications/${NOTIFICATION_NAME}/recipientUsers`
    );
  });

  test("recipient mutation methods tolerate empty responses and encode identifiers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.recipientEmailDelete({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      email: "contoso@live.com",
    });
    await client.recipientUserDelete({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      uid: "576823d0a40f7e74ec07d642",
    });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    const firstUrl = new URL(calls[0]?.url ?? "");
    expect(firstUrl.pathname).toBe(
      `${SERVICE_PATH}/notifications/${NOTIFICATION_NAME}/recipientEmails/contoso%40live.com`
    );
    const secondUrl = new URL(calls[1]?.url ?? "");
    expect(secondUrl.pathname).toBe(
      `${SERVICE_PATH}/notifications/${NOTIFICATION_NAME}/recipientUsers/576823d0a40f7e74ec07d642`
    );
  });

  test("recipient create-or-update returns the created contracts", async () => {
    const emailPayload = { name: "foobar@live.com", properties: { email: "foobar@live.com" } };
    const userPayload = { name: "576823d0a40f7e74ec07d642", properties: { userId: "/users/1" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      json(call === 1 ? emailPayload : userPayload, 201)
    );
    const client = new OrchidClient({ fetch });
    const createdEmail = await client.recipientEmailCreateOrUpdate({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      email: "foobar@live.com",
    });
    const createdUser = await client.recipientUserCreateOrUpdate({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      uid: "576823d0a40f7e74ec07d642",
    });
    expect(createdEmail).toEqual(emailPayload);
    expect(createdUser).toEqual(userPayload);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT"]);
  });

  test("recipient existence checks map HEAD status to booleans", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json({ message: "not found" }, 404)
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const subscribedEmail = await client.recipientEmailCheck({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      email: "contoso@live.com",
    });
    const missingUser = await client.recipientUserCheck({
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      uid: "576823d0a40f7e74ec07d642",
    });
    expect(subscribedEmail).toBe(true);
    expect(missingUser).toBe(false);
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "HEAD"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.notificationsList(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.notificationsList(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.notificationsList(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.notificationsList(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/notifications")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/notifications", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
    expect(() =>
      httpClient.notificationsList({ resourceGroupName: "rg1", serviceName: "svc" })
    ).toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(client.notificationsList(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.notificationsList(SERVICE, { signal: controller.signal })).rejects.toThrow(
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
  });

  test("notification_list_by_service handler executes the SDK call", async () => {
    const payload = { value: [{ name: NOTIFICATION_NAME }] };
    const { fetch } = mockFetch(() => json(payload));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "notification_list_by_service"
    );
    if (!tool) {
      throw new Error("notification_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("notification_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("notification_get", { notificationName: "BCC" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("notification_get", {
      ...SERVICE,
      notificationName: "BCC",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("notification_create_or_update handler returns the updated entity", async () => {
    const payload: NotificationContract = {
      name: NOTIFICATION_NAME,
      properties: { title: "New subscriptions" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_create_or_update", {
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      ifMatch: "*",
      body: { properties: { title: "New subscriptions" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("mutating recipient handlers return acknowledgements", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deletedEmail = await server.callTool("notification_recipient_email_delete", {
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      email: "contoso@live.com",
    });
    expect(deletedEmail.isError).toBeUndefined();
    expect(deletedEmail.content[0]?.text).toBe("deleted");
    const deletedUser = await server.callTool("notification_recipient_user_delete", {
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      uid: "576823d0a40f7e74ec07d642",
    });
    expect(deletedUser.isError).toBeUndefined();
    expect(deletedUser.content[0]?.text).toBe("deleted");
  });

  test("recipient check handlers return the subscription state", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const emailResult = await server.callTool("notification_recipient_email_check", {
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      email: "contoso@live.com",
    });
    expect(emailResult.isError).toBeUndefined();
    expect(emailResult.content[0]?.text).toBe(JSON.stringify({ subscribed: true }));
    const userResult = await server.callTool("notification_recipient_user_check", {
      ...SERVICE,
      notificationName: NOTIFICATION_NAME,
      uid: "576823d0a40f7e74ec07d642",
    });
    expect(userResult.isError).toBeUndefined();
    expect(userResult.content[0]?.text).toBe(JSON.stringify({ subscribed: true }));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
