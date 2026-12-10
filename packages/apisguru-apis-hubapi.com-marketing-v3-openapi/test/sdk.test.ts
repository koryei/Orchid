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
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const rawBody = typeof init?.body === "string" ? init.body : undefined;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: rawBody === undefined ? undefined : JSON.parse(rawBody),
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

const EXPECTED_ENDPOINTS = [
  "POST /marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create",
  "POST /marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create",
  "POST /marketing/v3/marketing-events/events",
  "POST /marketing/v3/marketing-events/events/delete",
  "GET /marketing/v3/marketing-events/events/search",
  "POST /marketing/v3/marketing-events/events/upsert",
  "DELETE /marketing/v3/marketing-events/events/{externalEventId}",
  "GET /marketing/v3/marketing-events/events/{externalEventId}",
  "PATCH /marketing/v3/marketing-events/events/{externalEventId}",
  "PUT /marketing/v3/marketing-events/events/{externalEventId}",
  "POST /marketing/v3/marketing-events/events/{externalEventId}/cancel",
  "POST /marketing/v3/marketing-events/events/{externalEventId}/complete",
  "POST /marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert",
  "POST /marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert",
  "GET /marketing/v3/marketing-events/{appId}/settings",
  "POST /marketing/v3/marketing-events/{appId}/settings",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEvent fills path params, sends query params and bearer auth", async () => {
    const payload = {
      id: "1",
      eventName: "Launch",
      eventOrganizer: "Marketing",
      externalEventId: "evt/1",
      createdAt: "2024-01-01T00:00:00Z",
      updatedAt: "2024-01-01T00:00:00Z",
      attendees: 3,
      cancellations: 0,
      noShows: 1,
      registrants: 4,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.getEvent({ externalEventId: "evt/1", externalAccountId: "acc-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.hubapi.com");
    expect(url.pathname).toBe("/marketing/v3/marketing-events/events/evt%2F1");
    expect(url.searchParams.get("externalAccountId")).toBe("acc-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createEvent serialises the JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "evt-9" }));
    const client = createClient({ fetch, privateAppToken: "private-token" });
    const created = await client.createEvent({
      eventName: "Summit",
      eventOrganizer: "Team",
      externalAccountId: "acc-1",
      externalEventId: "evt-9",
    });
    expect(created).toEqual({ id: "evt-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/marketing/v3/marketing-events/events");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("private-app-legacy")).toBe("private-token");
    expect(calls[0]?.body).toEqual({
      eventName: "Summit",
      eventOrganizer: "Team",
      externalAccountId: "acc-1",
      externalEventId: "evt-9",
    });
  });

  test("deleteEvent sends DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteEvent({ externalEventId: "evt-1", externalAccountId: "acc-1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/marketing/v3/marketing-events/events/evt-1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("externalAccountId")).toBe("acc-1");
  });

  test("searchEvents forwards q and decodes the collection response", async () => {
    const body = { results: [{ appId: 1, externalAccountId: "acc-1", externalEventId: "evt-1" }] };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, apiKey: "legacy-key" });
    const result = await client.searchEvents({ q: "evt" });
    expect(result).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/marketing/v3/marketing-events/events/search");
    expect(url.searchParams.get("q")).toBe("evt");
    expect(url.searchParams.get("hapikey")).toBe("legacy-key");
  });

  test("getSettings and updateSettings map appId into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ appId: 42, eventDetailsUrl: "https://e.test/%s" }));
    const client = new OrchidClient({ fetch });
    const settings = await client.getSettings({ appId: 42 });
    expect(settings.appId).toBe(42);
    const updated = await client.updateSettings({ appId: 42 }, { eventDetailsUrl: "https://e.test/%s" });
    expect(updated.eventDetailsUrl).toBe("https://e.test/%s");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/marketing/v3/marketing-events/42/settings");
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.body).toEqual({ eventDetailsUrl: "https://e.test/%s" });
  });

  test("recordAttendance posts subscribers to the attendance path", async () => {
    const response = { status: "COMPLETE", startedAt: "s", completedAt: "c", results: [{ vid: 7 }] };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch });
    const result = await client.recordAttendance(
      { externalEventId: "evt-1", subscriberState: "attend", externalAccountId: "acc-1" },
      { inputs: [{ interactionDateTime: 1700000000, vid: 7 }] }
    );
    expect(result.results).toEqual([{ vid: 7 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/marketing/v3/marketing-events/attendance/evt-1/attend/create");
    expect(url.searchParams.get("externalAccountId")).toBe("acc-1");
    expect(calls[0]?.body).toEqual({ inputs: [{ interactionDateTime: 1700000000, vid: 7 }] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ appId: 1, eventDetailsUrl: "u" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSettings({ appId: 1 })).resolves.toEqual({ appId: 1, eventDetailsUrl: "u" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .cancelEvent({ externalEventId: "e", externalAccountId: "a" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.upsertSubscriber(
        { externalEventId: "e", subscriberState: "attend", externalAccountId: "a" },
        { inputs: [{ interactionDateTime: 1 }] }
      )
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSettings({ appId: 1 })).rejects.toThrow("Malformed JSON response");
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
      client.getEvent({ externalEventId: "e", externalAccountId: "a" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/marketing/v3/marketing-events/events")).toThrow("Unsupported protocol");
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEvent({ externalEventId: "", externalAccountId: "a" })).rejects.toThrow(
      "Missing path parameter: externalEventId"
    );
  });

  test("rejects CRLF injected header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "bad\r\nInjected: 1" } });
    await expect(client.getSettings({ appId: 1 })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_settings handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ appId: 5, eventDetailsUrl: "https://e.test/%s" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_settings");
    if (!tool) {
      throw new Error("get_settings tool missing");
    }
    const result = await tool.handler({ appId: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ appId: 5, eventDetailsUrl: "https://e.test/%s" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/marketing/v3/marketing-events/5/settings");
  });

  test("create_event handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_event", { eventName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_event", {
      eventName: "Summit",
      eventOrganizer: "Team",
      externalAccountId: "acc-1",
      externalEventId: "evt-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("subscriber tool posts the expected body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("upsert_email_subscriber", {
      externalEventId: "evt-1",
      subscriberState: "attend",
      externalAccountId: "acc-1",
      inputs: [{ email: "a@b.test", interactionDateTime: 1700000000 }],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toEqual({ inputs: [{ email: "a@b.test", interactionDateTime: 1700000000 }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/marketing/v3/marketing-events/events/evt-1/attend/email-upsert"
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
