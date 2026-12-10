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

const CON_ID = "CON-f972836a-550f-45fa-956c-12a2ab5b7d22";
const USER_ID = "USR-63f61863-4a51-4f6b-86e1-46edebio0391";
const MEMBER_ID = "MEM-63f61863-4a51-4f6b-86e1-46edebio0391";

describe("SDK endpoint manifest", () => {
  test("covers all 23 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain("PUT /conversations/{conversation_id}/record");
    expect(keys).toContain("GET /users/{user_id}/conversations");
  });
});

describe("OrchidClient", () => {
  test("retrieveConversation encodes the path parameter and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ uuid: CON_ID, name: "chat" }));
    const client = new OrchidClient({ fetch, token: "jwt-token" });
    const result = await client.retrieveConversation(CON_ID);
    expect(result.uuid).toBe(CON_ID);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://api.nexmo.com/v0.1/conversations/${CON_ID}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listConversations forwards pagination and ordering query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, page_size: 10, record_index: 0 }));
    const client = createClient({ fetch });
    await client.listConversations({ page_size: 50, record_index: 5, order: "desc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v0.1/conversations");
    expect(url.searchParams.get("page_size")).toBe("50");
    expect(url.searchParams.get("record_index")).toBe("5");
    expect(url.searchParams.get("order")).toBe("desc");
  });

  test("createEvent sends a JSON body with the event payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1", href: "https://api.nexmo.com" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createEvent(CON_ID, { type: "text", from: MEMBER_ID, body: { text: "hi" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      type: "text",
      from: MEMBER_ID,
      body: { text: "hi" },
    });
  });

  test("recordConversation uses the v1 server override from the spec", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.recordConversation(CON_ID, { action: "start", format: "mp3" });
    expect(result).toBeUndefined();
    expect(calls[0]?.url).toBe(`https://api.nexmo.com/v1/conversations/${CON_ID}/record`);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: USER_ID }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUsers()).resolves.toEqual([{ id: USER_ID }]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLegs().catch((err: unknown) => err);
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
    await expect(client.getUser(USER_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLegs()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http base URLs (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/legs")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLegs({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(23);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });

  test("list_legs handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ count: 1, _embedded: { legs: [] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_legs");
    if (!tool) {
      throw new Error("list_legs tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"count\":1,\"_embedded\":{\"legs\":[]}}");
  });

  test("create_member validates input and maps HTTP failures to tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad member" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_member", {
      conversation_id: CON_ID,
      channel: {},
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_member", {
      conversation_id: CON_ID,
      user_id: USER_ID,
      channel: { type: "app", from: { type: "app", user: "jamie" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete_member handler issues a DELETE with both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_member", {
      conversation_id: CON_ID,
      member_id: MEMBER_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      `https://api.nexmo.com/v0.1/conversations/${CON_ID}/members/${MEMBER_ID}`
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
