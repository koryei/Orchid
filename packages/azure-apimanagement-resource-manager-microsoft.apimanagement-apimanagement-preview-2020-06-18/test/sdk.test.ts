import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const baseOptions = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listNotifications expands path params and query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "RequestPublisherNotificationMessage" }], count: 1 }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    const result = await client.listNotifications({ top: 5, skip: 2 });
    expect(result.count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/notifications"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getNotification encodes the notification name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "RequestPublisherNotificationMessage" }));
    const client = createClient({ ...baseOptions, fetch, accessToken: "token-value" });
    const notification = await client.getNotification("Request Publisher");
    expect(notification.name).toBe("RequestPublisherNotificationMessage");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/notifications/Request%20Publisher")).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateNotification sends a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "n1" }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    await client.createOrUpdateNotification("n1", { properties: { title: "T" } }, { ifMatch: "etag-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { title: "T" } });
  });

  test("recipient user and email operations hit the right paths and methods", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/recipientUsers")) {
        return json({ value: [{ userId: "u1" }] });
      }
      if (url.pathname.endsWith("/recipientEmails")) {
        return json({ value: [{ email: "a@b.test" }] });
      }
      return json({ ok: true });
    });
    const client = new OrchidClient({ ...baseOptions, fetch });
    const users = await client.listNotificationRecipientUsers("n1");
    expect(users.value).toEqual([{ userId: "u1" }]);
    const emails = await client.listNotificationRecipientEmails("n1");
    expect(emails.value).toEqual([{ email: "a@b.test" }]);
    await client.addNotificationRecipientUser("n1", "u1");
    await client.deleteNotificationRecipientUser("n1", "u1");
    await client.addNotificationRecipientEmail("n1", "a@b.test");
    await client.deleteNotificationRecipientEmail("n1", "a@b.test");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE", "PUT", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/recipientUsers/u1")).toBe(true);
    expect(new URL(calls[5]?.url ?? "").pathname.endsWith("/recipientEmails/a%40b.test")).toBe(true);
  });

  test("existence checks map 204 to true and 404 to false", async () => {
    const { fetch } = mockFetch((url) => {
      const missing = url.pathname.endsWith("/missing");
      return new Response(null, { status: missing ? 404 : 204 });
    });
    const client = new OrchidClient({ ...baseOptions, fetch });
    await expect(client.checkNotificationRecipientUserExists("n1", "u1")).resolves.toBe(true);
    await expect(client.checkNotificationRecipientEmailExists("n1", "missing")).resolves.toBe(false);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ ...baseOptions, fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listNotifications()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ ...baseOptions, fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNotifications().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 and rejects malformed success payloads", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ ...baseOptions, fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getNotification("n1")).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ ...baseOptions, fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getNotification("n1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http protocols, missing path params and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", ...baseOptions });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/notifications")).toThrow("Unsupported protocol");

    const safe = new OrchidClient({ ...baseOptions });
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}/notifications", { subscriptionId: "" })).toThrow(
      "Missing path parameter"
    );

    const injected = new OrchidClient({ ...baseOptions, headers: { "X-Test": "a\r\nb" } });
    const { fetch } = mockFetch(() => json({}));
    const hostile = new OrchidClient({ ...baseOptions, fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(hostile.listNotifications()).rejects.toThrow("Invalid CRLF sequence");
    expect(injected.buildUrl("/subscriptions/{subscriptionId}/notifications").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ ...baseOptions, fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listNotifications({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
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

  test("notification_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "n1" }], count: 1 }));
    const tools = createMcpTools(new OrchidClient({ ...baseOptions, fetch }));
    const tool = tools.find((entry) => entry.name === "notification_list_by_service");
    if (!tool) {
      throw new Error("notification_list_by_service tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "n1" }], count: 1 }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const invalid = await server.callTool("notification_get", { notificationName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("notification_get", { notificationName: "n1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("delete handlers report success and unknown tools return an error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const deleted = await server.callTool("notification_recipient_email_delete", {
      notificationName: "n1",
      email: "a@b.test",
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
