import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./traversal.tmp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SERVICE = "apim-orchid";
const NOTIFICATION = "RequestPublisherNotificationMessage";

const SCOPE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATION_TEMPLATE = `${SCOPE_TEMPLATE}/notifications/{notificationName}`;
const SCOPE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;

const BASE = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SCOPE_TEMPLATE}/notifications`,
      `GET ${NOTIFICATION_TEMPLATE}`,
      `PUT ${NOTIFICATION_TEMPLATE}`,
      `GET ${NOTIFICATION_TEMPLATE}/recipientUsers`,
      `HEAD ${NOTIFICATION_TEMPLATE}/recipientUsers/{userId}`,
      `PUT ${NOTIFICATION_TEMPLATE}/recipientUsers/{userId}`,
      `DELETE ${NOTIFICATION_TEMPLATE}/recipientUsers/{userId}`,
      `GET ${NOTIFICATION_TEMPLATE}/recipientEmails`,
      `HEAD ${NOTIFICATION_TEMPLATE}/recipientEmails/{email}`,
      `PUT ${NOTIFICATION_TEMPLATE}/recipientEmails/{email}`,
      `DELETE ${NOTIFICATION_TEMPLATE}/recipientEmails/{email}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listNotifications forwards $top/$skip and the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NOTIFICATION }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listNotifications({ ...BASE, top: 5, skip: 10 });
    expect(result.value).toEqual([{ name: NOTIFICATION }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SCOPE}/notifications`);
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getNotification encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NOTIFICATION }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const notification = await client.getNotification({ ...BASE, notificationName: NOTIFICATION });
    expect(notification.name).toBe(NOTIFICATION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SCOPE}/notifications/${NOTIFICATION}`);
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("createOrUpdateNotification sends PUT with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NOTIFICATION }));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateNotification({ ...BASE, notificationName: NOTIFICATION, ifMatch: "*" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("recipient user CRUD hits the expected paths and methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET"
        ? json({ value: [{ name: "user-1" }] })
        : init?.method === "PUT"
          ? json({ name: "user-1" })
          : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const scope = { ...BASE, notificationName: NOTIFICATION, userId: "user-1" };
    await client.listNotificationRecipientUsers({ ...BASE, notificationName: NOTIFICATION });
    await client.createOrUpdateNotificationRecipientUser(scope);
    await client.deleteNotificationRecipientUser(scope);
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${SCOPE}/notifications/${NOTIFICATION}/recipientUsers`,
      `PUT ${SCOPE}/notifications/${NOTIFICATION}/recipientUsers/user-1`,
      `DELETE ${SCOPE}/notifications/${NOTIFICATION}/recipientUsers/user-1`,
    ]);
  });

  test("recipient email CRUD hits the expected paths and methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET"
        ? json({ value: [{ name: "dev@orchid.test" }] })
        : init?.method === "PUT"
          ? json({ name: "dev@orchid.test" })
          : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const scope = { ...BASE, notificationName: NOTIFICATION, email: "dev@orchid.test" };
    await client.listNotificationRecipientEmails({ ...BASE, notificationName: NOTIFICATION });
    await client.createOrUpdateNotificationRecipientEmail(scope);
    await client.deleteNotificationRecipientEmail(scope);
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${SCOPE}/notifications/${NOTIFICATION}/recipientEmails`,
      `PUT ${SCOPE}/notifications/${NOTIFICATION}/recipientEmails/dev%40orchid.test`,
      `DELETE ${SCOPE}/notifications/${NOTIFICATION}/recipientEmails/dev%40orchid.test`,
    ]);
  });

  test("HEAD existence checks map 204 to true and 404 to false", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/user-1")
        ? new Response(null, { status: 204 })
        : new Response(null, { status: 404 })
    );
    const client = new OrchidClient({ fetch });
    const base = { ...BASE, notificationName: NOTIFICATION };
    await expect(
      client.checkNotificationRecipientUserExists({ ...base, userId: "user-1" })
    ).resolves.toBe(true);
    await expect(
      client.checkNotificationRecipientEmailExists({ ...base, email: "nobody@orchid.test" })
    ).resolves.toBe(false);
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "HEAD"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ name: NOTIFICATION })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getNotification({ ...BASE, notificationName: NOTIFICATION })
    ).resolves.toEqual({ name: NOTIFICATION });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getNotification({ ...BASE, notificationName: NOTIFICATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listNotifications(BASE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getNotification({ ...BASE, notificationName: NOTIFICATION })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getNotification({ ...BASE, notificationName: NOTIFICATION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/notifications")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getNotification({ ...BASE, notificationName: ".." })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(
      client.createOrUpdateNotificationRecipientEmail({
        ...BASE,
        notificationName: NOTIFICATION,
        email: "a/b",
      })
    ).rejects.toThrow("Unsafe path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-trace": "ok\r\nx-evil: 1" } });
    await expect(client.listNotifications(BASE)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("notification_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: NOTIFICATION }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "notification_list_by_service");
    if (!tool) {
      throw new Error("notification_list_by_service tool missing");
    }
    const result = await tool.handler({ ...BASE, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${NOTIFICATION}"}]}`);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("notification_get", { ...BASE, notificationName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("notification_get", { ...BASE, notificationName: NOTIFICATION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tools execute and report the removed recipient", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_recipient_email_delete", {
      ...BASE,
      notificationName: NOTIFICATION,
      email: "dev@orchid.test",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"deleted":true,"email":"dev@orchid.test"}`);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
