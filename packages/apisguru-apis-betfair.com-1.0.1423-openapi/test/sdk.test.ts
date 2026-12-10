import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  BetfairStreamClient,
  BetfairStreamError,
  SDK_ENDPOINTS,
  buildUrl,
  type AllRequestTypesExample,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, parseResponseMessage } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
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
      body: init?.body,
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

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; sessionToken?: string } = {}
): BetfairStreamClient {
  return new BetfairStreamClient({
    baseUrl: "https://stream-api.betfair.com/api",
    appKey: "test-app-key",
    sessionToken: extra.sessionToken ?? "test-session",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const authRequest: AllRequestTypesExample = {
  opTypes: "authentication",
  authentication: { op: "authentication", id: 1, appKey: "test-app-key", session: "test-session" },
};

describe("BetfairStreamClient", () => {
  test("sendMessage posts the request envelope to /request with auth headers", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { op: "connection", connection: { connectionId: "conn-1" } })
    );
    const client = makeClient(fetch);
    const response = await client.sendMessage(authRequest);
    expect(response.connection?.connectionId).toBe("conn-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://stream-api.betfair.com/api/request");
    expect(calls[0]?.headers.get("X-Application")).toBe("test-app-key");
    expect(calls[0]?.headers.get("X-Authentication")).toBe("test-session");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(authRequest);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(503, { op: "status", status: { statusCode: "FAILURE" } })
        : jsonResponse(200, { op: "status", status: { statusCode: "SUCCESS" } })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const response = await client.sendMessage({ opTypes: "heartbeat", heartbeat: { op: "heartbeat", id: 2 } });
    expect(response.status?.statusCode).toBe("SUCCESS");
    expect(calls).toHaveLength(2);
  });

  test("honours the Retry-After header before retrying a 429", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "too many requests" }, { "Retry-After": "0" })
        : jsonResponse(200, { op: "connection", connection: { connectionId: "conn-2" } })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const response = await client.sendMessage({ opTypes: "heartbeat", heartbeat: {} });
    expect(response.connection?.connectionId).toBe("conn-2");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a BetfairStreamError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(400, { op: "status", status: { statusCode: "FAILURE", errorCode: "INVALID_INPUT" } })
    );
    const client = makeClient(fetch);
    const err = await client.sendMessage(authRequest).catch((e: unknown) => e);
    expect(err instanceof BetfairStreamError).toBe(true);
    const streamError = err as BetfairStreamError;
    expect(streamError.status).toBe(400);
    expect((streamError.body as { status: { errorCode: string } }).status.errorCode).toBe("INVALID_INPUT");
  });

  test("getSessionToken refreshes the session header on every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { op: "connection", connection: {} }));
    let counter = 0;
    const client = new BetfairStreamClient({
      fetch,
      appKey: "test-app-key",
      maxRetries: 0,
      getSessionToken: () => {
        counter += 1;
        return `session-${counter}`;
      },
    });
    await client.sendMessage({ opTypes: "heartbeat", heartbeat: {} });
    await client.sendMessage({ opTypes: "heartbeat", heartbeat: {} });
    expect(calls[0]?.headers.get("X-Authentication")).toBe("session-1");
    expect(calls[1]?.headers.get("X-Authentication")).toBe("session-2");
  });

  test("streamMessages parses CRLF-delimited messages split across chunks", async () => {
    const chunks = [
      '{"op":"connection","connection":{"connectionId":"c1"}}\r',
      '\n{"op":"mcm","marketChangeMessage":{"ct":"SUB_IMAGE","mc":[{"id":"1.1' ,
      '2345"}]}}\r\n',
    ];
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      },
    });
    const { fetch } = mockTransport(() => new Response(stream, { status: 200 }));
    const client = makeClient(fetch);
    const messages = [];
    for await (const message of client.streamMessages(authRequest)) {
      messages.push(message);
    }
    expect(messages).toHaveLength(2);
    expect(messages[0]?.connection?.connectionId).toBe("c1");
    expect(messages[1]?.marketChangeMessage?.mc?.[0]?.id).toBe("1.12345");
  });

  test("streamMessages rejects a non-2xx stream response", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { status: { errorCode: "INVALID_SESSION_INFORMATION" } }));
    const client = makeClient(fetch);
    const iterate = async (): Promise<void> => {
      for await (const _message of client.streamMessages(authRequest)) {
        // drain
      }
    };
    await expect(iterate()).rejects.toBeInstanceOf(BetfairStreamError);
  });
});

describe("buildUrl", () => {
  test("joins the base path and appends query strings", () => {
    const url = buildUrl("https://stream-api.betfair.com/api", "/request", undefined, { heartbeatMs: 500, clk: undefined });
    expect(url).toBe("https://stream-api.betfair.com/api/request?heartbeatMs=500");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://stream-api.betfair.com/api", "/{path}", { path: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/request")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://stream-api.betfair.com/api", "/{id}")).toThrow("Missing required path parameter");
  });
});

describe("MCP tools", () => {
  test("exposes a tool for every SDK endpoint with schema and handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    expect(MCP_TOOLS.length).toBeGreaterThanOrEqual(SDK_ENDPOINTS.length);
  });

  test("send_request handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { op: "connection", connection: { connectionId: "c9" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("send_request", { body: authRequest }, client);
    expect(result).toEqual({ op: "connection", connection: { connectionId: "c9" } });
    expect(calls[0]?.url).toBe("https://stream-api.betfair.com/api/request");
  });

  test("stream_responses handler collects streamed messages up to the limit", async () => {
    const body = '{"op":"status","status":{"statusCode":"SUCCESS"}}\r\n{"op":"status","status":{"statusCode":"SUCCESS"}}\r\n';
    const { fetch } = mockTransport(() => new Response(body, { status: 200 }));
    const client = makeClient(fetch);
    const result = (await callMcpTool("stream_responses", { body: authRequest, maxMessages: 1 }, client)) as unknown[];
    expect(result).toHaveLength(1);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("send_request");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: {}, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: authRequest }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("parseResponseMessage validates a market change response", () => {
    const parsed = parseResponseMessage({
      opTypes: "mcm",
      marketChangeMessage: { ct: "SUB_IMAGE", mc: [{ id: "1.123", rc: [{ id: 42, ltp: 2.5 }] }] },
    });
    expect(parsed.marketChangeMessage?.mc?.[0]?.rc?.[0]?.ltp).toBe(2.5);
    expect(() => parseResponseMessage({ opTypes: "bogus" })).toThrow();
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-betfair.com-1.0.1423-openapi", "test"))).toBe(true);
  });
});
