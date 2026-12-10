import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SirikitMediaApiError, SirikitMediaClient, SDK_ENDPOINTS, applyHeaders, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, toolInputJsonSchema } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://cloudextension-testservice.local/api";

const extensionHeaders = {
  sessionId: "session-1",
  userAgent: "AppleCloudExtension/1.0.0 (iPhone; iOS 17.0)",
  acceptLanguage: "en-US",
};

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): SirikitMediaClient {
  return new SirikitMediaClient({
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const queuePayload = {
  version: "1.0.0",
  identifier: "queue-1",
  content: [{ identifier: "content-1", url: "https://media.example/song.m4a" }],
  contentItemsCount: 1,
};

const userActivityPayload = {
  version: "1.0.0",
  activityType: "com.mediastreamingservice.playmedia",
};

describe("SirikitMediaClient", () => {
  test("getConfiguration issues a GET on /configuration with extension headers", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { version: "1.0.0", intent: { playMedia: {} }, media: {} })
    );
    const client = makeClient(fetch);
    const config = await client.getConfiguration({
      ...extensionHeaders,
      requestTimeout: 5,
      cacheControl: "no-cache",
    });

    expect(config?.version).toBe("1.0.0");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/configuration`);
    expect(calls[0]?.headers.get("x-applecloudextension-session-id")).toBe("session-1");
    expect(calls[0]?.headers.get("Request-Timeout")).toBe("5");
    expect(calls[0]?.headers.get("Cache-Control")).toBe("no-cache");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
  });

  test("getConfiguration returns null for a 304 Not Modified response", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 304 }));
    const client = makeClient(fetch);
    await expect(client.getConfiguration({ ...extensionHeaders, cacheControl: "max-age=0" })).resolves.toBeNull();
  });

  test("addMedia posts the invocation array as JSON and returns responses", async () => {
    const payload = [
      {
        method: "AddMediaIntentHandling.handle",
        result: {
          response: { class: "AddMediaIntentResponse", code: "success", userActivity: userActivityPayload },
        },
      },
    ];
    const { fetch, calls } = mockTransport(() => jsonResponse(200, payload));
    const client = makeClient(fetch);
    const invocations = [
      {
        method: "AddMediaIntentHandling.handle" as const,
        params: { intent: { class: "AddMediaIntent" as const, identifier: "intent-1" } },
      },
    ];
    const responses = await client.addMedia(invocations, extensionHeaders);

    expect(responses).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/intent/addMedia`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(invocations);
  });

  test("playMedia targets /intent/playMedia and forwards the retry count header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    const responses = await client.playMedia(
      [
        {
          method: "PlayMediaIntentHandling.resolvePlayShuffled",
          params: { intent: { class: "PlayMediaIntent", identifier: "intent-2" } },
        },
      ],
      { ...extensionHeaders, retryCount: 2 }
    );

    expect(responses).toEqual([]);
    expect(calls[0]?.url).toBe(`${BASE}/intent/playMedia`);
    expect(calls[0]?.headers.get("x-applecloudextension-retry-count")).toBe("2");
  });

  test("updateMediaAffinity targets /intent/updateMediaAffinity", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await client.updateMediaAffinity(
      [
        {
          method: "UpdateMediaAffinityIntentHandling.resolveAffinityType",
          params: { intent: { class: "UpdateMediaAffinityIntent", identifier: "intent-3" } },
        },
      ],
      extensionHeaders
    );
    expect(calls[0]?.url).toBe(`${BASE}/intent/updateMediaAffinity`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("playMediaOnQueue returns the queue document", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, queuePayload));
    const client = makeClient(fetch);
    const queue = await client.playMediaOnQueue(
      {
        version: "1.0.0",
        userActivity: userActivityPayload,
        constraints: { allowExplicitContent: false, maximumQueueSegmentItemCount: 100 },
      },
      extensionHeaders
    );

    expect(queue?.identifier).toBe("queue-1");
    expect(queue?.content[0]?.identifier).toBe("content-1");
    expect(calls[0]?.url).toBe(`${BASE}/queues/playMedia`);
    expect(JSON.parse(String(calls[0]?.body)).version).toBe("1.0.0");
  });

  test("playMediaOnQueue returns null on 204 No Content", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const result = await client.playMediaOnQueue(
      { version: "1.0.0", userActivity: userActivityPayload, constraints: {} },
      extensionHeaders
    );
    expect(result).toBeNull();
  });

  test("updateActivityOnQueue posts the report and returns the updated queue", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { queue: queuePayload, userActivity: userActivityPayload })
    );
    const client = makeClient(fetch);
    const response = await client.updateActivityOnQueue(
      {
        version: "1.0.0",
        timestamp: "2024-01-01T00:00:00Z",
        report: "local.playing.continued",
        userActivity: userActivityPayload,
        constraints: {},
      },
      extensionHeaders
    );

    expect(response?.queue?.identifier).toBe("queue-1");
    expect(calls[0]?.url).toBe(`${BASE}/queues/updateActivity`);
    expect(JSON.parse(String(calls[0]?.body)).report).toBe("local.playing.continued");
  });

  test("updateActivityOnQueue surfaces a 410 Gone as a typed error", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 410 }));
    const client = makeClient(fetch);
    const err = await client
      .updateActivityOnQueue(
        {
          version: "1.0.0",
          timestamp: "2024-01-01T00:00:00Z",
          report: "local.stopped.naturally",
          userActivity: userActivityPayload,
          constraints: {},
        },
        extensionHeaders
      )
      .catch((e: unknown) => e);

    expect(err instanceof SirikitMediaApiError).toBe(true);
    expect((err as SirikitMediaApiError).status).toBe(410);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, queuePayload)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const queue = await client.playMediaOnQueue(
      { version: "1.0.0", userActivity: userActivityPayload, constraints: {} },
      extensionHeaders
    );

    expect(queue?.identifier).toBe("queue-1");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 and then gives up after maxRetries", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(429, { message: "slow down" }, { "Retry-After": "0.001" }));
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const err = await client
      .playMediaOnQueue({ version: "1.0.0", userActivity: userActivityPayload, constraints: {} }, extensionHeaders)
      .catch((e: unknown) => e);

    expect(err instanceof SirikitMediaApiError).toBe(true);
    expect((err as SirikitMediaApiError).status).toBe(429);
    expect(calls).toHaveLength(2);
  });

  test("aborts an in-flight request when the caller signal fires", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        const fail = (): void => reject(new DOMException("The operation was aborted.", "AbortError"));
        if (signal?.aborted) {
          fail();
          return;
        }
        signal?.addEventListener("abort", fail, { once: true });
      })) as typeof globalThis.fetch;

    const controller = new AbortController();
    const client = makeClient(hangingFetch, { maxRetries: 0 });
    const pending = client.getConfiguration(extensionHeaders, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("joins the base path with the operation path", () => {
    expect(buildUrl(BASE, "/queues/playMedia")).toBe(`${BASE}/queues/playMedia`);
    expect(buildUrl(BASE, "intent/addMedia")).toBe(`${BASE}/intent/addMedia`);
  });

  test("rejects path traversal", () => {
    expect(() => buildUrl(BASE, "/../../etc/passwd")).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/configuration")).toThrow();
  });

  test("rejects CRLF injection in the path", () => {
    expect(() => buildUrl(BASE, "/configuration\r\nX-Injected: 1")).toThrow();
  });
});

describe("applyHeaders", () => {
  test("maps typed headers to wire names", () => {
    const headers = applyHeaders(new Headers(), { sessionId: "s", retryCount: 3, requestTimeout: 9 });
    expect(headers.get("x-applecloudextension-session-id")).toBe("s");
    expect(headers.get("x-applecloudextension-retry-count")).toBe("3");
    expect(headers.get("Request-Timeout")).toBe("9");
  });

  test("rejects header values containing CR or LF", () => {
    expect(() => applyHeaders(new Headers(), { acceptLanguage: "en\r\nX-Injected: 1" })).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("play_media_on_queue handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, queuePayload));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "play_media_on_queue",
      {
        ...extensionHeaders,
        request: { version: "1.0.0", userActivity: userActivityPayload, constraints: {} },
      },
      client
    );

    expect(result).toEqual(queuePayload);
    expect(calls[0]?.url).toBe(`${BASE}/queues/playMedia`);
  });

  test("get_configuration handler validates headers and calls the configuration endpoint", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { version: "1.0.0", intent: { playMedia: {} }, media: {} })
    );
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_configuration",
      { ...extensionHeaders, requestTimeout: 30, cacheControl: "no-store" },
      client
    );

    expect(result).toEqual({ version: "1.0.0", intent: { playMedia: {} }, media: {} });
    expect(calls[0]?.url).toBe(`${BASE}/configuration`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("play_media_on_queue");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        ...extensionHeaders,
        request: { version: "1.0.0", userActivity: userActivityPayload, constraints: {} },
        extra: true,
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        ...extensionHeaders,
        request: { version: "1.0.0", userActivity: userActivityPayload, constraints: {} },
      }).success
    ).toBe(true);
  });

  test("rejects a user agent that violates the AppleCloudExtension pattern", () => {
    const tool = MCP_TOOLS_BY_NAME.get("update_activity_on_queue");
    const parsed = tool?.inputSchema.safeParse({
      sessionId: "s",
      userAgent: "curl/8.0",
      acceptLanguage: "en-US",
      request: {
        version: "1.0.0",
        timestamp: "2024-01-01T00:00:00Z",
        report: "local.command.like",
        userActivity: userActivityPayload,
        constraints: {},
      },
    });
    expect(parsed?.success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("projects a tool input schema to JSON Schema for tools/list", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_configuration");
    expect(tool).toBeDefined();
    const schema = toolInputJsonSchema(tool as NonNullable<typeof tool>) as {
      type: string;
      properties: Record<string, unknown>;
      required: string[];
    };
    expect(schema.type).toBe("object");
    expect(Object.keys(schema.properties)).toContain("sessionId");
    expect(schema.required).toContain("userAgent");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-apple.com-sirikit-cloud-media-1.0.2-openapi", "test"))).toBe(
      true
    );
  });
});
