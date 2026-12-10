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

const apiResponse = { count: 1, message: "ok", queues: [{ name: "orders" }] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /queues",
      "POST /queues",
      "DELETE /queues/{queueName}",
      "GET /queues/{queueName}/config",
      "PUT /queues/{queueName}/config",
      "GET /queues/{queueName}/data/{queueMessageId}",
      "GET /queues/{queueName}/messages",
      "POST /queues/{queueName}/messages",
      "DELETE /queues/{queueName}/messages/{queueMessageId}",
      "GET /status",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getListOfQueues decodes ApiResponse and hits /queues", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.getListOfQueues();
    expect(result).toEqual(apiResponse);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://apache.local/queues");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createQueue posts the Queue object as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const client = createClient({ fetch });
    await client.createQueue({ name: "orders" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "orders" });
  });

  test("deleteQueue encodes the queue name and forwards the confirm flag", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const client = new OrchidClient({ fetch });
    await client.deleteQueue("order queues/1", { confirm: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/queues/order%20queues%2F1");
    expect(url.searchParams.get("confirm")).toBe("true");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getQueueConfig and updateQueueConfig hit the config path with GET and PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getQueueConfig("orders");
    await client.updateQueueConfig("orders", { name: "orders-v2" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/queues/orders/config");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "orders-v2" });
  });

  test("getMessageData builds the nested data path", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const client = new OrchidClient({ fetch });
    await client.getMessageData("orders", "msg-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/queues/orders/data/msg-1");
  });

  test("getNextMessages forwards the count query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const client = new OrchidClient({ fetch });
    await client.getNextMessages("orders", { count: "5" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/queues/orders/messages");
    expect(url.searchParams.get("count")).toBe("5");
  });

  test("sendMessageBinary posts the payload with the requested content type", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const client = new OrchidClient({ fetch });
    await client.sendMessageBinary("orders", "hello", {
      contentType: "application/octet-stream",
      regions: "eu",
      delay: "10",
      expiration: "60",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("contentType")).toBe("application/octet-stream");
    expect(url.searchParams.get("regions")).toBe("eu");
    expect(url.searchParams.get("delay")).toBe("10");
    expect(url.searchParams.get("expiration")).toBe("60");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.body).toBe("hello");
  });

  test("ackMessage deletes the in-flight message", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const client = new OrchidClient({ fetch });
    await client.ackMessage("orders", "msg-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/queues/orders/messages/msg-1");
  });

  test("status returns the raw status object", async () => {
    const { fetch } = mockFetch(() => json({ status: "UP" }));
    const client = new OrchidClient({ fetch });
    await expect(client.status()).resolves.toEqual({ status: "UP" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(apiResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getListOfQueues()).resolves.toEqual(apiResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.status().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad queue" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getListOfQueues()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getListOfQueues()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getListOfQueues({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and empty path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/queues")).toThrow("Unsupported protocol");
    expect(() => client.deleteQueue("")).toThrow("must not be empty");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(apiResponse));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getListOfQueues()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the matching SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(apiResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const invocations: [string, unknown][] = [
      ["get_list_of_queues", {}],
      ["create_queue", { queue: { name: "orders" } }],
      ["delete_queue", { queueName: "orders", confirm: true }],
      ["get_queue_config", { queueName: "orders" }],
      ["update_queue_config", { queueName: "orders", queue: { name: "orders" } }],
      ["get_message_data", { queueName: "orders", queueMessageId: "m1" }],
      ["get_next_messages", { queueName: "orders", count: "2" }],
      ["send_message_binary", { queueName: "orders", data: "payload", contentType: "text/plain" }],
      ["ack_message", { queueName: "orders", queueMessageId: "m1" }],
      ["status", {}],
    ];
    for (const [name, input] of invocations) {
      const tool = byName.get(name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content).toHaveLength(1);
    }
    expect(calls).toHaveLength(invocations.length);
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "POST",
      "DELETE",
      "GET",
      "PUT",
      "GET",
      "GET",
      "POST",
      "DELETE",
      "GET",
    ]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad queue" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_next_messages", { queueName: "orders", count: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_queue_config", { queueName: "orders" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
