import { describe, expect, test } from "bun:test";
import {
  ApiManagementError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  NotificationClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const raw =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url: new URL(raw),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SVC_PATH =
  "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apim1";

const scope = {
  subscriptionId: "sub1",
  resourceGroupName: "rg1",
  serviceName: "apim1",
};

const notificationScope = { ...scope, notificationName: "RequestPublisherNotificationMessage" };

describe("NotificationClient", () => {
  test("defaults to the Azure Resource Manager endpoint and preview api-version", () => {
    expect(DEFAULT_BASE_URL).toBe("https://management.azure.com");
    expect(DEFAULT_API_VERSION).toBe("2022-09-01-preview");
    const client = createClient();
    expect(client.buildUrl(`${SVC_PATH}/notifications`, { "api-version": DEFAULT_API_VERSION })).toBe(
      `https://management.azure.com${SVC_PATH}/notifications?api-version=2022-09-01-preview`
    );
  });

  test("listNotifications GETs the collection with paging parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "RequestPublisherNotificationMessage" }], count: 1 })
    );
    const client = new NotificationClient({ fetch, headers: { Authorization: "Bearer test" } });

    const res = await client.listNotifications(scope, { top: 5, skip: 1 });

    expect(res.count).toBe(1);
    expect(res.value).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.url.pathname).toBe(`${SVC_PATH}/notifications`);
    expect(call.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(call.url.searchParams.get("$top")).toBe("5");
    expect(call.url.searchParams.get("$skip")).toBe("1");
    expect(call.headers.get("Authorization")).toBe("Bearer test");
  });

  test("getNotification encodes the notification name in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "a b/c", properties: { title: "T" } }));
    const client = new NotificationClient({ fetch });

    const res = await client.getNotification({ ...scope, notificationName: "a b/c" });

    expect(res.properties?.title).toBe("T");
    const call = calls[0] as RecordedCall;
    expect(call.url.pathname).toBe(`${SVC_PATH}/notifications/a%20b%2Fc`);
    expect(call.method).toBe("GET");
  });

  test("createOrUpdateNotification PUTs an empty JSON body and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "n1" }));
    const client = new NotificationClient({ fetch });

    await client.createOrUpdateNotification({ ...notificationScope, ifMatch: 'W/"etag"' });

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe('W/"etag"');
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.body).toBe("{}");
    expect(call.url.pathname).toBe(`${SVC_PATH}/notifications/RequestPublisherNotificationMessage`);
  });

  test("recipient user and email CRUD hit the documented sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/x", name: "u1" }));
    const client = new NotificationClient({ fetch });

    await client.listNotificationRecipientUsers(notificationScope);
    await client.addNotificationRecipientUser({ ...notificationScope, userId: "u1" });
    await client.removeNotificationRecipientUser({ ...notificationScope, userId: "u1" });
    await client.listNotificationRecipientEmails(notificationScope);
    await client.addNotificationRecipientEmail({ ...notificationScope, email: "a@b.com" });
    await client.removeNotificationRecipientEmail({ ...notificationScope, email: "a@b.com" });

    expect(calls.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      `GET ${SVC_PATH}/notifications/RequestPublisherNotificationMessage/recipientUsers`,
      `PUT ${SVC_PATH}/notifications/RequestPublisherNotificationMessage/recipientUsers/u1`,
      `DELETE ${SVC_PATH}/notifications/RequestPublisherNotificationMessage/recipientUsers/u1`,
      `GET ${SVC_PATH}/notifications/RequestPublisherNotificationMessage/recipientEmails`,
      `PUT ${SVC_PATH}/notifications/RequestPublisherNotificationMessage/recipientEmails/a%40b.com`,
      `DELETE ${SVC_PATH}/notifications/RequestPublisherNotificationMessage/recipientEmails/a%40b.com`,
    ]);
  });

  test("HEAD existence checks map 204 to true and 404 to false", async () => {
    let status = 204;
    const { fetch, calls } = mockFetch(() => new Response(null, { status }));
    const client = new NotificationClient({ fetch });

    expect(await client.checkNotificationRecipientUserExists({ ...notificationScope, userId: "u1" })).toBe(
      true
    );
    status = 404;
    expect(
      await client.checkNotificationRecipientEmailExists({ ...notificationScope, email: "a@b.com" })
    ).toBe(false);
    expect(calls.map((c) => c.method)).toEqual(["HEAD", "HEAD"]);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1 ? new Response("unavailable", { status: 503 }) : json({ name: "n1" });
    });
    const client = new NotificationClient({ fetch, maxRetries: 2 });

    const res = await client.getNotification(notificationScope);

    expect(res.name).toBe("n1");
    expect(calls).toHaveLength(2);
  });

  test("throws ApiManagementError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "InvalidParameters", message: "bad" } }, 400)
    );
    const client = new NotificationClient({ fetch });

    let caught: unknown;
    try {
      await client.getNotification(notificationScope);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiManagementError);
    const apiError = caught as ApiManagementError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).error).toEqual({
      code: "InvalidParameters",
      message: "bad",
    });
    expect(calls).toHaveLength(1);
  });

  test("refuses to build a URL for a missing path parameter", () => {
    const client = createClient();
    expect(() => client.getNotification({ ...scope, notificationName: "" })).toThrow(
      /Missing path parameter/
    );
    expect(() => client.getNotification({ ...scope, notificationName: "../other" })).toThrow(
      /Invalid path parameter/
    );
  });

  test("aborts the request when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new NotificationClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getNotification(notificationScope)).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 11 unique operations covering every OpenAPI path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(11);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "HEAD", "PUT"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const create = findTool("notificationRecipientEmail_createOrUpdate");
    expect(create).toBeDefined();
    expect(create?.inputSchema.safeParse({ ...notificationScope }).success).toBe(false);
    expect(create?.inputSchema.safeParse({ ...notificationScope, email: "a@b.com" }).success).toBe(
      true
    );
    expect(findTool("notification_get")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], count: 0 }));
    const client = new NotificationClient({ fetch });

    const res = await callTool("notification_listByService", { ...scope, top: 2 }, client);

    expect((res as JsonObject).count).toBe(0);
    const call = calls[0] as RecordedCall;
    expect(call.url.pathname).toBe(`${SVC_PATH}/notifications`);
    expect(call.url.searchParams.get("$top")).toBe("2");
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NotificationClient({ fetch });

    await expect(callTool("notification_get", { subscriptionId: "sub1" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
