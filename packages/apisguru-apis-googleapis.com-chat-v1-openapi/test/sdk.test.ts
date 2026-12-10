import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ChatClient,
  SDK_ENDPOINTS,
  createClient,
  endpointFor,
  type FetchLike,
  type OperationId,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const endpointKeys: string[] = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(endpointKeys).toHaveLength(17);
    expect(new Set(endpointKeys).size).toBe(17);
    expect(endpointKeys).toContain("GET /v1/{name}");
    expect(endpointKeys).toContain("PATCH /v1/{name}");
    expect(endpointKeys).toContain("PUT /v1/{name}");
    expect(endpointKeys).toContain("DELETE /v1/{name}");
    expect(endpointKeys).toContain("POST /v1/{name}:completeImport");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("endpointFor resolves operation metadata and rejects unknown ids", () => {
    expect(endpointFor("chat.spaces.list")).toEqual({
      method: "GET",
      path: "/v1/spaces",
      operationId: "chat.spaces.list",
    });
    expect(() => endpointFor("chat.nope" as OperationId)).toThrow("Unknown operation");
  });
});

describe("ChatClient", () => {
  test("spacesList sends GET /v1/spaces with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ spaces: [{ name: "spaces/AAA" }], nextPageToken: "" }));
    const client = new ChatClient({ fetch });
    const page = await client.spacesList({ filter: 'space_type = "SPACE"', pageSize: 10 });
    expect(page.spaces?.[0]?.name).toBe("spaces/AAA");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://chat.googleapis.com");
    expect(url.pathname).toBe("/v1/spaces");
    expect(url.searchParams.get("filter")).toBe('space_type = "SPACE"');
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("spacesMessagesCreate posts a JSON body and query options", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "spaces/AAA/messages/BBB", text: "hi" }));
    const client = createClient({ fetch, apiKey: "test-key" });
    const message = await client.spacesMessagesCreate({
      parent: "spaces/AAA",
      messageId: "client-1",
      threadKey: "thread-1",
      body: { text: "hi" },
    });
    expect(message.text).toBe("hi");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1/spaces/AAA/messages");
    expect(url.searchParams.get("messageId")).toBe("client-1");
    expect(url.searchParams.get("threadKey")).toBe("thread-1");
    expect(url.searchParams.get("key")).toBe("test-key");
    expect(calls[0]?.body).toBe('{"text":"hi"}');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("path placeholders are encoded and required parameters validated", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChatClient({ fetch });
    await client.spacesMessagesReactionsDelete({ name: "spaces/AAA/messages/BBB/reactions/CCC", force: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1/spaces/AAA/messages/BBB/reactions/CCC");
    expect(url.searchParams.get("force")).toBe("true");
    await expect(client.spacesMessagesAttachmentsGet({ name: "" })).rejects.toThrow(
      "Missing path parameter: name"
    );
    await expect(client.spacesMessagesAttachmentsGet({ name: "spaces/../secrets" })).rejects.toThrow(
      "Invalid path parameter segment"
    );
    expect(calls).toHaveLength(1);
  });

  test("mediaUpload sends an octet-stream body to the upload endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ attachmentDataRef: { resourceName: "spaces/AAA/uploads/1" } }));
    const client = new ChatClient({ fetch });
    const response = await client.mediaUpload({ parent: "spaces/AAA", filename: "report.png", data: "raw-bytes" });
    expect(response.attachmentDataRef?.resourceName).toBe("spaces/AAA/uploads/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/spaces/AAA/attachments:upload");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.body).toBe("raw-bytes");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ spaces: [] })
    );
    const client = new ChatClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.spacesList()).resolves.toEqual({ spaces: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new ChatClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.spacesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthenticated" }, 401));
    const client = new ChatClient({ fetch, maxRetries: 3 });
    await expect(client.spacesList()).rejects.toThrow("HTTP 401 for GET /v1/spaces");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ChatClient({ fetch, maxRetries: 0 });
    await expect(client.spacesList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ChatClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.spacesList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new ChatClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/spaces")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChatClient({ fetch, headers: { "X-Test": "a\r\nb" }, baseDelayMs: 1, maxRetries: 0 });
    await expect(client.spacesList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(17);
    const toolKeys: string[] = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...toolKeys].sort()).toEqual([...endpointKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("spaces_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ spaces: [{ name: "spaces/AAA" }] }));
    const tools = createMcpTools(new ChatClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "spaces_list");
    if (!tool) {
      throw new Error("spaces_list tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"spaces":[{"name":"spaces/AAA"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("spaces_messages_create handler forwards text and query options", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "spaces/AAA/messages/BBB", text: "hello" }));
    const server = createMcpServer(new ChatClient({ fetch }));
    const result = await server.callTool("spaces_messages_create", {
      parent: "spaces/AAA",
      text: "hello",
      messageId: "client-hello",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("messageId")).toBe("client-hello");
    expect(calls[0]?.body).toBe('{"text":"hello"}');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "permission denied" }, 403));
    const server = createMcpServer(new ChatClient({ fetch }));
    const invalid = await server.callTool("spaces_messages_reactions_create", { parent: "spaces/AAA" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("unicode");
    const failure = await server.callTool("spaces_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new ChatClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
