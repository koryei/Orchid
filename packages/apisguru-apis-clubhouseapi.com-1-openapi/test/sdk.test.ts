import { describe, expect, test } from "bun:test";
import { ApiError, ClubhouseClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(41);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /call_phone_number_auth",
      "GET /check_for_update",
      "POST /check_waitlist_status",
      "POST /complete_phone_number_auth",
      "POST /create_channel",
      "POST /follow",
      "GET /get_actionable_notifications",
      "GET /get_all_topics",
      "GET /get_channels",
      "POST /get_club",
      "POST /get_clubs_for_topic",
      "POST /get_create_channel_targets",
      "GET /get_events",
      "POST /get_following",
      "GET /get_notifications",
      "POST /get_online_friends",
      "POST /get_profile",
      "POST /get_release_notes",
      "GET /get_settings",
      "POST /get_suggested_club_invites",
      "GET /get_suggested_follows_all",
      "POST /get_suggested_follows_friends_only",
      "POST /get_suggested_follows_similar",
      "POST /get_suggested_invites",
      "POST /get_suggested_speakers",
      "POST /get_topic",
      "GET /get_users_for_topic",
      "GET /get_welcome_channel",
      "POST /invite_from_waitlist",
      "POST /invite_to_app",
      "POST /join_channel",
      "POST /leave_channel",
      "POST /me",
      "POST /record_action_trails",
      "POST /refresh_token",
      "POST /resend_phone_number_auth",
      "POST /search_clubs",
      "POST /search_users",
      "POST /start_phone_number_auth",
      "POST /update_notifications",
      "POST /update_username",
    ]);
  });
});

describe("ClubhouseClient", () => {
  test("getAllTopics performs a GET against the documented base URL", async () => {
    const payload = { topics: [{ id: 140, title: "The Future" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ClubhouseClient({ fetch });
    const result = await client.getAllTopics();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.clubhouseapi.com/api/get_all_topics");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEvents forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, events: [], next: null, previous: null, success: true }));
    const client = createClient({ fetch });
    await client.getEvents({ is_filtered: true, page_size: 25, page: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/get_events");
    expect(url.searchParams.get("is_filtered")).toBe("true");
    expect(url.searchParams.get("page_size")).toBe("25");
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("post endpoints send a JSON body and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true, access: "a", refresh: "r" }));
    const client = new ClubhouseClient({ fetch, authToken: "secret-token" });
    const tokens = await client.refreshToken({ refresh: "r0" });
    expect(tokens.access).toBe("a");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ refresh: "r0" });
  });

  test("joinChannel returns the channel payload and honours a custom baseUrl", async () => {
    const payload = { success: true, channel: "abcdefgh", token: "t", url: "https://www.joinclubhouse.com/room/abcdefgh" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ClubhouseClient({ fetch, baseUrl: "https://example.test/api/" });
    const channel = await client.joinChannel({ channel: "abcdefgh", attribution_source: "feed" });
    expect(channel.channel).toBe("abcdefgh");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/join_channel");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const client = new ClubhouseClient({ fetch });
    await client.checkForUpdate({ is_testflight: undefined });
    expect([...new URL(calls[0]?.url ?? "").searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error_message: "slow down" }, 429, { "Retry-After": "0" }) : json({ success: true })
    );
    const client = new ClubhouseClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSettings()).resolves.toEqual({ success: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: false, error_message: "down" }, 503));
    const client = new ClubhouseClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getChannels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ success: false, error_message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: false, error_message: "bad" }, 400));
    const client = new ClubhouseClient({ fetch, maxRetries: 3 });
    await expect(client.searchUsers({ query: "" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ClubhouseClient({ fetch, maxRetries: 0 });
    await expect(client.getWelcomeChannel()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ClubhouseClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.me({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new ClubhouseClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/me")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ success: true }));
    const client = new ClubhouseClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getSettings()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(41);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_all_topics handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ topics: [{ id: 1, title: "Example" }] }));
    const tools = createMcpTools(new ClubhouseClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_all_topics");
    if (!tool) {
      throw new Error("get_all_topics tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"topics\":[{\"id\":1,\"title\":\"Example\"}]}");
  });

  test("search_users handler validates input and forwards the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true, users: [], count: 0 }));
    const server = createMcpServer(new ClubhouseClient({ fetch }));
    const invalid = await server.callTool("search_users", { query: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("search_users", { query: "johnsmith", following_only: true });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: "johnsmith", following_only: true });
  });

  test("join_channel handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ success: false, error_message: "room gone" }, 500));
    const server = createMcpServer(new ClubhouseClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("join_channel", { channel: "abcdefgh" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ClubhouseClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(41);
  });
});
