import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SCOPE = {
  subscriptionId: "0000-1111",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
};

const NOTIFICATION = "RequestPublisherNotificationMessage";

const SERVICE_PATH = `/subscriptions/0000-1111/resourceGroups/orchid-rg/providers/Microsoft.ApiManagement/service/orchid-apim`;

const TEMPLATE_SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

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

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATE_SERVICE}/notifications`,
      `GET ${TEMPLATE_SERVICE}/notifications/{notificationName}`,
      `PUT ${TEMPLATE_SERVICE}/notifications/{notificationName}`,
      `GET ${TEMPLATE_SERVICE}/notifications/{notificationName}/recipientUsers`,
      `HEAD ${TEMPLATE_SERVICE}/notifications/{notificationName}/recipientUsers/{userId}`,
      `PUT ${TEMPLATE_SERVICE}/notifications/{notificationName}/recipientUsers/{userId}`,
      `DELETE ${TEMPLATE_SERVICE}/notifications/{notificationName}/recipientUsers/{userId}`,
      `GET ${TEMPLATE_SERVICE}/notifications/{notificationName}/recipientEmails`,
      `HEAD ${TEMPLATE_SERVICE}/notifications/{notificationName}/recipientEmails/{email}`,
      `PUT ${TEMPLATE_SERVICE}/notifications/{notificationName}/recipientEmails/{email}`,
      `DELETE ${TEMPLATE_SERVICE}/notifications/{notificationName}/recipientEmails/{email}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("notificationListByService sends api-version, OData paging and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: NOTIFICATION, properties: { title: "Request" } }], count: 1 })
    );
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.notificationListByService({ ...SCOPE, top: 5, skip: 10 });
    expect(result.value?.[0]?.name).toBe(NOTIFICATION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_PATH}/notifications`);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("notificationGet and notificationCreateOrUpdate address one notification", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: NOTIFICATION, properties: { title: "Request", description: "desc" } })
    );
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const got = await client.notificationGet({ ...SCOPE, notificationName: NOTIFICATION });
    expect(got.properties?.title).toBe("Request");
    const updated = await client.notificationCreateOrUpdate({
      ...SCOPE,
      notificationName: NOTIFICATION,
      properties: { title: "Request" },
      ifMatch: "etag-1",
    });
    expect(updated.name).toBe(NOTIFICATION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.body).toBe(JSON.stringify({ properties: { title: "Request" } }));
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/notifications/${NOTIFICATION}`);
  });

  test("recipient user operations cover list, HEAD check, PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      const method = init?.method ?? "GET";
      if (method === "HEAD") return empty(204);
      if (method === "DELETE") return empty(200);
      if (method === "PUT") return json({ name: "user-1", properties: { userId: "user-1" } });
      return json({ value: [{ name: "user-1" }], count: 1 });
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const params = { ...SCOPE, notificationName: NOTIFICATION, userId: "user-1" };
    const list = await client.notificationRecipientUserList(params);
    expect(list.value?.[0]?.name).toBe("user-1");
    await expect(client.notificationRecipientUserCheck(params)).resolves.toBe(true);
    const created = await client.notificationRecipientUserCreateOrUpdate(params);
    expect(created.properties?.userId).toBe("user-1");
    await expect(client.notificationRecipientUserDelete(params)).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["GET", "HEAD", "PUT", "DELETE"]);
    const url = new URL(calls[3]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/notifications/${NOTIFICATION}/recipientUsers/user-1`);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
  });

  test("recipient email operations encode the address and report 404 as unsubscribed", async () => {
    const email = "ops@orchid.test";
    const { fetch, calls } = mockFetch((_url, init) => {
      const method = init?.method ?? "GET";
      if (method === "HEAD") return empty(404);
      if (method === "DELETE") return empty(204);
      if (method === "PUT") return json({ name: email, properties: { email } });
      return json({ value: [{ name: email }], count: 1 });
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const params = { ...SCOPE, notificationName: NOTIFICATION, email };
    const list = await client.notificationRecipientEmailList(params);
    expect(list.value?.[0]?.name).toBe(email);
    await expect(client.notificationRecipientEmailCheck(params)).resolves.toBe(false);
    const put = await client.notificationRecipientEmailCreateOrUpdate(params);
    expect(put.properties?.email).toBe(email);
    await expect(client.notificationRecipientEmailDelete(params)).resolves.toBeUndefined();
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(
      `${SERVICE_PATH}/notifications/${NOTIFICATION}/recipientEmails/${encodeURIComponent(email)}`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.notificationListByService(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.notificationGet({ ...SCOPE, notificationName: NOTIFICATION }).catch(
      (err: unknown) => err
    );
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
    await expect(client.notificationListByService(SCOPE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.notificationGet({ ...SCOPE, notificationName: NOTIFICATION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts an in-flight request via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        setTimeout(() => controller.abort(), 1);
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 5_000 });
    await expect(
      client.notificationListByService({ ...SCOPE, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects an already-aborted caller signal without calling fetch", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.notificationListByService({ ...SCOPE, signal: controller.signal })
    ).rejects.toThrow("aborted before start");
    expect(calls).toHaveLength(0);
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.notificationGet({ ...SCOPE, notificationName: "../../secrets" })).toThrow(
      "Path traversal is not allowed in path parameters"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.notificationListByService(SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("notification_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NOTIFICATION }], count: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "notification_list_by_service");
    if (!tool) {
      throw new Error("notification_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      value: [{ name: NOTIFICATION }],
      count: 1,
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("recipient email delete handler returns a success envelope", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "notification_recipient_email_delete");
    if (!tool) {
      throw new Error("notification_recipient_email_delete tool missing");
    }
    const result = await tool.handler({
      ...SCOPE,
      notificationName: NOTIFICATION,
      email: "ops@orchid.test",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("notification_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("notification_get", {
      ...SCOPE,
      notificationName: NOTIFICATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
