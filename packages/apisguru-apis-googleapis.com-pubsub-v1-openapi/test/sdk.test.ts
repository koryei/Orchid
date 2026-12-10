import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PubSubClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://pubsub.googleapis.com";

describe("endpoint manifest", () => {
  test("covers the full Pub/Sub surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("pubsub.projects.topics.get")).toEqual({
      method: "GET",
      path: "/v1/{topic}",
      operationId: "pubsub.projects.topics.get",
    });
    expect(byId.get("pubsub.projects.schemas.commit")?.method).toBe("POST");
    expect(byId.get("pubsub.projects.schemas.commit")?.path).toBe("/v1/{name}:commit");
    expect(byId.get("pubsub.projects.topics.create")?.method).toBe("PUT");
    expect(byId.get("pubsub.projects.topics.patch")?.method).toBe("PATCH");
    expect(byId.get("pubsub.projects.snapshots.list")?.path).toBe("/v1/{project}/snapshots");
  });
});

describe("PubSubClient", () => {
  test("getTopic calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/topics/orders" }));
    const client = new PubSubClient({ fetch });
    const topic = await client.getTopic("projects/demo/topics/orders");
    expect(topic).toEqual({ name: "projects/demo/topics/orders" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/topics/orders`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ schemas: [] }));
    const client = createClient({ fetch });
    await client.call("pubsub.projects.schemas.list", {
      path: { parent: "projects/demo" },
      query: { pageSize: 10, pageToken: "next", view: "FULL", skip: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/schemas");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageIds: ["1"] }));
    const client = new PubSubClient({ fetch, accessToken: "test-token" });
    await client.call("pubsub.projects.topics.publish", {
      path: { topic: "projects/demo/topics/orders" },
      body: { messages: [{ data: "aGVsbG8=" }] },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ messages: [{ data: "aGVsbG8=" }] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/topics/orders:publish`);
  });

  test("publish and pull convenience methods send the expected payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({ receivedMessages: [] }));
    const client = new PubSubClient({ fetch });
    await client.publish("projects/demo/topics/orders", [{ data: "eA==" }]);
    await client.pull("projects/demo/subscriptions/sub", 5);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ messages: [{ data: "eA==" }] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/topics/orders:publish`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ maxMessages: 5 });
    expect(calls[1]?.url).toBe(`${BASE}/v1/projects/demo/subscriptions/sub:pull`);
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new PubSubClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("pubsub.projects.topics.get", { path: { topic: "../secret" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(
      client.call("pubsub.projects.topics.get", { path: { topic: "projects/../topics/x" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.call("pubsub.projects.topics.get", { path: { topic: "a\\b" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.call("pubsub.projects.topics.get", { path: { topic: "a//b" } })).rejects.toThrow(
      "Empty path segment"
    );
    expect(() => client.endpoint("pubsub.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{topic}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new PubSubClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/topics")).toThrow(
      "Unsupported protocol"
    );
    expect(new PubSubClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/topics").toString()).toBe(
      "https://example.test/api/v1/topics"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new PubSubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTopic("projects/demo/topics/orders")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new PubSubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTopic("projects/demo/topics/orders").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new PubSubClient({ fetch, maxRetries: 3 });
    await expect(client.getTopic("projects/demo/topics/orders")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PubSubClient({ fetch, maxRetries: 0 });
    await expect(client.getTopic("projects/demo/topics/orders")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new PubSubClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getTopic("t")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new PubSubClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getTopic("t")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PubSubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTopic("projects/demo/topics/orders", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { topic: "projects/demo/topics/orders" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { topic: "../secret" } }).success).toBe(false);
    }
    expect(toolNameFor("pubsub.projects.subscriptions.modifyAckDeadline")).toBe(
      "projects_subscriptions_modify_ack_deadline"
    );
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/topics/orders" }));
    const tools = createMcpTools(new PubSubClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "pubsub.projects.topics.get");
    if (!tool) {
      throw new Error("topics get tool missing");
    }
    const result = await tool.handler({ path: { topic: "projects/demo/topics/orders" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"projects/demo/topics/orders\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/topics/orders`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new PubSubClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("pubsub.projects.topics.get");
    const invalid = await server.callTool(name, { path: { topic: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { topic: "projects/demo/topics/orders" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new PubSubClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-pubsub-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
