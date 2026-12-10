import { describe, expect, test } from "bun:test";
import { ApiError, ConversionClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  SmsConversionInput,
  VoiceConversionInput,
  createSmsConversionTool,
  createVoiceConversionTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const OK_BODY = { request_id: "00A0B0C0", status: "0" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const PARAMS = {
  messageId: "00A0B0C0",
  delivered: true,
  timestamp: "2020-01-01 12:00:00",
} as const;

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /sms and POST /voice", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(["POST /sms", "POST /voice"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
    }

    const toolKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(["POST /sms", "POST /voice"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("sms_conversion")?.path).toBe("/sms");
    expect(findTool("voice_conversion")?.path).toBe("/voice");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("ConversionClient", () => {
  test("smsConversion posts message-id, delivered and timestamp", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.smsConversion({ ...PARAMS });

    expect(result.request_id).toBe("00A0B0C0");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.nexmo.com");
    expect(url.pathname).toBe("/conversions/sms");
    expect(url.searchParams.get("message-id")).toBe("00A0B0C0");
    expect(url.searchParams.get("delivered")).toBe("true");
    expect(url.searchParams.get("timestamp")).toBe("2020-01-01 12:00:00");
  });

  test("voiceConversion encodes the numeric delivered flag and credentials", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const client = new ConversionClient({
      fetch: mock.fetch,
      apiKey: "key123",
      apiSecret: "secret456",
      baseUrl: "https://example.test/conversions",
    });
    await client.voiceConversion({ ...PARAMS, delivered: 0 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/conversions/voice");
    expect(url.searchParams.get("delivered")).toBe("0");
    expect(url.searchParams.get("api_key")).toBe("key123");
    expect(url.searchParams.get("api_secret")).toBe("secret456");
    expect(url.searchParams.has("sig")).toBe(false);
  });

  test("prefers the signature parameter over api_secret when provided", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key123", apiSecret: "secret456", signature: "abc" });
    await client.smsConversion({ ...PARAMS });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("sig")).toBe("abc");
    expect(url.searchParams.has("api_secret")).toBe(false);
  });

  test("rejects a malformed timestamp before requesting", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.smsConversion({ ...PARAMS, timestamp: "2020-01-01T12:00:00" })).rejects.toThrow(
      "timestamp must match yyyy-MM-dd HH:mm:ss"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an impossible calendar date", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.voiceConversion({ ...PARAMS, timestamp: "2020-02-31 12:00:00" })).rejects.toThrow(
      "timestamp is not a valid calendar date/time"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty message id", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.smsConversion({ ...PARAMS, messageId: "   " })).rejects.toThrow(
      "messageId must not be empty"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(OK_BODY)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.smsConversion({ ...PARAMS });

    expect(result.status).toBe("0");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(OK_BODY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.voiceConversion({ ...PARAMS });

    expect(result.request_id).toBe("00A0B0C0");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "wrong credentials" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.smsConversion({ ...PARAMS })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.voiceConversion({ ...PARAMS })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.smsConversion({ ...PARAMS })).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("sms_conversion handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const tool = createSmsConversionTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...PARAMS, delivered: 1 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.request_id).toBe("00A0B0C0");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/conversions/sms");
    expect(url.searchParams.get("delivered")).toBe("1");
  });

  test("voice_conversion handler forwards messageId and timestamp", async () => {
    const mock = makeFetch([jsonResponse(OK_BODY)]);
    const tool = createVoiceConversionTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...PARAMS, delivered: false });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/conversions/voice");
    expect(url.searchParams.get("message-id")).toBe("00A0B0C0");
    expect(url.searchParams.get("delivered")).toBe("false");
  });

  test("schemas reject an invalid delivered value and an invalid timestamp", () => {
    expect(SmsConversionInput.safeParse({ ...PARAMS, delivered: "yes" }).success).toBe(false);
    expect(VoiceConversionInput.safeParse({ ...PARAMS, timestamp: "yesterday" }).success).toBe(false);
  });

  test("schemas reject unknown properties and missing required fields", () => {
    expect(SmsConversionInput.safeParse({ ...PARAMS, unexpected: true }).success).toBe(false);
    expect(VoiceConversionInput.safeParse({ delivered: true, timestamp: PARAMS.timestamp }).success).toBe(false);
  });
});
