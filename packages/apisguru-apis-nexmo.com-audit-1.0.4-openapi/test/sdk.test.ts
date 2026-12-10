import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AuditEvent,
  type AuditEventTypesResp,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const sampleEvent: AuditEvent = {
  id: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab",
  event_type: "APP_CREATE",
  event_type_description: "Application created.",
  account_id: "abcd1234",
  created_at: "2018-07-04T11:41:32",
  source: "CD",
  source_country: "GB",
  source_ip: "192.0.2.0",
  user_email: "user@example.org",
  user_id: 1234567,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /events",
      "OPTIONS /events",
      "GET /events/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEvents forwards every query filter", async () => {
    const payload = {
      _embedded: { events: [sampleEvent] },
      page: { number: 1, size: 30, totalElements: 1, totalPages: 1 },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getEvents({
      eventType: "APP_CREATE",
      dateFrom: "2018-01-01T00:00:00",
      dateTo: "2018-12-31T23:59:59",
      searchText: "application",
      page: "2",
      size: 10,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/beta/audit/events");
    expect(url.searchParams.get("event_type")).toBe("APP_CREATE");
    expect(url.searchParams.get("date_from")).toBe("2018-01-01T00:00:00");
    expect(url.searchParams.get("date_to")).toBe("2018-12-31T23:59:59");
    expect(url.searchParams.get("search_text")).toBe("application");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("size")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("omits undefined query parameters and sends basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "abcd1234", apiSecret: "s3cret" });
    await client.getEvents();
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("abcd1234:s3cret")}`);
  });

  test("getEventsOptions issues an OPTIONS request against /events", async () => {
    const payload: AuditEventTypesResp = {
      eventTypes: [{ type: "USER_LOGIN", description: "User logged in." }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getEventsOptions();
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("OPTIONS");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/beta/audit/events");
  });

  test("getEvent encodes the id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleEvent));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/audit/" });
    const event = await client.getEvent("aaaaaaaa-bbbb-cccc-dddd-0123456789ab");
    expect(event).toEqual(sampleEvent);
    expect(calls[0]?.url).toBe(
      "https://example.test/audit/events/aaaaaaaa-bbbb-cccc-dddd-0123456789ab"
    );
  });

  test("getEvent rejects an empty id without calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleEvent));
    const client = new OrchidClient({ fetch });
    await expect(client.getEvent("")).rejects.toThrow("Event id is required");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleEvent)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEvent("abc")).resolves.toEqual(sampleEvent);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "Unauthorized", status: 401 }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getEventsOptions()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEvents()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEvents({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/audit" });
    expect(() => client.buildUrl("/events")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /events",
      "OPTIONS /events",
      "GET /events/{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_events handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ _embedded: { events: [sampleEvent] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_events");
    if (!tool) {
      throw new Error("get_events tool missing");
    }
    const result = await tool.handler({ size: 5, eventType: "APP_CREATE" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      _embedded: { events: [sampleEvent] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("size")).toBe("5");
    expect(url.searchParams.get("event_type")).toBe("APP_CREATE");
  });

  test("get_events_options handler executes the OPTIONS call", async () => {
    const { fetch, calls } = mockFetch(() => json({ eventTypes: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_events_options", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"eventTypes":[]}');
    expect(calls[0]?.method).toBe("OPTIONS");
  });

  test("get_event validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "Not Found", status: 404 }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_event", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_event", { id: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
