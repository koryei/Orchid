import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RedactClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RedactTransactionInput,
  createRedactMessageTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ detail: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const CREDENTIALS = { apiKey: "api-key", apiSecret: "api-secret" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /transaction", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/transaction");
    expect(endpoint?.operationId).toBe("redact-message");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/transaction");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("redact_message")?.operationId).toBe("redact-message");
  });
});

describe("RedactClient", () => {
  test("posts the transaction payload to the redact endpoint with basic auth", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch, credentials: CREDENTIALS });
    const result = await client.redactTransaction({ id: "209ab3c7536542b91e8b5aef032f6861", product: "sms" });

    expect(result.status).toBe(204);
    expect(result.body).toBeUndefined();
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://api.nexmo.com/v1/redact/transaction");
    expect(call?.authorization).toBe(`Basic ${btoa("api-key:api-secret")}`);
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      id: "209ab3c7536542b91e8b5aef032f6861",
      product: "sms",
      type: "outbound",
    });
  });

  test("honours an explicit inbound type and a custom base url", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = new RedactClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1/redact" });
    await client.redactTransaction({ id: "abc", product: "voice", type: "inbound" });

    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      id: "abc",
      product: "voice",
      type: "inbound",
    });
    expect(mock.calls[0]?.url).toBe("https://example.test/v1/redact/transaction");
    expect(mock.calls[0]?.authorization).toBeNull();
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ type: "rate", title: "Rate Limit Hit", detail: "slow down", instance: "x" }, 429, {
        "Retry-After": "0",
      }),
      emptyResponse(204),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.redactTransaction({ id: "abc", product: "sms" });

    expect(result.status).toBe(204);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ type: "invalid-id", title: "Invalid ID", detail: "missing", instance: "y" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.redactTransaction({ id: "abc", product: "sms" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json", 200)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.redactTransaction({ id: "abc", product: "sms" })).rejects.toBeInstanceOf(ApiError);
  });

  test("validates the transaction payload before issuing a request", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.redactTransaction({ id: "", product: "sms" }),
    ).rejects.toThrow("transaction.id is required");
    await expect(
      client.redactTransaction({ id: "abc", product: "fax" as "sms" }),
    ).rejects.toThrow("Unsupported product: fax");
    expect(mock.calls.length).toBe(0);

    await client.redactTransaction({ id: "abc", product: "messages" });
    expect(mock.calls.length).toBe(1);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.redactTransaction({ id: "abc", product: "sms" })).rejects.toThrow(
      "Invalid CRLF sequence in header value",
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("redact_message handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tool = createRedactMessageTool({ fetch: mock.fetch, credentials: CREDENTIALS });
    const parsed = tool.inputSchema.safeParse({ id: "abc", product: "verify", type: "outbound" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(204);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe("https://api.nexmo.com/v1/redact/transaction");
  });

  test("redact_message schema rejects an empty id", () => {
    const parsed = RedactTransactionInput.safeParse({ id: "", product: "sms" });
    expect(parsed.success).toBe(false);
  });

  test("redact_message schema rejects unknown properties and bad enums", () => {
    expect(RedactTransactionInput.safeParse({ id: "abc", product: "sms", extra: true }).success).toBe(false);
    expect(RedactTransactionInput.safeParse({ id: "abc", product: "fax" }).success).toBe(false);
  });
});
