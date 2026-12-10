import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CollectionResponseExternalUnifiedEvent,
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

const SAMPLE_PAGE: CollectionResponseExternalUnifiedEvent = {
  results: [
    {
      eventType: "e_visited_page",
      id: "leviathan-be3335d3-46f1-3985-988e-ff38e6e7b9d8",
      objectId: "208451632",
      objectType: "CONTACT",
      occurredAt: "2019-09-01T22:38:21.421Z",
      properties: { hs_url: "https://some-website.com/", hs_title: "Home" },
    },
  ],
  paging: { next: { after: "cursor-2", link: "https://api.hubapi.com/events/v3/events/?after=cursor-2" } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["GET /events/v3/events/"]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEvents decodes a paged collection and hits the OpenAPI path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch });
    const page = await client.getEvents();
    expect(page).toEqual(SAMPLE_PAGE);
    expect(page.results[0]?.objectType).toBe("CONTACT");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.hubapi.com/events/v3/events/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEvents serializes scalar, array and deepObject query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch });
    await client.getEvents({
      objectType: "CONTACT",
      eventType: "e_visited_page",
      occurredAfter: "2024-01-01T00:00:00Z",
      objectId: 208451632,
      limit: 25,
      sort: ["occurredAt", "-id"],
      id: ["a", "b"],
      property: { hs_url: "https://example.test/" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/events/v3/events/");
    expect(url.searchParams.get("objectType")).toBe("CONTACT");
    expect(url.searchParams.get("eventType")).toBe("e_visited_page");
    expect(url.searchParams.get("occurredAfter")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("objectId")).toBe("208451632");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.getAll("sort")).toEqual(["occurredAt", "-id"]);
    expect(url.searchParams.getAll("id")).toEqual(["a", "b"]);
    expect(url.searchParams.get("property.hs_url")).toBe("https://example.test/");
  });

  test("getEvents omits undefined and empty parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch });
    await client.getEvents({ objectType: "", after: undefined, limit: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("sends the bearer token and custom headers, rejecting CRLF injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123", headers: { "X-Trace": "abc" } });
    await client.getEvents();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    const hostile = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(hostile.getEvents()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ results: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEvents()).resolves.toEqual({ results: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ category: "ERROR", correlationId: "c1", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ category: "ERROR", correlationId: "c1", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getEvents()).rejects.toThrow("HTTP 401");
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

  test("rejects unsupported protocols and embedded credentials", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/events/v3/events/")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@api.hubapi.com" }).buildUrl("/events/v3/events/")
    ).toThrow("URL origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /events/v3/events/"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_events handler executes the SDK call and returns the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_events");
    if (!tool) {
      throw new Error("get_events tool missing");
    }
    const result = await tool.handler({ objectType: "CONTACT", limit: 10 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("objectType")).toBe("CONTACT");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("get_events validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_events", { limit: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_events", { objectType: "CONTACT" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ results: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-hubapi.com-events-v3-openapi");
  });
});
