import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GithubClient,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  parseRouteManifest,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames, toolName } from "../src/mcp";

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

const rootPayload = {
  current_user_url: "https://api.github.com/user",
  repository_url: "https://api.github.com/repos/{owner}/{repo}",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /");
    expect(keys).toContain("GET /repos/{owner}/{repo}");
    expect(keys).toContain("POST /repos/{owner}/{repo}/issues");
    expect(keys).toContain("DELETE /repos/{owner}/{repo}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("parseRouteManifest expands multi-method lines and ignores blanks", () => {
    const parsed = parseRouteManifest("\n/repos/{owner}/{repo} GET,PATCH,DELETE\n/x POST\n");
    expect(parsed.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /repos/{owner}/{repo}",
      "PATCH /repos/{owner}/{repo}",
      "DELETE /repos/{owner}/{repo}",
      "POST /x",
    ]);
    expect(parsed[0]?.operationId).toBe("get-repos-owner-repo");
  });

  test("findEndpoint resolves known operations only", () => {
    expect(findEndpoint("get", "/")?.method).toBe("GET");
    expect(findEndpoint("GET", "/definitely/not/a/route")).toBeUndefined();
  });
});

describe("GithubClient", () => {
  test("GET the API root with default headers", async () => {
    const { fetch, calls } = mockFetch(() => json(rootPayload));
    const client = new GithubClient({ fetch });
    const result = await client.get<{ current_user_url: string }>("/");
    expect(result.current_user_url).toBe("https://api.github.com/user");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github+json");
    expect(calls[0]?.headers.get("User-Agent")).toBe("orchid-ghes-sdk");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("sends the token and substitutes path parameters safely", async () => {
    const { fetch, calls } = mockFetch(() => json({ full_name: "octo/hello" }));
    const client = createClient({ fetch, token: "secret-token", baseUrl: "https://ghe.example/api/v3" });
    const repo = await client.get<{ full_name: string }>("/repos/{owner}/{repo}", {
      pathParams: { owner: "octo", repo: "hello" },
      query: { per_page: 10, sort: "created" },
    });
    expect(repo.full_name).toBe("octo/hello");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ghe.example");
    expect(url.pathname).toBe("/api/v3/repos/octo/hello");
    expect(url.searchParams.get("per_page")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("created");
    expect(calls[0]?.headers.get("Authorization")).toBe("token secret-token");
  });

  test("posts a JSON body and appends array query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: 7 }, 201));
    const client = new GithubClient({ fetch });
    const issue = await client.post<{ number: number }>("/repos/{owner}/{repo}/issues", {
      pathParams: { owner: "octo", repo: "hello" },
      body: { title: "Bug" },
      query: { labels: ["bug", "p1"] },
    });
    expect(issue.number).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "Bug" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("labels")).toEqual(["bug", "p1"]);
  });

  test("validates path parameters and blocks traversal", () => {
    const client = new GithubClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "octo" })).toThrow(
      "Missing required path parameter: repo"
    );
    expect(() =>
      client.buildUrl("/repos/{owner}/{repo}", { owner: "../../etc", repo: "x" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "a/b", repo: "x" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new GithubClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    expect(
      client.buildUrl("/repos/{owner}/{repo}", { owner: "a b", repo: "c" }).pathname
    ).toBe("/repos/a%20b/c");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json(rootPayload)
    );
    const client = new GithubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.get<typeof rootPayload>("/");
    expect(result.current_user_url).toBe(rootPayload.current_user_url);
    expect(calls).toHaveLength(2);
  });

  test("retries secondary rate limits (403 with exhausted quota)", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "API rate limit exceeded" }, 403, { "x-ratelimit-remaining": "0" })
        : json(rootPayload)
    );
    const client = new GithubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.get("/");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new GithubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("/").catch((err: unknown) => err);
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
    await expect(client.get("/definitely/not/a/route")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new GithubClient({ fetch, maxRetries: 0 });
    await expect(client.get("/")).rejects.toThrow("Malformed JSON response");
  });

  test("returns plain text bodies untouched", async () => {
    const { fetch } = mockFetch(
      () => new Response("# Hello", { status: 200, headers: { "Content-Type": "text/html" } })
    );
    const client = new GithubClient({ fetch, maxRetries: 0 });
    const html = await client.request<string>("POST", "/markdown", { body: { text: "# Hello" } });
    expect(html).toBe("# Hello");
  });

  test("rejects CRLF header injection", async () => {
    const client = new GithubClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.get("/")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GithubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get("/", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out slow requests via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new GithubClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.get("/")).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique snake_case slugs", () => {
    const root = { method: "GET", path: "/", operationId: "root" };
    expect(toolName(root)).toBe("root_get");
    expect(
      toolName({ method: "DELETE", path: "/repos/{owner}/{repo}", operationId: "delete-repo" })
    ).toBe("repos_owner_repo_delete");
    expect(pathParamNames("/repos/{owner}/{repo}/issues/{issue_number}")).toEqual([
      "owner",
      "repo",
      "issue_number",
    ]);
  });

  test("handler executes the SDK call with path, query, headers and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: 3 }, 201));
    const tools = createMcpTools(new GithubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "repos_owner_repo_issues_post");
    if (!tool) {
      throw new Error("issue creation tool missing");
    }
    const result = await tool.handler({
      owner: "octo",
      repo: "hello",
      body: { title: "Bug" },
      query: { labels: ["bug"] },
      headers: { Accept: "application/vnd.github.v3+json" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ number: 3 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github.v3+json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/repos/octo/hello/issues");
    expect(url.searchParams.getAll("labels")).toEqual(["bug"]);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Bad credentials" }, 401));
    const server = createMcpServer(new GithubClient({ fetch, maxRetries: 0 }));
    const missing = await server.callTool("repos_owner_repo_get", {});
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const wrongType = await server.callTool("repos_owner_repo_get", { owner: {}, repo: "x" });
    expect(wrongType.isError).toBe(true);
    const failure = await server.callTool("repos_owner_repo_get", { owner: "octo", repo: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the manifest", async () => {
    const server = createMcpServer(new GithubClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-github.com-ghes-3.0-1.1.4-openapi");
    expect(server.version).toBe("1.1.4");
  });

  test("root tool calls GET / and returns the hypermedia payload", async () => {
    const { fetch, calls } = mockFetch(() => json(rootPayload));
    const server = createMcpServer(new GithubClient({ fetch }));
    const result = await server.callTool("root_get", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(rootPayload);
    expect(calls[0]?.url).toBe("https://api.github.com/");
  });
});
