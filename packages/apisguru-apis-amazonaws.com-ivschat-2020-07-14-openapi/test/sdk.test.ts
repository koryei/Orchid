import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IvschatClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { sendEventSchema } from "../src/send-event-tool";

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

const roomArn = "arn:aws:ivschat:us-east-1:123456789012:room/abc123";
const loggingArn = "arn:aws:ivschat:us-east-1:123456789012:logging-configuration/log1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("GET /tags/{resourceArn}");
    expect(keys).toContain("DELETE /tags/{resourceArn}#tagKeys");
    expect(keys).toContain("POST /SendEvent");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IvschatClient", () => {
  test("createChatToken posts JSON to the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ token: "tok", sessionExpirationTime: "2024-01-01T00:00:00Z" })
    );
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.createChatToken({ roomIdentifier: roomArn, userId: "user-1" });
    expect(result.token).toBe("tok");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ivschat.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/CreateChatToken");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      roomIdentifier: roomArn,
      userId: "user-1",
    });
  });

  test("getRoom posts the identifier body", async () => {
    const { fetch, calls } = mockFetch(() => json({ arn: roomArn, id: "abc123" }));
    const client = new IvschatClient({ fetch });
    const result = await client.getRoom({ identifier: roomArn });
    expect(result.arn).toBe(roomArn);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/GetRoom");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ identifier: roomArn });
  });

  test("sendEvent posts the event payload and returns its id", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "evt-1234567890" }));
    const client = new IvschatClient({ fetch });
    const result = await client.sendEvent({
      roomIdentifier: roomArn,
      eventName: "reaction",
      attributes: { emoji: "tada" },
    });
    expect(result.id).toBe("evt-1234567890");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/SendEvent");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      roomIdentifier: roomArn,
      eventName: "reaction",
      attributes: { emoji: "tada" },
    });
  });

  test("listRooms sends query parameters and body filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ rooms: [], nextToken: "next" }));
    const client = new IvschatClient({ fetch });
    const result = await client.listRooms({ maxResults: 10, nextToken: "cursor", name: "chat" });
    expect(result.nextToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ListRooms");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("cursor");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "chat",
      maxResults: 10,
      nextToken: "cursor",
    });
  });

  test("listTagsForResource uses the resourceArn path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new IvschatClient({ fetch });
    const result = await client.listTagsForResource({ resourceArn: roomArn });
    expect(result.tags).toEqual({ env: "prod" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/tags/${encodeURIComponent(roomArn)}`);
    expect(calls[0]?.body).toBeNull();
  });

  test("tagResource posts tags to the resource path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new IvschatClient({ fetch });
    await client.tagResource({ resourceArn: roomArn, tags: { env: "prod" } });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/tags/${encodeURIComponent(roomArn)}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("untagResource sends DELETE with the tagKeys query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new IvschatClient({ fetch });
    await client.untagResource({ resourceArn: roomArn, tagKeys: ["env", "team"] });
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(roomArn)}`);
    expect(url.searchParams.get("tagKeys")).toBe("env,team");
  });

  test("deleteRoom resolves with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IvschatClient({ fetch });
    await expect(client.deleteRoom({ identifier: roomArn })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/DeleteRoom");
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new IvschatClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/tags/room-1#tagKeys", { tagKeys: "a,b" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/tags/room-1");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("tagKeys")).toBe("a,b");
    expect(() => new IvschatClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => IvschatClient.buildPath("/tags/{resourceArn}", {})).toThrow(
      "Missing path parameter"
    );
    expect(IvschatClient.buildPath("/tags/{resourceArn}", { resourceArn: "a b" })).toBe(
      "/tags/a%20b"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new IvschatClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listRooms()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ rooms: [] })
    );
    const client = new IvschatClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRooms()).resolves.toEqual({ rooms: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 482));
    const client = new IvschatClient({ fetch, maxRetries: 3 });
    const error = await client.getRoom({ identifier: roomArn }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(482);
      expect(error.body).toEqual({ message: "forbidden" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new IvschatClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRooms().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new IvschatClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRooms({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(17);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sendEvent schema enforces the room ARN pattern", () => {
    expect(sendEventSchema.safeParse({ roomIdentifier: roomArn, eventName: "ping" }).success).toBe(
      true
    );
    expect(sendEventSchema.safeParse({ roomIdentifier: "nope", eventName: "ping" }).success).toBe(
      false
    );
    expect(sendEventSchema.safeParse({ roomIdentifier: roomArn, eventName: "" }).success).toBe(
      false
    );
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/CreateRoom"
        ? json({ arn: roomArn, id: "abc123" }, 201)
        : json({ arn: roomArn, id: "abc123" })
    );
    const tools = createMcpTools(new IvschatClient({ fetch }));
    const create = tools.find((entry) => entry.name === "create_room");
    const get = tools.find((entry) => entry.name === "get_room");
    if (!create || !get) {
      throw new Error("MCP tools missing");
    }
    const created = await create.handler({ name: "room-one" });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual({ arn: roomArn, id: "abc123" });
    const fetched = await get.handler({ identifier: roomArn });
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}")).toEqual({ arn: roomArn, id: "abc123" });
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 480));
    const server = createMcpServer(new IvschatClient({ fetch }));
    const invalid = await server.callTool("get_room", { identifier: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_room", { identifier: roomArn });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("logging configuration tool wires the nested destination", async () => {
    const { fetch, calls } = mockFetch(() => json({ arn: loggingArn, id: "log1" }, 201));
    const server = createMcpServer(new IvschatClient({ fetch }));
    const result = await server.callTool("create_logging_configuration", {
      destinationConfiguration: { cloudWatchLogs: { logGroupName: "/aws/ivschat/chat" } },
      name: "logs",
      tags: { env: "prod" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ arn: loggingArn, id: "log1" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      destinationConfiguration: { cloudWatchLogs: { logGroupName: "/aws/ivschat/chat" } },
      name: "logs",
      tags: { env: "prod" },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new IvschatClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
