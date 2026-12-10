import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EventsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Sink,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

function noContent(): Response {
  return new Response(null, { status: 204 });
}

const SINK_SID = "DG0123456789abcdef0123456789abcdef";
const SUB_SID = "DF0123456789abcdef0123456789abcdef";
const ACCOUNT_SID = "AC11111111111111111111111111111111";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /v1/Schemas/{Id}");
    expect(keys).toContain("POST /v1/Sinks");
    expect(keys).toContain("DELETE /v1/Sinks/{Sid}");
    expect(keys).toContain("POST /v1/Sinks/{Sid}/Test");
    expect(keys).toContain("POST /v1/Sinks/{Sid}/Validate");
    expect(keys).toContain("POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents");
    expect(keys).toContain("DELETE /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}");
    expect(keys).toContain("GET /v1/Types/{Type}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("EventsClient", () => {
  test("fetchEventType substitutes the path parameter and hits the events host", async () => {
    const payload = { type: "com.twilio.sink.test", schema_id: "schema-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new EventsClient({ fetch });
    const result = await client.fetchEventType("com.twilio.sink.test");
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://events.twilio.com/v1/Types/com.twilio.sink.test");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listSinks forwards filters and pagination as query parameters", async () => {
    const payload = { meta: { page: 0, page_size: 5 }, sinks: [{ sid: SINK_SID }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listSinks({ InUse: true, Status: "active", PageSize: 5, Page: 0 });
    expect(result.sinks).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/Sinks");
    expect(url.searchParams.get("InUse")).toBe("true");
    expect(url.searchParams.get("Status")).toBe("active");
    expect(url.searchParams.get("PageSize")).toBe("5");
    expect(url.searchParams.get("Page")).toBe("0");
  });

  test("createSink posts a urlencoded form body and returns the created sink", async () => {
    const created: Sink = { sid: SINK_SID, sink_type: "webhook", status: "initialized" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new EventsClient({ fetch });
    const result = await client.createSink({
      Description: "my sink",
      SinkConfiguration: { destination: "https://example.test/hook" },
      SinkType: "webhook",
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("Description")).toBe("my sink");
    expect(form.get("SinkType")).toBe("webhook");
    expect(form.get("SinkConfiguration")).toBe('{"destination":"https://example.test/hook"}');
  });

  test("deleteSink handles a 204 response with no body", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const client = new EventsClient({ fetch });
    await expect(client.deleteSink(SINK_SID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://events.twilio.com/v1/Sinks/${SINK_SID}`);
  });

  test("basic auth header is set from accountSid and authToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "schema-1" }));
    const client = new EventsClient({ fetch, accountSid: ACCOUNT_SID, authToken: "secret" });
    await client.fetchSchema("schema-1");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa(`${ACCOUNT_SID}:secret`)}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "schema-1" })
    );
    const client = new EventsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchSchema("schema-1")).resolves.toEqual({ id: "schema-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new EventsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchSink(SINK_SID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new EventsClient({ fetch, maxRetries: 3 });
    await expect(client.listEventTypes()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new EventsClient({ fetch, maxRetries: 0 });
    await expect(client.fetchSchema("schema-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new EventsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.fetchSchema("schema-1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new EventsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/Sinks")).toThrow("Unsupported protocol");
    const safe = new EventsClient();
    expect(() => safe.buildUrl("/v1/Sinks/{Sid}")).toThrow("Missing path parameter: Sid");
  });

  test("updateSubscribedEvent sends only provided form fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ type: "com.twilio.test", schema_version: 3 }));
    const client = new EventsClient({ fetch });
    const result = await client.updateSubscribedEvent(SUB_SID, "com.twilio.test", { SchemaVersion: 3 });
    expect(result.schema_version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/Subscriptions/${SUB_SID}/SubscribedEvents/com.twilio.test`);
    expect(calls[0]?.method).toBe("POST");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("SchemaVersion")).toBe("3");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_event_type handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ type: "com.twilio.test", schema_id: "schema-9" }));
    const tools = createMcpTools(new EventsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_event_type");
    if (!tool) {
      throw new Error("fetch_event_type tool missing");
    }
    const result = await tool.handler({ Type: "com.twilio.test" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"type":"com.twilio.test","schema_id":"schema-9"}');
  });

  test("create_sink handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "invalid" }, 400));
    const server = createMcpServer(new EventsClient({ fetch }));
    const invalid = await server.callTool("create_sink", { Description: "x", SinkType: "webhook" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_sink", {
      Description: "x",
      SinkConfiguration: "{}",
      SinkType: "webhook",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete_sink rejects a malformed SID before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const server = createMcpServer(new EventsClient({ fetch }));
    const result = await server.callTool("delete_sink", { Sid: "not-a-sid" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new EventsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });
});
