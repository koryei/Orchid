import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  NotificationServiceClient,
  NotificationServiceError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  createNotificationConfigurationInput,
  deleteNotificationConfigurationsInput,
  findTool,
  getNotificationConfigurationInput,
  testNotificationConfigurationInput,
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
    const headers = new Headers(init?.headers);
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers,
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

const SPEC_ENDPOINTS = [
  { method: "POST", path: "/createNotificationConfiguration", operationId: "post-createNotificationConfiguration" },
  { method: "POST", path: "/deleteNotificationConfigurations", operationId: "post-deleteNotificationConfigurations" },
  { method: "POST", path: "/getNotificationConfiguration", operationId: "post-getNotificationConfiguration" },
  { method: "POST", path: "/getNotificationConfigurationList", operationId: "post-getNotificationConfigurationList" },
  { method: "POST", path: "/testNotificationConfiguration", operationId: "post-testNotificationConfiguration" },
  { method: "POST", path: "/updateNotificationConfiguration", operationId: "post-updateNotificationConfiguration" },
];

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

describe("NotificationServiceClient", () => {
  test("createNotificationConfiguration posts JSON to the default base URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () =>
          jsonResponse({
            configurationDetails: { notificationId: 28467, active: true },
            pspReference: "8616178952143018",
            submittedAsync: false,
          }),
        captured
      ),
    });
    const result = await client.createNotificationConfiguration({
      configurationDetails: {
        active: true,
        description: "Test notification",
        notifyURL: "https://www.adyen.com/notification-handler",
        eventConfigs: [
          { NotificationEventConfiguration: { eventType: "ACCOUNT_HOLDER_VERIFICATION", includeMode: "INCLUDE" } },
        ],
      },
    });
    expect(result.configurationDetails.notificationId).toBe(28467);
    expect(result.pspReference).toBe("8616178952143018");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/createNotificationConfiguration`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      configurationDetails: {
        active: true,
        description: "Test notification",
        notifyURL: "https://www.adyen.com/notification-handler",
        eventConfigs: [
          { NotificationEventConfiguration: { eventType: "ACCOUNT_HOLDER_VERIFICATION", includeMode: "INCLUDE" } },
        ],
      },
    });
  });

  test("getNotificationConfiguration honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new NotificationServiceClient({
      baseUrl: "https://example.test/cal/services/Notification/v4/",
      basicAuth: "user:pass",
      fetch: mockFetch(
        () => jsonResponse({ configurationDetails: { notificationId: 50061 }, pspReference: "8516480418110057" }),
        captured
      ),
    });
    const result = await client.getNotificationConfiguration({ notificationId: 50061 });
    expect(result.configurationDetails.notificationId).toBe(50061);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe("https://example.test/cal/services/Notification/v4/getNotificationConfiguration");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ notificationId: 50061 });
  });

  test("getNotificationConfigurationList sends an empty JSON object", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(
        () =>
          jsonResponse({
            configurations: [{ NotificationConfigurationDetails: { notificationId: 27893 } }],
            submittedAsync: false,
          }),
        captured
      ),
    });
    const result = await client.getNotificationConfigurationList();
    expect(result.configurations?.length).toBe(1);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/getNotificationConfigurationList`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({});
  });

  test("deleteNotificationConfigurations forwards notification IDs", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ pspReference: "8516480472498802", submittedAsync: false }), captured),
    });
    const result = await client.deleteNotificationConfigurations({ notificationIds: [27891] });
    expect(result.pspReference).toBe("8516480472498802");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/deleteNotificationConfigurations`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ notificationIds: [27891] });
  });

  test("throws NotificationServiceError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "101", status: 401 }, 401)),
    });
    const error = await client
      .updateNotificationConfiguration({ configurationDetails: { notificationId: 21259 } })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationServiceError);
    const err = error as NotificationServiceError;
    expect(err.status).toBe(401);
    expect((err.body as { errorCode?: string }).errorCode).toBe("101");
  });

  test("retries 429 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3
            ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" })
            : jsonResponse({ notificationId: 25032, pspReference: "8616480452462678" }),
        captured
      ),
    });
    const result = await client.testNotificationConfiguration({ notificationId: 25032 });
    expect(result.notificationId).toBe(25032);
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 503", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "unavailable" }, 503), captured),
    });
    const error = await client.getNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationServiceError);
    expect((error as NotificationServiceError).status).toBe(503);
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
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client.getNotificationConfigurationList().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationServiceError);
    expect((error as NotificationServiceError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const error = await client.getNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationServiceError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getNotificationConfiguration({ notificationId: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotificationServiceError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("createNotificationConfiguration handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ configurationDetails: { notificationId: 28467 } }), captured),
    });
    const tool = tools.find((t) => t.name === "createNotificationConfiguration");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      configurationDetails: { active: true, notifyURL: "https://www.adyen.com/notification-handler" },
    })) as { configurationDetails?: { notificationId?: number } };
    expect(result.configurationDetails?.notificationId).toBe(28467);
    expect(captured.length).toBe(1);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      configurationDetails: { active: true, notifyURL: "https://www.adyen.com/notification-handler" },
    });
  });

  test("testNotificationConfiguration handler forwards event types", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(
        () => jsonResponse({ notificationId: 25032, eventTypes: ["ACCOUNT_HOLDER_VERIFICATION"] }),
        captured
      ),
    });
    const tool = tools.find((t) => t.name === "testNotificationConfiguration");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({
      notificationId: 25032,
      eventTypes: ["ACCOUNT_HOLDER_VERIFICATION"],
    })) as { notificationId?: number };
    expect(result.notificationId).toBe(25032);
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({
      notificationId: 25032,
      eventTypes: ["ACCOUNT_HOLDER_VERIFICATION"],
    });
  });

  test("getNotificationConfigurationList handler posts an empty body", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ configurations: [] }), captured),
    });
    const tool = tools.find((t) => t.name === "getNotificationConfigurationList");
    if (!tool) throw new Error("tool missing");
    await tool.handler({});
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({});
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(createNotificationConfigurationInput.safeParse({}).success).toBe(false);
    expect(
      createNotificationConfigurationInput.safeParse({ configurationDetails: { unexpected: true } }).success
    ).toBe(false);
    expect(
      createNotificationConfigurationInput.safeParse({
        configurationDetails: { sslProtocol: "TLSv99" },
      }).success
    ).toBe(false);
    expect(getNotificationConfigurationInput.safeParse({}).success).toBe(false);
    expect(getNotificationConfigurationInput.safeParse({ notificationId: "1" }).success).toBe(false);
    expect(deleteNotificationConfigurationsInput.safeParse({ notificationIds: [] }).success).toBe(false);
    expect(testNotificationConfigurationInput.safeParse({ notificationId: 1 }).success).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(6);
    expect(findTool("getNotificationConfiguration")?.path).toBe("/getNotificationConfiguration");
    expect(findTool("missing")).toBeUndefined();
  });
});
