import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LexRuntimeV2ApiError,
  LexRuntimeV2Client,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SESSION_PATH_TEMPLATE,
  appendQuery,
  createClient,
  encodePathSegment,
  expandPath,
  resolveSameOrigin,
  sanitizeHeaderValue,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://runtime-v2-lex.us-east-1.amazonaws.com";
const SESSION_PATH =
  "/bots/ABCDEFGHIJ/botAliases/live/botLocales/en_US/sessions/user-42.session:1";

const session = {
  botId: "ABCDEFGHIJ",
  botAliasId: "live",
  localeId: "en_US",
  sessionId: "user-42.session:1",
};

describe("LexRuntimeV2Client", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/bots")).toBe(`${BASE}/bots`);
    expect(new LexRuntimeV2Client({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://runtime-v2-lex.eu-west-1.amazonaws.com/"
    );
  });

  test("getSession issues a GET on the session path with no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ sessionId: "user-42.session:1", messages: [] })
    );
    const client = new LexRuntimeV2Client({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 x" },
    });

    const res = await client.getSession(session);

    expect(res.sessionId).toBe("user-42.session:1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${SESSION_PATH}`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 x");
    expect(call.body).toBeUndefined();
  });

  test("deleteSession issues a DELETE on the session path", async () => {
    const { fetch, calls } = mockFetch(() => json({ sessionId: "user-42.session:1" }));
    const client = new LexRuntimeV2Client({ fetch });

    const res = await client.deleteSession(session);

    expect(res.sessionId).toBe("user-42.session:1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}${SESSION_PATH}`);
    expect(call.body).toBeUndefined();
  });

  test("putSession POSTs the session state and sets the response content type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ audioStream: "AAA=" }));
    const client = new LexRuntimeV2Client({ fetch });

    const res = await client.putSession({
      ...session,
      sessionState: { dialogAction: { type: "ElicitIntent" }, sessionAttributes: { a: "b" } },
      messages: [{ contentType: "PlainText", content: "Hello" }],
      requestAttributes: { k: "v" },
      responseContentType: "text/plain; charset=utf-8",
    });

    expect(res.audioStream).toBe("AAA=");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}${SESSION_PATH}`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("ResponseContentType")).toBe("text/plain; charset=utf-8");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      sessionState: { dialogAction: { type: "ElicitIntent" }, sessionAttributes: { a: "b" } },
      messages: [{ contentType: "PlainText", content: "Hello" }],
      requestAttributes: { k: "v" },
    });
  });

  test("recognizeText POSTs text and session state to the /text sub-resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ messages: [{ contentType: "PlainText", content: "Hi" }], sessionId: "s1" })
    );
    const client = new LexRuntimeV2Client({ fetch });

    const res = await client.recognizeText({
      ...session,
      text: "I want to order a pizza",
      sessionState: { intent: { name: "OrderPizza" } },
      requestAttributes: { channel: "chat" },
    });

    expect(res.messages?.[0]?.content).toBe("Hi");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}${SESSION_PATH}/text`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      text: "I want to order a pizza",
      sessionState: { intent: { name: "OrderPizza" } },
      requestAttributes: { channel: "chat" },
    });
  });

  test("recognizeUtterance sends lex headers and the input stream body", async () => {
    const { fetch, calls } = mockFetch(() => json({ audioStream: "UklGRg==" }));
    const client = new LexRuntimeV2Client({ fetch });

    const res = await client.recognizeUtterance({
      ...session,
      contentType: "text/plain; charset=utf-8",
      inputStream: "aGVsbG8=",
      sessionStateHeader: "H4sIAAAA",
      requestAttributesHeader: "H4sIBBBB",
      responseContentType: "audio/mpeg",
    });

    expect(res.audioStream).toBe("UklGRg==");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}${SESSION_PATH}/utterance%23Content-Type`);
    expect(call.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(call.headers.get("x-amz-lex-session-state")).toBe("H4sIAAAA");
    expect(call.headers.get("x-amz-lex-request-attributes")).toBe("H4sIBBBB");
    expect(call.headers.get("Response-Content-Type")).toBe("audio/mpeg");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ inputStream: "aGVsbG8=" });
  });

  test("retries on a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ sessionId: "s1" });
    });
    const client = new LexRuntimeV2Client({ fetch, maxRetries: 2 });

    const res = await client.getSession(session);

    expect(res.sessionId).toBe("s1");
    expect(calls).toHaveLength(2);
  });

  test("throws LexRuntimeV2ApiError with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Bot not found" }, 404));
    const client = new LexRuntimeV2Client({ fetch });

    let caught: unknown;
    try {
      await client.getSession(session);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LexRuntimeV2ApiError);
    const apiError = caught as LexRuntimeV2ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("Bot not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new LexRuntimeV2Client({ fetch, maxRetries: 1, baseDelayMs: 1 });

    await expect(client.deleteSession(session)).rejects.toBeInstanceOf(LexRuntimeV2ApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LexRuntimeV2Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getSession(session)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LexRuntimeV2Client({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteSession(session)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/bots")).toBe(`${BASE}/bots`);
  });

  test("path helpers reject traversal and keep identifier characters literal", () => {
    expect(encodePathSegment("user-42.session:1")).toBe("user-42.session:1");
    expect(() => encodePathSegment("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("%2e%2e")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("a/b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("")).toThrow(/Empty path parameter/);
    expect(encodePathSegment("a b")).toBe("a%20b");
    expect(encodePathSegment("a?b#c")).toBe("a%3Fb%23c");
    expect(expandPath("/bots/{botId}", { botId: "ABCDEFGHIJ" })).toBe("/bots/ABCDEFGHIJ");
    expect(() => expandPath("/bots/{botId}", {})).toThrow(/Missing required/);
    expect(appendQuery("/x", { a: undefined })).toBe("/x");
    expect(appendQuery("/x", { a: 5 })).toBe("/x?a=5");
    expect(appendQuery("/x?a=1", { b: true })).toBe("/x?a=1&b=true");
    expect(sanitizeHeaderValue("ok")).toBe("ok");
    expect(() => sanitizeHeaderValue("bad\r\ninjected")).toThrow(/CRLF/);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const expanded = expandPath(endpoint.path, {
        botId: "ABCDEFGHIJ",
        botAliasId: "live",
        localeId: "en_US",
        sessionId: "user-42.session:1",
      });
      const url = new URL(client.buildUrl(expanded));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 5 unique operations matching OPERATION_IDS", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(OPERATION_IDS).toHaveLength(5);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(5);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([...OPERATION_IDS]);
    const expected = [
      `DELETE ${SESSION_PATH_TEMPLATE}`,
      `GET ${SESSION_PATH_TEMPLATE}`,
      `POST ${SESSION_PATH_TEMPLATE}`,
      `POST ${SESSION_PATH_TEMPLATE}/text`,
      `POST ${SESSION_PATH_TEMPLATE}/utterance#Content-Type`,
    ];
    expect([...keys].sort()).toEqual([...expected].sort());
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
    const getSession = findTool("GetSession");
    expect(getSession).toBeDefined();
    expect(getSession?.inputSchema.safeParse({}).success).toBe(false);
    expect(getSession?.inputSchema.safeParse(session).success).toBe(true);
    expect(getSession?.inputSchema.safeParse({ ...session, botId: "short" }).success).toBe(false);
    expect(getSession?.inputSchema.safeParse({ ...session, sessionId: "bad id" }).success).toBe(
      false
    );
    const putSession = findTool("PutSession");
    expect(putSession?.inputSchema.safeParse(session).success).toBe(false);
    expect(
      putSession?.inputSchema.safeParse({
        ...session,
        sessionState: { dialogAction: { type: "Nope" } },
      }).success
    ).toBe(false);
    expect(
      putSession?.inputSchema.safeParse({
        ...session,
        sessionState: { dialogAction: { type: "ElicitSlot", slotToElicit: "city" } },
      }).success
    ).toBe(true);
    expect(findTool("RecognizeUtterance")?.inputSchema.safeParse({ ...session }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ sessionId: "user-42.session:1" }));
    const client = new LexRuntimeV2Client({ fetch });

    const res = await callTool("GetSession", { ...session }, client);
    const got = res as { sessionId?: string };

    expect(got.sessionId).toBe("user-42.session:1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${SESSION_PATH}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LexRuntimeV2Client({ fetch });

    await expect(callTool("DeleteSession", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
