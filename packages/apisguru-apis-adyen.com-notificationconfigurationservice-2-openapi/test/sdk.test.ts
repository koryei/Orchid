import { describe, expect, test } from "bun:test";
import specEndpoints from "./spec-endpoints.json";
import {
  DEFAULT_BASE_URL,
  NotificationConfigurationClient,
  NotificationConfigurationError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  findTool,
  getNotificationConfigurationInput,
  notificationConfigurationDetailsSchema,
} from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS: { method: string; path: string; operationId: string }[] = specEndpoints.endpoints;

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path, operationId: e.operationId }))).toEqual(
      SPEC_ENDPOINTS
    );
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("NotificationConfigurationClient", () => {
  test("createNotificationConfiguration posts JSON to the default base URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(() => jsonResponse({ configurationDetails: { notificationId: 28467 } }), captured),
    });
    const result = await client.createNotificationConfiguration({
      configurationDetails: { active: true, description: "Test notification", notifyURL: "https://example.test/hook" },
    });
    expect(result.configurationDetails.notificationId).toBe(28467);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/createNotificationConfiguration`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      configurationDetails: { active: true, description: "Test notification", notifyURL: "https://example.test/hook" },
    });
  });

  test("deleteNotificationConfigurations honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new NotificationConfigurationClient({
      baseUrl: "https://example.test/cal/services/Notification/v2/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ pspReference: "8516480472498802", submittedAsync: false }), captured),
    });
    const result = await client.deleteNotificationConfigurations({ notificationIds: [27891] });
    expect(result.pspReference).toBe("8516480472498802");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/cal/services/Notification/v2/deleteNotificationConfigurations");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ notificationIds: [27891] });
  });

  test("getNotificationConfiguration and getNotificationConfigurationList hit their paths", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        (call) =>
          call.url.endsWith("/getNotificationConfigurationList")
            ? jsonResponse({ configurations: [{ NotificationConfigurationDetails: { notificationId: 27893 } }] })
            : jsonResponse({ configurationDetails: { notificationId: 21259 } }),
        captured
      ),
    });
    const single = await client.getNotificationConfiguration({ notificationId: 21259 });
    const list = await client.getNotificationConfigurationList({});
    expect(single.configurationDetails.notificationId).toBe(21259);
    expect(list.configurations?.[0]?.NotificationConfigurationDetails?.notificationId).toBe(27893);
    expect(captured.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/getNotificationConfiguration`,
      `${DEFAULT_BASE_URL}/getNotificationConfigurationList`,
    ]);
  });

  test("testNotificationConfiguration and updateNotificationConfiguration round-trip payloads", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        (call) =>
          call.url.endsWith("/testNotificationConfiguration")
            ? jsonResponse({ notificationId: 25032, okMessages: ["ResponseCode: 200"] })
            : jsonResponse({ configurationDetails: { notificationId: 21259, active: false } }),
        captured
      ),
    });
    const tested = await client.testNotificationConfiguration({
      notificationId: 25032,
      eventTypes: ["ACCOUNT_HOLDER_VERIFICATION"],
    });
    const updated = await client.updateNotificationConfiguration({
      configurationDetails: { notificationId: 21259, active: false },
    });
    expect(tested.okMessages).toEqual(["ResponseCode: 200"]);
    expect(updated.configurationDetails.active).toBe(false);
    expect(captured.length).toBe(2);
  });

  test("throws NotificationConfigurationError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "000", status: 400, message: "bad" }, 400)),
    });
    const error = await client.getNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationConfigurationError);
    expect((error as NotificationConfigurationError).status).toBe(400);
    expect((error as NotificationConfigurationError).body).toEqual({ errorCode: "000", status: 400, message: "bad" });
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Success" })),
        captured
      ),
    });
    const result = await client.getNotificationConfigurationList({});
    expect(result.resultCode).toBe("Success");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.testNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationConfigurationError);
    expect((error as NotificationConfigurationError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.getNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationConfigurationError);
    expect((error as NotificationConfigurationError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.getNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationConfigurationError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationConfigurationError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("createNotificationConfiguration handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ configurationDetails: { notificationId: 1 }, submittedAsync: false }), captured),
    });
    const tool = tools.find((t) => t.name === "createNotificationConfiguration");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      configurationDetails: {
        active: true,
        eventConfigs: [{ NotificationEventConfiguration: { eventType: "ACCOUNT_CREATED", includeMode: "INCLUDE" } }],
        notifyURL: "https://example.test/hook",
        sslProtocol: "TLSv13",
      },
    })) as { submittedAsync?: boolean };
    expect(result.submittedAsync).toBe(false);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      configurationDetails: {
        active: true,
        eventConfigs: [{ NotificationEventConfiguration: { eventType: "ACCOUNT_CREATED", includeMode: "INCLUDE" } }],
        notifyURL: "https://example.test/hook",
        sslProtocol: "TLSv13",
      },
    });
  });

  test("deleteNotificationConfigurations handler forwards ids", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ pspReference: "1" }), captured) });
    const tool = tools.find((t) => t.name === "deleteNotificationConfigurations");
    if (!tool) throw new Error("tool missing");
    expect(findTool("deleteNotificationConfigurations")?.path).toBe(tool.path);
    await tool.handler({ notificationIds: [27891, 27892] });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ notificationIds: [27891, 27892] });
  });

  test("getNotificationConfigurationList handler accepts an empty object", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ configurations: [] }), captured) });
    const tool = tools.find((t) => t.name === "getNotificationConfigurationList");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({})) as { configurations?: unknown[] };
    expect(result.configurations).toEqual([]);
    expect(captured.length).toBe(1);
  });

  test("testNotificationConfiguration handler forwards optional event types", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ notificationId: 25032 }), captured) });
    const tool = tools.find((t) => t.name === "testNotificationConfiguration");
    if (!tool) throw new Error("tool missing");
    await tool.handler({ notificationId: 25032, eventTypes: ["REPORT_AVAILABLE", "TRANSFER_FUNDS"] });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      notificationId: 25032,
      eventTypes: ["REPORT_AVAILABLE", "TRANSFER_FUNDS"],
    });
  });

  test("updateNotificationConfiguration handler forwards every optional field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ configurationDetails: {} }), captured) });
    const tool = tools.find((t) => t.name === "updateNotificationConfiguration");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      configurationDetails: {
        active: false,
        apiVersion: 4,
        description: "new description",
        notificationId: 21259,
        notifyPassword: "secret",
        notifyURL: "http://example.test",
        notifyUsername: "user",
        sendActionHeader: false,
        sslProtocol: "TLSv12",
      },
    });
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      configurationDetails: {
        active: false,
        apiVersion: 4,
        description: "new description",
        notificationId: 21259,
        notifyPassword: "secret",
        notifyURL: "http://example.test",
        notifyUsername: "user",
        sendActionHeader: false,
        sslProtocol: "TLSv12",
      },
    });
  });

  test("strict schemas reject unknown keys, missing required fields and bad enums", () => {
    expect(getNotificationConfigurationInput.safeParse({}).success).toBe(false);
    expect(getNotificationConfigurationInput.safeParse({ notificationId: 1, extra: true }).success).toBe(false);
    expect(getNotificationConfigurationInput.safeParse({ notificationId: 1 }).success).toBe(true);
    expect(notificationConfigurationDetailsSchema.safeParse({ sslProtocol: "TLSv10" }).success).toBe(false);
    expect(notificationConfigurationDetailsSchema.safeParse({ messageFormat: "XML" }).success).toBe(false);
    expect(notificationConfigurationDetailsSchema.safeParse({ active: "true" }).success).toBe(false);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(6);
    expect(findTool("getNotificationConfiguration")?.path).toBe("/getNotificationConfiguration");
    expect(findTool("missing")).toBeUndefined();
  });
});
