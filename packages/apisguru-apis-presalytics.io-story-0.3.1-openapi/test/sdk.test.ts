import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const STORY_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";

describe("SDK endpoint manifest", () => {
  test("declares one entry per OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(42);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(42);
    expect(keys).toContain("GET /");
    expect(keys).toContain("POST /collaborators");
    expect(keys).toContain("GET /outline-schema/{schema_version}/story-outline.json");
    expect(keys).toContain("GET /{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getStories resolves the story list against the spec server root", async () => {
    const stories = [{ id: STORY_ID, title: "Q3 Review" }];
    const { fetch, calls } = mockFetch(() => json(stories));
    const client = new OrchidClient({ fetch, token: "jwt-token" });
    const result = await client.getStories({ include_outline: false });
    expect(result).toEqual(stories);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.presalytics.io/story?include_outline=false");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and traversal segments are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: STORY_ID }));
    const client = createClient({ fetch, baseUrl: "https://example.test/story/" });
    await client.getStory(STORY_ID, { full: true });
    expect(calls[0]?.url).toBe(`https://example.test/story/${STORY_ID}?full=true`);
    expect(() => client.buildUrl("/{id}", { id: "../admin" })).toThrow("Invalid path parameter");
    expect(() => client.buildUrl("/{id}", {})).toThrow("Missing path parameter");
  });

  test("createStory posts a JSON outline body with the right content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: STORY_ID }));
    const client = new OrchidClient({ fetch });
    await client.createStory({ outline: "{}" }, { include_outline: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"outline":"{}"}');
    expect(calls[0]?.url).toBe("https://api.presalytics.io/story?include_outline=true");
  });

  test("createSessionView sends the required view payload", async () => {
    const view = { id: "v1", page_number: 3 };
    const { fetch, calls } = mockFetch(() => json(view));
    const client = new OrchidClient({ fetch });
    const result = await client.createSessionView("s1", {
      pageNumber: 3,
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T00:00:05Z",
    });
    expect(result).toEqual(view);
    expect(calls[0]?.url).toBe("https://api.presalytics.io/story/sessions/s1/views");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      pageNumber: 3,
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T00:00:05Z",
    });
  });

  test("204 responses resolve to undefined for void endpoints", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteStory(STORY_ID)).resolves.toBeUndefined();
    await expect(client.checkStoryAuthorization(STORY_ID, USER_ID, "editor")).resolves.toBeUndefined();
  });

  test("html endpoints resolve raw text rather than JSON", async () => {
    const html = "<html><body>reveal</body></html>";
    const { fetch } = mockFetch(
      () => new Response(html, { status: 200, headers: { "Content-Type": "text/html" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getStoryReveal(STORY_ID)).resolves.toBe(html);
  });

  test("downloadStoryFile resolves a Blob payload", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response("binary-bytes", {
          status: 200,
          headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
        })
    );
    const client = new OrchidClient({ fetch });
    const blob = await client.downloadStoryFile(STORY_ID, "abc");
    expect(blob.size).toBe("binary-bytes".length);
    expect(blob.type).toBe("application/vnd.openxmlformats-officedocument.presentationml.presentation");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPermissionTypes()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when the budget is exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStoryMessages(STORY_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getStories()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEnvironment()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPermissionTypes({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nHost: evil" } });
    await expect(injected.getPermissionTypes()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(42);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(42);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("story_id_get handler executes the SDK call with query flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: STORY_ID, title: "Demo" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "story_id_get");
    if (!tool) {
      throw new Error("story_id_get tool missing");
    }
    const result = await tool.handler({ id: STORY_ID, full: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: STORY_ID, title: "Demo" }));
    expect(calls[0]?.url).toBe(`https://api.presalytics.io/story/${STORY_ID}?full=true`);
  });

  test("story_id_messages_post validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ detail: "nope" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("story_id_messages_post", { id: STORY_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("story_id_messages_post", { id: STORY_ID, message: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

    test("void tool handlers report OK and file uploads decode base64", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/file")
        ? json({ id: STORY_ID })
        : new Response(null, { status: 204 })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const deleteTool = tools.find((entry) => entry.name === "story_id_delete");
    const uploadTool = tools.find((entry) => entry.name === "story_post_file");
    if (!deleteTool || !uploadTool) {
      throw new Error("expected tools missing");
    }
    const deleted = await deleteTool.handler({ id: STORY_ID });
    expect(deleted.content[0]?.text).toBe("OK");
    const encoded = btoa("pptx-bytes");
    const uploaded = await uploadTool.handler({ file_base64: encoded, mimetype: "application/vnd.ms-powerpoint" });
    expect(uploaded.isError).toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toBe("https://api.presalytics.io/story/file");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(42);
    expect(server.name).toBe("apisguru-apis-presalytics.io-story-0.3.1-openapi");
  });
});
