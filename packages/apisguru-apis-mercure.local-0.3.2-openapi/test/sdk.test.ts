import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  MercureClient,
  createClient,
  type Subscriptions,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  publishInput,
  subscribeInput,
  subscriptionInput,
  topicSubscriptionsInput,
} from "../src/mcp.js";
import { EventStreamDecoder } from "../src/stream.js";
import { collectEvents } from "../src/tail-tmp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  authorization: string | null;
  cookie: string | null;
  accept: string | null;
  lastEventId: string | null;
  body: string | null;
}

const SUBSCRIPTIONS: Subscriptions = {
  "@context": "https://mercure.rocks/",
  id: "/.well-known/mercure/subscriptions",
  type: "Subscriptions",
  lastEventID: "urn:uuid:5e94c686-2c0b-4f9b-958c-92ccc3bbb4eb",
  subscriptions: [
    {
      id: "/.well-known/mercure/subscriptions/1",
      type: "Subscription",
      topic: "https://example.com/books/1",
      subscriber: "urn:uuid:bb3de268-05b0-4c65-b44e-8f9acefc29d6",
      active: true,
      lastEventID: "urn:uuid:5e94c686-2c0b-4f9b-958c-92ccc3bbb4eb",
      "@context": "https://mercure.rocks/",
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/ld+json", ...headers },
  });
}

function streamResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      authorization: headers.get("Authorization"),
      cookie: headers.get("Cookie"),
      accept: headers.get("Accept"),
      lastEventId: headers.get("Last-Event-ID"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /.well-known/mercure",
      "POST /.well-known/mercure",
      "GET /.well-known/mercure/subscriptions",
      "GET /.well-known/mercure/subscriptions/{topic}",
      "GET /.well-known/mercure/subscriptions/{topic}/{subscriber}",
    ]);
  });

  test("MCP_TOOLS covers the same operations with strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(5);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("mercure_publish")?.path).toBe("/.well-known/mercure");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("MercureClient", () => {
  test("subscribe streams topics as repeated query parameters and parses events", async () => {
    const mock = makeFetch([
      streamResponse([
        "id: 1\nevent: message\ndata: hello\n\n",
        "id: 2\ndata: wor",
        "ld\n\n",
        "data: tail",
      ]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://hub.test" });
    const events: string[] = [];
    const stream = await client.subscribe(
      { topic: ["https://example.com/books/1", "https://example.com/books/{id}"], lastEventId: "urn:uuid:1" },
      { onEvent: (event) => events.push(`${event.id ?? "-"}:${event.event ?? "-"}:${event.data}`) }
    );

    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("text/event-stream");
    expect(call?.lastEventId).toBe("urn:uuid:1");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://hub.test");
    expect(url.pathname).toBe("/.well-known/mercure");
    expect(url.searchParams.getAll("topic")).toEqual([
      "https://example.com/books/1",
      "https://example.com/books/{id}",
    ]);
    expect(events).toEqual(["1:message:hello", "2:-:world", "-:-:tail"]);
    expect(stream).toContain("data: tail");
  });

  test("subscribe throws ApiError on an unauthorized response", async () => {
    const mock = makeFetch([new Response("unauthorized", { status: 401 })]);
    const client = createClient({ fetch: mock.fetch });
    await expect(client.subscribe({ topic: ["https://example.com/1"] })).rejects.toBeInstanceOf(ApiError);
  });

  test("publish posts a form body with every supplied field", async () => {
    const mock = makeFetch([
      new Response("urn:uuid:42", { status: 200, headers: { "Content-Type": "text/plain" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://hub.test" });
    const id = await client.publish({
      topic: ["https://example.com/books/1", "https://example.com/books/1/alt"],
      data: JSON.stringify({ title: "Mercure" }),
      id: "urn:uuid:42",
      private: true,
      retry: 500,
      type: "message",
    });

    expect(id).toBe("urn:uuid:42");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.getAll("topic")).toEqual(["https://example.com/books/1", "https://example.com/books/1/alt"]);
    expect(form.get("data")).toBe(JSON.stringify({ title: "Mercure" }));
    expect(form.get("id")).toBe("urn:uuid:42");
    expect(form.get("private")).toBe("true");
    expect(form.get("retry")).toBe("500");
    expect(form.get("type")).toBe("message");
  });

  test("publish omits optional fields that were not provided", async () => {
    const mock = makeFetch([new Response("urn:uuid:7", { status: 200 })]);
    const client = new MercureClient({ fetch: mock.fetch });
    await client.publish({ topic: ["https://example.com/1"], data: "x" });

    const form = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect([...form.keys()]).toEqual(["topic", "data"]);
  });

  test("subscription API methods hit their exact paths and parse JSON-LD", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTIONS), jsonResponse(SUBSCRIPTIONS), jsonResponse(SUBSCRIPTIONS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://hub.test" });

    const all = await client.getSubscriptions();
    const byTopic = await client.getSubscriptionsByTopic("https://example.com/books/1");
    const one = await client.getSubscription("https://example.com/books/1", "urn:uuid:bb3de268");

    expect(all.subscriptions.length).toBe(1);
    expect(byTopic.type).toBe("Subscriptions");
    expect(one.subscriptions[0]?.active).toBe(true);
    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/.well-known/mercure/subscriptions",
      "/.well-known/mercure/subscriptions/https%3A%2F%2Fexample.com%2Fbooks%2F1",
      "/.well-known/mercure/subscriptions/https%3A%2F%2Fexample.com%2Fbooks%2F1/urn%3Auuid%3Abb3de268",
    ]);
  });

  test("subscription API rejects dot path segments before any request", () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTIONS)]);
    const client = createClient({ fetch: mock.fetch });
    expect(() => client.getSubscriptionsByTopic("..")).toThrow("Invalid path segment");
    expect(() => client.getSubscription(".", "urn:uuid:1")).toThrow("Invalid path segment");
    expect(mock.calls.length).toBe(0);
  });

  test("sends bearer token and mercureAuthorization cookie when configured", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTIONS)]);
    const client = createClient({ fetch: mock.fetch, bearerToken: "jwt-token", cookie: "cookie-jwt" });
    await client.getSubscriptions();

    expect(mock.calls[0]?.authorization).toBe("Bearer jwt-token");
    expect(mock.calls[0]?.cookie).toBe("mercureAuthorization=cookie-jwt");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SUBSCRIPTIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getSubscriptions();

    expect(result.type).toBe("Subscriptions");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "bad gateway" }, 502),
      jsonResponse(SUBSCRIPTIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getSubscriptions();

    expect(result.subscriptions.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: 400, message: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSubscriptions()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([
      new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSubscriptions()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTIONS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://hub.test" });

    await expect(client.getSubscriptions()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTIONS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getSubscriptions()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("streaming helpers", () => {
  test("EventStreamDecoder parses events split across byte chunks", () => {
    const events: string[] = [];
    const decoder = new EventStreamDecoder((event) => events.push(`${event.id ?? "-"}:${event.data}`));
    const encoder = new TextEncoder();
    decoder.push(encoder.encode("id: 1\nda"));
    decoder.push(encoder.encode("ta: a\n\nid: 2\ndata: b\n\n"));
    decoder.flush();
    expect(events).toEqual(["1:a", "2:b"]);
  });

  test("collectEvents dispatches a trailing event without a blank line", () => {
    expect(collectEvents("id: 9\ndata: last")).toEqual([{ id: "9", data: "last" }]);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK method", async () => {
    const mock = makeFetch([
      streamResponse(["data: one\n\n"]),
      new Response("urn:uuid:1", { status: 200 }),
      jsonResponse(SUBSCRIPTIONS),
      jsonResponse(SUBSCRIPTIONS),
      jsonResponse(SUBSCRIPTIONS),
    ]);
    const server = createMcpServer({ fetch: mock.fetch, baseUrl: "https://hub.test" });
    const argsByTool: Record<string, unknown> = {
      mercure_subscribe: { topic: ["https://example.com/1"] },
      mercure_publish: { topic: ["https://example.com/1"], data: "hello" },
      mercure_list_subscriptions: {},
      mercure_topic_subscriptions: { topic: "https://example.com/1" },
      mercure_subscription: { topic: "https://example.com/1", subscriber: "urn:uuid:1" },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    const calledPaths = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(calledPaths).toEqual([
      "GET /.well-known/mercure",
      "POST /.well-known/mercure",
      "GET /.well-known/mercure/subscriptions",
      "GET /.well-known/mercure/subscriptions/https%3A%2F%2Fexample.com%2F1",
      "GET /.well-known/mercure/subscriptions/https%3A%2F%2Fexample.com%2F1/urn%3Auuid%3A1",
    ]);
  });

  test("subscribe tool returns parsed events alongside the raw stream", async () => {
    const mock = makeFetch([streamResponse(["id: 1\ndata: hello\n\n"])]);
    const tools = createTools(new MercureClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "mercure_subscribe");
    expect(tool).toBeDefined();

    const result = (await tool?.handler({ topic: ["https://example.com/1"] })) as {
      stream: string;
      events: { id?: string; data: string }[];
    };
    expect(result.stream).toBe("id: 1\ndata: hello\n\n");
    expect(result.events).toEqual([{ id: "1", data: "hello" }]);
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTIONS)]);
    const tools = createTools(new MercureClient({ fetch: mock.fetch }));
    const publish = tools.find((entry) => entry.name === "mercure_publish");
    expect(publish).toBeDefined();

    await expect(publish?.handler({ topic: [] })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTIONS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("subscribe schema requires a non-empty topic array and rejects unknown properties", () => {
    expect(subscribeInput.safeParse({}).success).toBe(false);
    expect(subscribeInput.safeParse({ topic: [] }).success).toBe(false);
    expect(subscribeInput.safeParse({ topic: ["https://x.test"], extra: 1 }).success).toBe(false);
    expect(subscribeInput.safeParse({ topic: ["https://x.test"], lastEventId: "urn:uuid:1" }).success).toBe(true);
  });

  test("publish schema requires data and validates retry", () => {
    expect(publishInput.safeParse({ topic: ["https://x.test"] }).success).toBe(false);
    expect(publishInput.safeParse({ topic: ["https://x.test"], data: "x", retry: -1 }).success).toBe(false);
    expect(publishInput.safeParse({ topic: ["https://x.test"], data: "x", retry: 1.5 }).success).toBe(false);
    expect(publishInput.safeParse({ topic: ["https://x.test"], data: "x", private: true }).success).toBe(true);
  });

  test("path schemas reject dot segments and empty values", () => {
    expect(topicSubscriptionsInput.safeParse({ topic: "" }).success).toBe(false);
    expect(topicSubscriptionsInput.safeParse({ topic: ".." }).success).toBe(false);
    expect(topicSubscriptionsInput.safeParse({ topic: "https://x.test" }).success).toBe(true);
    expect(subscriptionInput.safeParse({ topic: "https://x.test" }).success).toBe(false);
    expect(subscriptionInput.safeParse({ topic: "https://x.test", subscriber: "." }).success).toBe(false);
  });
});
