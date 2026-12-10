import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GithubClient,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("lists every operation once with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(500);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS[0]).toEqual({ method: "GET", path: "/", operationId: "meta/root" });
    expect(keys).toContain("GET /repos/{owner}/{repo}/pulls");
    expect(keys).toContain("DELETE /repos/{owner}/{repo}/pulls/comments/{comment_id}");
  });
});

describe("GithubClient", () => {
  test("sends a GET to the API root with GitHub media type and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ current_user_url: "https://github.com/api/v3/user" }));
    const client = new GithubClient({ fetch, token: "t0ken" });
    const root = await client.call<{ current_user_url: string }>("meta/root");
    expect(root.current_user_url).toBe("https://github.com/api/v3/user");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://github.com/api/v3/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github+json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer t0ken");
  });

  test("substitutes path parameters and passes query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ number: 1 }]));
    const client = createClient({ fetch });
    const pulls = await client.call<{ number: number }[]>("pulls/list", {
      pathParams: { owner: "octocat", repo: "Hello-World" },
      query: { state: "open", per_page: 30, draft: false, empty: "", missing: undefined },
    });
    expect(pulls).toEqual([{ number: 1 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v3/repos/octocat/Hello-World/pulls");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("30");
    expect(url.searchParams.get("draft")).toBe("false");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });

  test("serialises a JSON body for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1 }, 201));
    const client = new GithubClient({ fetch });
    await client.call("issues/create", {
      pathParams: { owner: "o", repo: "r" },
      body: { title: "Bug" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"title":"Bug"}');
  });

  test("encodes path parameters and rejects missing or control-character values", () => {
    const client = new GithubClient({ fetch: mockFetch(() => json({})).fetch });
    expect(
      client.buildUrl("/repos/{owner}/{repo}", { owner: "octo cat", repo: "a/b" }).pathname
    ).toBe("/api/v3/repos/octo%20cat/a%2Fb");
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "o" })).toThrow(
      "Missing required path parameter: repo"
    );
    expect(() => client.buildUrl("/repos/{owner}", { owner: "" })).toThrow("Empty path parameter");
    expect(() => client.buildUrl("/repos/{owner}", { owner: "a\r\nb" })).toThrow(
      "Invalid control character in path parameter"
    );
  });

  test("rejects unsupported protocols and resolves custom base paths", () => {
    expect(() => new GithubClient({ baseUrl: "ftp://example.test" }).buildUrl("/meta")).toThrow(
      "Unsupported protocol"
    );
    const client = new GithubClient({ baseUrl: "https://ghe.example.test/api/v3/" });
    expect(client.buildUrl("/meta").toString()).toBe("https://ghe.example.test/api/v3/meta");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new GithubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("meta/get")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new GithubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("meta/get").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Not Found" }, 404));
    const client = new GithubClient({ fetch, maxRetries: 3 });
    await expect(client.call("repos/get", { pathParams: { owner: "o", repo: "r" } })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("returns non-JSON success payloads as text", async () => {
    const { fetch } = mockFetch(() => new Response("Keep it logically awesome.", { status: 200 }));
    const client = new GithubClient({ fetch });
    await expect(client.call("meta/get-zen")).resolves.toBe("Keep it logically awesome.");
  });

  test("rejects CRLF header injection", async () => {
    const client = new GithubClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.call("meta/get")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects unknown operation ids", async () => {
    const client = new GithubClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("does/not-exist")).rejects.toThrow("Unknown operation: does/not-exist");
  });

  test("aborts the in-flight request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GithubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("meta/get", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one uniquely named tool per endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ login: "octocat" }));
    const tools = createMcpTools(new GithubClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "users/get-by-username");
    if (!tool) {
      throw new Error("users/get-by-username tool missing");
    }
    const result = await tool.handler({ username: "octocat" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"login":"octocat"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/users/octocat");
  });

  test("validates input before calling the network and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Bad credentials" }, 401));
    const server = createMcpServer(new GithubClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("repos_get", { owner: "octocat" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const traversal = await server.callTool("repos_get", { owner: "../etc", repo: "passwd" });
    expect(traversal.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("repos_get", { owner: "octocat", repo: "Hello-World" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const server = createMcpServer(new GithubClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-github.com-ghes-3.3-1.1.4-openapi");
    expect(server.version).toBe("1.1.4");
  });
});
