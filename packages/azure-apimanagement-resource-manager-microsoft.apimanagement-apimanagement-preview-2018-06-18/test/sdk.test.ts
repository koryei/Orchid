import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServiceScope,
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

const scope: ServiceScope = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const notificationsPath = `/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/notifications`;

const specNotificationsPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(`GET ${specNotificationsPath}`);
    expect(keys).toContain(`PUT ${specNotificationsPath}/{notificationName}`);
    expect(keys).toContain(`HEAD ${specNotificationsPath}/{notificationName}/recipientEmails/{email}`);
    expect(keys).toContain(`DELETE ${specNotificationsPath}/{notificationName}/recipientUsers/{userId}`);
  });
});

describe("OrchidClient", () => {
  test("notificationListByService sends api-version and paging params", async () => {
    const payload = { value: [{ name: "BCC" }], nextLink: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.notificationListByService(scope, { top: 10, skip: 0 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(notificationsPath);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("notificationGet escapes the notification name and hits the item path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "BCC", properties: { title: "BCC" } }));
    const client = createClient({ fetch });
    const notification = await client.notificationGet(scope, "BCC");
    expect(notification.name).toBe("BCC");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${notificationsPath}/BCC`);
  });

  test("notificationCreateOrUpdate sends a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "BCC" }));
    const client = new OrchidClient({ fetch });
    await client.notificationCreateOrUpdate(
      scope,
      "BCC",
      { title: "BCC", recipients: { emails: ["a@b.test"] } },
      { ifMatch: "*" }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "BCC", recipients: { emails: ["a@b.test"] } });
  });

  test("recipient email operations map to list, put, head and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD" || init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json({ properties: { email: "dev@example.test" } }, 201);
      }
      return json({ value: [{ properties: { email: "dev@example.test" } }] });
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.notificationRecipientEmailListByNotification(scope, "BCC");
    expect(listed.value?.[0]?.properties?.email).toBe("dev@example.test");
    const created = await client.notificationRecipientEmailCreateOrUpdate(scope, "BCC", "dev@example.test");
    expect(created.properties?.email).toBe("dev@example.test");
    await expect(
      client.notificationRecipientEmailCheckEntityExists(scope, "BCC", "dev@example.test")
    ).resolves.toBe(true);
    await client.notificationRecipientEmailDelete(scope, "BCC", "dev@example.test");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
    const lastPath = decodeURIComponent(new URL(calls[3]?.url ?? "").pathname);
    expect(lastPath).toBe(`${notificationsPath}/BCC/recipientEmails/dev@example.test`);
  });

  test("recipient user operations map to list, put, head and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD" || init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json({ properties: { userId: "/users/u1" } }, 200);
      }
      return json({ value: [{ properties: { userId: "/users/u1" } }] });
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.notificationRecipientUserListByNotification(scope, "BCC");
    expect(listed.value).toHaveLength(1);
    const created = await client.notificationRecipientUserCreateOrUpdate(scope, "BCC", "u1");
    expect(created.properties?.userId).toBe("/users/u1");
    await expect(client.notificationRecipientUserCheckEntityExists(scope, "BCC", "u1")).resolves.toBe(true);
    await client.notificationRecipientUserDelete(scope, "BCC", "u1");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${notificationsPath}/BCC/recipientUsers/u1`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "BCC" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.notificationGet(scope, "BCC")).resolves.toEqual({ name: "BCC" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.notificationGet(scope, "BCC").catch((err: unknown) => err);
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
    await expect(client.notificationGet(scope, "BCC")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects non-http base URLs and encodes query parameters", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/notifications")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://example.test/" }).buildUrl("/notifications", {
      "api-version": "2018-06-01-preview",
      $top: 5,
      skip: undefined,
    });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/notifications");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-test": "a\r\nb" } });
    await expect(client.notificationGet(scope, "BCC")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.notificationGet(scope, "../admin")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("notification_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "BCC", properties: { title: "BCC" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "notification_get");
    if (!tool) {
      throw new Error("notification_get tool missing");
    }
    const result = await tool.handler({ ...scope, notificationName: "BCC" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "BCC", properties: { title: "BCC" } });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("notification_get", { ...scope, notificationName: "Nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("notification_get", { ...scope, notificationName: "BCC" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("recipient_user_delete handler returns a deleted marker", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_recipient_user_delete", {
      ...scope,
      notificationName: "BCC",
      userId: "u1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"deleted\":true}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("recipient_email_create_or_update handler performs a PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { email: "ops@example.test" } }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("notification_recipient_email_create_or_update", {
      ...scope,
      notificationName: "BCC",
      email: "ops@example.test",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ properties: { email: "ops@example.test" } });
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
