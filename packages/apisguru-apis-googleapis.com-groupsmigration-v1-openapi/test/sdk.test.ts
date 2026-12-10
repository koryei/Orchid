import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GroupsMigrationClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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

const BASE = "https://groupsmigration.googleapis.com";
const ARCHIVE_PATH = "/groups/v1/groups/{groupId}/archive";

describe("endpoint manifest", () => {
  test("covers the archive insert operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "POST",
      path: ARCHIVE_PATH,
      operationId: "groupsmigration.archive.insert",
    });
  });
});

describe("GroupsMigrationClient", () => {
  test("archiveInsert posts to the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "groupsmigration#groups", responseCode: "SUCCESS" }));
    const client = new GroupsMigrationClient({ fetch, accessToken: "test-token" });
    const result = await client.archiveInsert({ groupId: "team@example.com" });
    expect(result).toEqual({ kind: "groupsmigration#groups", responseCode: "SUCCESS" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/groups/v1/groups/team%40example.com/archive`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("call() forwards query parameters and serialises JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ responseCode: "SUCCESS" }));
    const client = createClient({ fetch });
    await client.call("groupsmigration.archive.insert", {
      path: { groupId: "demo" },
      query: { alt: "json", prettyPrint: false, quotaUser: "tester", skip: undefined },
      body: { message: "hello" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/groups/v1/groups/demo/archive");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ message: "hello" });
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new GroupsMigrationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.archiveInsert({ groupId: "../secret" })).rejects.toThrow("Unsafe path parameter");
    await expect(client.archiveInsert({ groupId: "a/b" })).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("groupsmigration.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl(ARCHIVE_PATH, {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new GroupsMigrationClient({ baseUrl: "ftp://example.test" }).buildUrl("/groups")).toThrow(
      "Unsupported protocol"
    );
    expect(new GroupsMigrationClient({ baseUrl: "https://example.test/api" }).buildUrl("/groups").toString()).toBe(
      "https://example.test/api/groups"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new GroupsMigrationClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.archiveInsert({ groupId: "demo" })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new GroupsMigrationClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.archiveInsert({ groupId: "demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "forbidden" }, 403));
    const client = new GroupsMigrationClient({ fetch, maxRetries: 3 });
    await expect(client.archiveInsert({ groupId: "demo" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new GroupsMigrationClient({ fetch, maxRetries: 0 });
    await expect(client.archiveInsert({ groupId: "demo" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new GroupsMigrationClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).archiveInsert({
        groupId: "demo",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new GroupsMigrationClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).archiveInsert({ groupId: "demo" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GroupsMigrationClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.archiveInsert({ groupId: "demo", signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(ARCHIVE_PATH);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { groupId: "demo" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { groupId: "../etc" } }).success).toBe(false);
    }
    expect(toolNameFor("groupsmigration.archive.insert")).toBe("archive_insert");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "groupsmigration#groups", responseCode: "SUCCESS" }));
    const tools = createMcpTools(new GroupsMigrationClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "groupsmigration.archive.insert");
    if (!tool) {
      throw new Error("archive insert tool missing");
    }
    const result = await tool.handler({ path: { groupId: "demo" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"kind\":\"groupsmigration#groups\",\"responseCode\":\"SUCCESS\"}");
    expect(calls[0]?.url).toBe(`${BASE}/groups/v1/groups/demo/archive`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new GroupsMigrationClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("groupsmigration.archive.insert");
    const invalid = await server.callTool(name, { path: { groupId: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { groupId: "demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new GroupsMigrationClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-groupsmigration-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
