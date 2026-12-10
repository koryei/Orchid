import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlatClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER } from "../src/index";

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

const sampleScore = {
  id: "5e1b2c3d4e5f6a7b8c9d0e1f",
  title: "Prelude",
  privacy: "private",
  user: { id: "u_1", username: "flat" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(81);
    expect(new Set(keys).size).toBe(81);
    expect(keys).toContain("GET /me");
    expect(keys).toContain("POST /scores");
    expect(keys).toContain("GET /scores/{score}/revisions/{revision}/{format}");
    expect(keys).toContain("DELETE /classes/{class}/archive");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FlatClient", () => {
  test("getAuthenticatedUser hits /me with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "u_1", username: "flat" }));
    const client = new FlatClient({ fetch, accessToken: "token-123" });
    const me = (await client.getAuthenticatedUser({ onlyId: true })) as { id: string };
    expect(me.id).toBe("u_1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.flat.io");
    expect(url.pathname).toBe("/v2/me");
    expect(url.searchParams.get("onlyId")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createScore posts the JSON body and reads the created score", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleScore));
    const client = createClient({ fetch });
    const score = (await client.createScore({
      privacy: "private",
      title: "Prelude",
    })) as { title: string };
    expect(score.title).toBe("Prelude");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ privacy: "private", title: "Prelude" });
  });

  test("listCollections forwards pagination and sorting parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "root" }]));
    const client = new FlatClient({ fetch });
    const collections = await client.listCollections({
      parent: "root",
      sort: "title",
      direction: "asc",
      limit: 10,
    });
    expect(collections).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/collections");
    expect(url.searchParams.get("parent")).toBe("root");
    expect(url.searchParams.get("sort")).toBe("title");
    expect(url.searchParams.get("direction")).toBe("asc");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("call() resolves path placeholders and encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "rev_1" }));
    const client = new FlatClient({ fetch });
    await client.call("getScoreRevision", {
      path: { score: "score_1", revision: "last" },
      query: { sharingKey: "abc" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/scores/score_1/revisions/last");
    expect(url.searchParams.get("sharingKey")).toBe("abc");
  });

  test("rejects path traversal, missing parameters and unknown operations", async () => {
    const client = new FlatClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("getScore", { path: { score: "../admin" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.call("getScore")).rejects.toThrow("Missing required path parameter: score");
    await expect(client.call("nope")).rejects.toThrow("Unknown operation: nope");
    expect(() => client.buildUrl("/scores/{score}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new FlatClient({ baseUrl: "ftp://example.test" }).buildUrl("/me")).toThrow(
      "Unsupported protocol"
    );
    const client = new FlatClient({ baseUrl: "https://example.test/v2/" });
    expect(client.buildUrl("/me").toString()).toBe("https://example.test/v2/me");
    expect(client.buildUrl("/organizations/users", {}, { role: ["teacher", "admin"] }).toString()).toBe(
      "https://example.test/v2/organizations/users?role=teacher&role=admin"
    );
  });

  test("retries 429 honouring Retry-After and 503 before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : call === 2
          ? json({ message: "unavailable" }, 503)
          : json({ id: "u_1" })
    );
    const client = new FlatClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getAuthenticatedUser()).resolves.toEqual({ id: "u_1" });
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError when retries are exhausted and never retries 4xx", async () => {
    const failing = mockFetch(() => json({ message: "down" }, 502));
    const client = new FlatClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listClasses().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);

    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const strict = new FlatClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(strict.getClass("missing")).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
  });

  test("rejects malformed JSON but keeps text payloads for exports", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FlatClient({ fetch, maxRetries: 0 });
    await expect(client.listClasses()).rejects.toThrow("Malformed JSON response");

    const exportMock = mockFetch(() => new Response("a,b\n1,2", { status: 200 }));
    const exportClient = new FlatClient({ fetch: exportMock.fetch });
    const csv = await exportClient.call("exportSubmissionsReviewsAsCsv", {
      path: { class: "c_1", assignment: "a_1" },
    });
    expect(csv).toBe("a,b\n1,2");
  });

  test("forwards custom headers, aborts via the caller signal and blocks CRLF", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new FlatClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listClasses({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injection = new FlatClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injection.listClasses()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("get_score handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleScore));
    const tools = createMcpTools(new FlatClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_score");
    if (!tool) {
      throw new Error("get_score tool missing");
    }
    const result = await tool.handler({ score: "score_1", query: { sharingKey: "k" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").title).toBe("Prelude");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/scores/score_1");
    expect(url.searchParams.get("sharingKey")).toBe("k");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new FlatClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_score", { score: "a/b" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_score", { score: "score_1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("post_score_comment and delete_score run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/comments") ? json({ id: "c_1" }) : new Response("", { status: 204 })
    );
    const server = createMcpServer(new FlatClient({ fetch }));
    const created = await server.callTool("post_score_comment", {
      score: "score_1",
      body: { comment: "Nice work" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").id).toBe("c_1");
    const deleted = await server.callTool("delete_score", { score: "score_1", query: { now: true } });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{}");
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  test("unknown tools fail and the default server lists every endpoint", async () => {
    const server = createMcpServer(new FlatClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-flat.io-2.13.0-openapi");
    expect(server.version).toBe("2.13.0");
    expect(MCP_SERVER.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
