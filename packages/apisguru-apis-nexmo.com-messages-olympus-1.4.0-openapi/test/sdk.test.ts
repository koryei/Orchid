import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const messageUuid = "aaaaaaaa-bbbb-cccc-dddd-0123456789ab";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sendMessage posts JSON to the API root and returns the message UUID", async () => {
    const { fetch, calls } = mockFetch(() => json({ message_uuid: messageUuid }, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.sendMessage({
      from: "447700900001",
      to: "447700900000",
      channel: "sms",
      message_type: "text",
      text: "Hello",
    });
    expect(result.message_uuid).toBe(messageUuid);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.nexmo.com/v1/messages/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      from: "447700900001",
      to: "447700900000",
      channel: "sms",
      message_type: "text",
      text: "Hello",
    });
  });

  test("bearer token is sent as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ message_uuid: messageUuid }, 202));
    const client = createClient({ fetch, accessToken: "jwt-token" });
    await client.sendMessage({ from: "1", to: "2", channel: "whatsapp", message_type: "text" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
  });

  test("API key and secret are combined into HTTP basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ message_uuid: messageUuid }, 202));
    const client = new OrchidClient({ fetch, apiKey: "key", apiSecret: "secret" });
    await client.sendMessage({ from: "1", to: "2", channel: "mms", message_type: "image" });
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("key:secret")}`);
  });

  test("rejects requests missing required fields before calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ message_uuid: messageUuid }, 202));
    const client = new OrchidClient({ fetch });
    await expect(
      client.sendMessage({ from: "", to: "2", channel: "sms", message_type: "text" })
    ).rejects.toThrow("Missing required field: from");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ title: "Rate Limit Hit" }, 429, { "Retry-After": "0" })
        : json({ message_uuid: messageUuid }, 202)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.sendMessage({
      from: "1",
      to: "2",
      channel: "sms",
      message_type: "text",
    });
    expect(result.message_uuid).toBe(messageUuid);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Internal error" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .sendMessage({ from: "1", to: "2", channel: "sms", message_type: "text" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "Internal error" });
    }
    expect(calls).toHaveLength(2);
  });

  test("surfaces 422 validation errors without retrying", async () => {
    const body = {
      type: "https://developer.nexmo.com/api-errors/messages-olympus#1150",
      title: "Invalid params",
      detail: "The value of one or more parameters is invalid.",
      instance: "bf0ca0bf927b3b52e3cb03217e1a1ddf",
      invalid_parameters: [{ name: "image.url", reason: "is required." }],
    };
    const { fetch, calls } = mockFetch(() => json(body, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .sendMessage({ from: "1", to: "2", channel: "mms", message_type: "image" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(422);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 202 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.sendMessage({ from: "1", to: "2", channel: "sms", message_type: "text" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.sendMessage(
        { from: "1", to: "2", channel: "sms", message_type: "text" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("send_message handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ message_uuid: messageUuid }, 202));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "send_message");
    if (!tool) {
      throw new Error("send_message tool missing");
    }
    const result = await tool.handler({
      from: "447700900001",
      to: "447700900000",
      channel: "viber_service",
      message_type: "text",
      text: "Hi",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ message_uuid: messageUuid }));
    expect(calls[0]?.method).toBe("POST");
  });

  test("send_message validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ type: "unathorized", title: "Unauthorized", detail: "bad", instance: "x" }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("send_message", { from: "1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("send_message", {
      from: "1",
      to: "2",
      channel: "sms",
      message_type: "text",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
