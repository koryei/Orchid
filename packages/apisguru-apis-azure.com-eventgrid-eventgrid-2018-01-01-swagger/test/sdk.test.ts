import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EventGridEvent,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const sampleEvent: EventGridEvent = {
  id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  subject: "/subscriptions/1/resourceGroups/rg",
  data: { validationCode: "512d38b6-c7b8-40c8-89fe-f46f9e9622b6" },
  eventType: "Microsoft.EventGrid.SubscriptionValidationEvent",
  eventTime: "2018-01-01T00:00:00Z",
  dataVersion: "1.0",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /api/events"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PublishEvents");
  });
});

describe("OrchidClient", () => {
  test("publishEvents posts the event batch with api-version and defaults to the azure.local server", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.publishEvents({ events: [sampleEvent] });

    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/api/events");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([sampleEvent]);
  });

  test("publishEvents uses the templated topic hostname server and the aeg-sas-key header", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({
      fetch,
      topicHostname: "topic1.westus2-1.eventgrid.azure.net",
      apiKey: "topic-key",
      headers: { "x-client": "orchid" },
    });
    await client.publishEvents({ events: [sampleEvent], apiVersion: "2018-05-01-preview" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.host).toBe("topic1.westus2-1.eventgrid.azure.net");
    expect(url.searchParams.get("api-version")).toBe("2018-05-01-preview");
    expect(calls[0]?.headers.get("aeg-sas-key")).toBe("topic-key");
    expect(calls[0]?.headers.get("x-client")).toBe("orchid");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : new Response("", { status: 200 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.publishEvents({ events: [sampleEvent] })).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.publishEvents({ events: [sampleEvent] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.publishEvents({ events: [sampleEvent] })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.publishEvents({ events: [sampleEvent] })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.publishEvents({ events: [sampleEvent] }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/events")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({
      fetch: mockFetch(() => new Response("", { status: 200 })).fetch,
      headers: { "x-bad": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(client.publishEvents({ events: [sampleEvent] })).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /api/events"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("publish_events handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "publish_events");
    if (!tool) {
      throw new Error("publish_events tool missing");
    }
    const result = await tool.handler({ events: [sampleEvent] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
    expect(calls).toHaveLength(1);
  });

  test("publish_events validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("publish_events", { events: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("publish_events", { events: [sampleEvent] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
