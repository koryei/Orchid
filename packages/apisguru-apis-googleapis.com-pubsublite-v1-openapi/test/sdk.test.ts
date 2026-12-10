import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const TOPIC = "projects/1/locations/us-central1/topics/orders";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("GET /v1/admin/{parent}/topics");
    expect(keys).toContain("POST /v1/topicStats/{topic}:computeTimeCursor");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("pubsublite."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTopic issues GET on the encoded resource path with common params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC }));
    const client = new OrchidClient({ fetch });
    const topic = await client.getTopic(TOPIC, { prettyPrint: true, quotaUser: "qa" });
    expect(topic.name).toBe(TOPIC);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://pubsublite.googleapis.com");
    expect(url.pathname).toBe("/v1/admin/projects/1/locations/us-central1/topics/orders");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("qa");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createTopic posts a JSON body plus topicId query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC }));
    const client = createClient({ fetch, accessToken: "token-123" });
    await client.createTopic("projects/1/locations/us-central1", { name: TOPIC }, { topicId: "orders" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("topicId")).toBe("orders");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: TOPIC });
  });

  test("updateTopic sends PATCH with updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC }));
    const client = new OrchidClient({ fetch });
    await client.updateTopic(TOPIC, { partitionConfig: { count: "3" } }, { updateMask: "partitionConfig" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("partitionConfig");
  });

  test("listTopics forwards pagination parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ topics: [{ name: TOPIC }], nextPageToken: "next" }));
    const client = new OrchidClient({ fetch });
    const page = await client.listTopics("projects/1/locations/us-central1", { pageSize: 5, pageToken: "abc" });
    expect(page.nextPageToken).toBe("next");
    expect(page.topics?.[0]?.name).toBe(TOPIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("abc");
  });

  test("deleteTopic returns an empty object payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteTopic(TOPIC);
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("computeHeadCursor posts the partition body", async () => {
    const { fetch, calls } = mockFetch(() => json({ headCursor: { offset: "42" } }));
    const client = new OrchidClient({ fetch });
    const res = await client.computeHeadCursor(TOPIC, { partition: "0" });
    expect(res.headCursor?.offset).toBe("42");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ partition: "0" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ name: TOPIC })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const topic = await client.getTopic(TOPIC);
    expect(topic.name).toBe(TOPIC);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listReservations("projects/1/locations/us-central1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTopic(TOPIC)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTopicPartitions(TOPIC)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTopic(TOPIC, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/admin/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getTopic(TOPIC)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_topic handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TOPIC }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_topic");
    if (!tool) {
      throw new Error("get_topic tool missing");
    }
    const result = await tool.handler({ name: TOPIC });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: TOPIC }));
    expect(calls).toHaveLength(1);
  });

  test("create_subscription passes query params and body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sub-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_subscription", {
      parent: "projects/1/locations/us-central1",
      subscriptionId: "sub-1",
      skipBacklog: true,
      body: { topic: TOPIC },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("subscriptionId")).toBe("sub-1");
    expect(url.searchParams.get("skipBacklog")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ topic: TOPIC });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_topic", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_topic", { name: TOPIC });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
    expect(server.name).toBe("apisguru-apis-googleapis.com-pubsublite-v1-openapi");
  });

  test("commit_cursor and compute_message_stats round-trip through the server", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":commitCursor") ? json({}) : json({ messageCount: "2", messageBytes: "128" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const committed = await server.callTool("commit_cursor", {
      subscription: "projects/1/locations/us-central1/subscriptions/sub-1",
      body: { partition: "0", cursor: { offset: "10" } },
    });
    expect(committed.isError).toBeUndefined();
    const stats = await server.callTool("compute_message_stats", {
      topic: TOPIC,
      body: { partition: "0", startCursor: { offset: "0" }, endCursor: { offset: "10" } },
    });
    expect(stats.isError).toBeUndefined();
    expect(JSON.parse(stats.content[0]?.text ?? "{}")).toEqual({ messageCount: "2", messageBytes: "128" });
    expect(calls).toHaveLength(2);
  });
});
