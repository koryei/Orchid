import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MemberSummary,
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

function page(collection: string, items: unknown[]): unknown {
  return {
    page_size: items.length,
    cursor: "next-cursor",
    _embedded: { data: { [collection]: items } },
    _links: { self: { href: "https://api.nexmo.com/v0.2/self" } },
  };
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /conversations",
      "GET /conversations/{conversation_id}/events",
      "GET /conversations/{conversation_id}/members",
      "GET /users",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listUsers hits /users with pagination query params", async () => {
    const users = [{ id: "USR-1", name: "ashley" }];
    const { fetch, calls } = mockFetch(() => json(page("users", users)));
    const client = new OrchidClient({ fetch, bearerToken: "jwt-token" });
    const response = await client.listUsers({ pageSize: 20, order: "desc", cursor: "abc" });
    expect(response._embedded?.data?.users).toEqual(users);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.nexmo.com");
    expect(url.pathname).toBe("/v0.2/users");
    expect(url.searchParams.get("page_size")).toBe("20");
    expect(url.searchParams.get("order")).toBe("desc");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
  });

  test("listConversations forwards date filters", async () => {
    const { fetch, calls } = mockFetch(() => json(page("conversations", [])));
    const client = createClient({ fetch });
    await client.listConversations({ dateStart: "2024-01-01T00:00:00Z", dateEnd: "2024-02-01T00:00:00Z" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v0.2/conversations");
    expect(url.searchParams.get("date_start")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("date_end")).toBe("2024-02-01T00:00:00Z");
    expect(url.searchParams.has("page_size")).toBe(false);
    expect(calls[0]?.headers.has("Authorization")).toBe(false);
  });

  test("listEvents encodes the conversation id and event filters", async () => {
    const { fetch, calls } = mockFetch(() => json(page("events", [{ id: 9, type: "text" }])));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const response = await client.listEvents({
      conversationId: "CON 1/2",
      startId: "13",
      endId: "19",
      eventType: "text",
      pageSize: 10,
    });
    expect(response._embedded?.data?.events).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/conversations/CON%201%2F2/events");
    expect(url.searchParams.get("start_id")).toBe("13");
    expect(url.searchParams.get("end_id")).toBe("19");
    expect(url.searchParams.get("event_type")).toBe("text");
  });

  test("listMembers targets the members sub-resource", async () => {
    const members: MemberSummary[] = [{ id: "MEM-1", state: "JOINED" }];
    const { fetch, calls } = mockFetch(() => json(page("members", members)));
    const client = new OrchidClient({ fetch });
    const response = await client.listMembers({ conversationId: "CON-1", order: "asc" });
    expect(response._embedded?.data?.members).toEqual(members);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v0.2/conversations/CON-1/members");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(page("users", []))
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsers()).resolves.toBeDefined();
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listConversations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listUsers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listUsers({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/users")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.listUsers()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /conversations",
      "GET /conversations/{conversation_id}/events",
      "GET /conversations/{conversation_id}/members",
      "GET /users",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_users handler executes the SDK call and flattens the page", async () => {
    const { fetch } = mockFetch(() => json(page("users", [{ id: "USR-1" }])));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_users");
    if (!tool) {
      throw new Error("list_users tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.collection).toBe("users");
    expect(payload.count).toBe(1);
  });

  test("conversation tools require a conversationId", async () => {
    const { fetch, calls } = mockFetch(() => json(page("members", [])));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_members", { order: "asc" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const valid = await server.callTool("list_members", { conversationId: "CON-1" });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("HTTP failures surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("list_conversations", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
