import { describe, expect, test } from "bun:test";
import { ApiError, LexRuntimeClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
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

const path = { botName: "OrderPizza", botAlias: "Prod", userId: "user-1" };
const sessionTemplate = "/bot/{botName}/alias/{botAlias}/user/{userId}/session";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /bot/{botName}/alias/{botAlias}/user/{userId}/session",
      "POST /bot/{botName}/alias/{botAlias}/user/{userId}/session",
      "GET /bot/{botName}/alias/{botAlias}/user/{userId}/session/",
      "POST /bot/{botName}/alias/{botAlias}/user/{userId}/content#Content-Type",
      "POST /bot/{botName}/alias/{botAlias}/user/{userId}/text",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("LexRuntimeClient", () => {
  test("deleteSession issues DELETE on the session path", async () => {
    const { fetch, calls } = mockFetch(() => json({ sessionId: "s-1" }));
    const client = new LexRuntimeClient({ fetch });
    const result = await client.deleteSession(path);
    expect(result).toEqual({ sessionId: "s-1" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://runtime.lex.us-east-1.amazonaws.com/bot/OrderPizza/alias/Prod/user/user-1/session"
    );
  });

  test("getSession keeps the trailing slash and forwards checkpointLabelFilter", async () => {
    const { fetch, calls } = mockFetch(() => json({ sessionId: "s-2", dialogAction: { type: "ElicitIntent" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/lex/" });
    const result = await client.getSession({ ...path, checkpointLabelFilter: "checkpoint-1" });
    expect(result.sessionId).toBe("s-2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/lex/bot/OrderPizza/alias/Prod/user/user-1/session/");
    expect(url.searchParams.get("checkpointLabelFilter")).toBe("checkpoint-1");
  });

  test("putSession sends a JSON body and the Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ audioStream: "abc" }));
    const client = new LexRuntimeClient({ fetch });
    const result = await client.putSession({
      ...path,
      accept: "audio/mpeg",
      sessionAttributes: { mood: "happy" },
      dialogAction: { type: "Delegate" },
    });
    expect(result.audioStream).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("audio/mpeg");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sessionAttributes: { mood: "happy" },
      dialogAction: { type: "Delegate" },
    });
  });

  test("postContent targets the templated path without the Content-Type fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ audioStream: "speech" }));
    const client = new LexRuntimeClient({ fetch });
    const result = await client.postContent({
      ...path,
      inputStream: "hello",
      contentType: "text/plain; charset=utf-8",
      sessionAttributes: "eyJhIjoiYiJ9",
    });
    expect(result.audioStream).toBe("speech");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bot/OrderPizza/alias/Prod/user/user-1/content");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(calls[0]?.headers.get("x-amz-lex-session-attributes")).toBe("eyJhIjoiYiJ9");
  });

  test("postText posts inputText and decodes the reply", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "What size?", dialogState: "ElicitSlot" }));
    const client = new LexRuntimeClient({ fetch });
    const result = await client.postText({ ...path, inputText: "I want pizza" });
    expect(result.message).toBe("What size?");
    expect(result.dialogState).toBe("ElicitSlot");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ inputText: "I want pizza" });
  });

  test("applies a lazy auth header provider", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LexRuntimeClient({ fetch, getAuthHeader: async () => "AWS4-HMAC-SHA256 Credential=x" });
    await client.deleteSession(path);
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=x");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ sessionId: "ok" })
    );
    const client = new LexRuntimeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSession(path)).resolves.toEqual({ sessionId: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new LexRuntimeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.deleteSession(path).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new LexRuntimeClient({ fetch, maxRetries: 3 });
    await expect(client.postText({ ...path, inputText: "hi" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects unsafe path parameters and CRLF header values", async () => {
    const client = new LexRuntimeClient();
    expect(() => client.buildUrl(sessionTemplate, { ...path, botName: "a\r\nInjected: 1" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(sessionTemplate, { ...path, botName: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(sessionTemplate, { ...path, userId: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(sessionTemplate, { botAlias: "Prod", userId: "u1" })).toThrow(
      "Missing required path parameter: botName"
    );
    const { fetch } = mockFetch(() => json({}));
    const crlf = new LexRuntimeClient({ fetch, headers: { "x-test": "a\nb" } });
    await expect(crlf.deleteSession(path)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects non-http base URLs", () => {
    const client = new LexRuntimeClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(sessionTemplate, path)).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "DELETE /bot/{botName}/alias/{botAlias}/user/{userId}/session",
      "GET /bot/{botName}/alias/{botAlias}/user/{userId}/session/",
      "POST /bot/{botName}/alias/{botAlias}/user/{userId}/session",
      "POST /bot/{botName}/alias/{botAlias}/user/{userId}/content#Content-Type",
      "POST /bot/{botName}/alias/{botAlias}/user/{userId}/text",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("post_text handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Hello" }));
    const tools = createMcpTools(new LexRuntimeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "post_text");
    if (!tool) {
      throw new Error("post_text tool missing");
    }
    const result = await tool.handler({ ...path, inputText: "hi" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"message":"Hello"}');
    expect(calls).toHaveLength(1);
  });

  test("get_session handler forwards the checkpoint filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ sessionId: "s-9" }));
    const server = createMcpServer(new LexRuntimeClient({ fetch }));
    const result = await server.callTool("get_session", { ...path, checkpointLabelFilter: "cp" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("checkpointLabelFilter")).toBe("cp");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 400));
    const server = createMcpServer(new LexRuntimeClient({ fetch }));
    const invalid = await server.callTool("post_text", { ...path, inputText: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_text", { ...path, inputText: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new LexRuntimeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
