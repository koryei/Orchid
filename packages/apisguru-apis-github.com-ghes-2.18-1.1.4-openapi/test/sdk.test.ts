import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, endpointInputSchema, pathParamNames, toolName } from "../src/mcp";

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
  test("exposes a non-empty manifest with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/")).toBe(true);
    }
  });

  test("includes well-known GitHub Enterprise Server operations", () => {
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /")).toBe(true);
    expect(keys.has("GET /repos/{owner}/{repo}")).toBe(true);
    expect(keys.has("GET /users/{username}")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("buildUrl expands path params and repeats array query values", () => {
    const client = new OrchidClient({ baseUrl: "https://ghes.example.test/api/v3/" });
    const url = client.buildUrl(
      "/repos/{owner}/{repo}/issues",
      { owner: "octo cat", repo: "hello-world" },
      { state: "open", label: ["bug", "urgent"], page: 2, empty: "" }
    );
    expect(url.origin).toBe("https://ghes.example.test");
    expect(url.pathname).toBe("/api/v3/repos/octo%20cat/hello-world/issues");
    expect(url.searchParams.getAll("label")).toEqual(["bug", "urgent"]);
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("rejects missing path parameters and traversal attempts", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "octo" })).toThrow("Missing path parameter: repo");
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "..", repo: "x" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "a/b", repo: "x" })).toThrow("Unsafe path parameter");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/meta")).toThrow("Unsupported protocol");
  });

  test("getRepository sends auth, accept and user-agent headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, full_name: "octocat/Hello-World" }));
    const client = new OrchidClient({ fetch, token: "secret-token", baseUrl: "https://ghes.test/api/v3" });
    const repo = await client.getRepository("octocat", "Hello-World");
    expect(repo).toEqual({ id: 1, full_name: "octocat/Hello-World" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://ghes.test/api/v3/repos/octocat/Hello-World");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("token secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github.v3+json");
    expect(calls[0]?.headers.get("User-Agent")).toBe("orchid-sdk");
  });

  test("listRepositoryIssues forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ number: 1 }]));
    const client = createClient({ fetch });
    const issues = await client.listRepositoryIssues("octocat", "Hello-World", { state: "open", per_page: 5 });
    expect(issues).toEqual([{ number: 1 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/repos/octocat/Hello-World/issues");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("5");
  });

  test("request serializes a JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: 7 }, 201));
    const client = new OrchidClient({ fetch });
    const issue = await client.request<{ number: number }>("POST", "/repos/{owner}/{repo}/issues", {
      pathParams: { owner: "octocat", repo: "Hello-World" },
      body: { title: "Bug" },
    });
    expect(issue.number).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "Bug" });
  });

  test("request forwards per-call preview Accept headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.request("GET", "/orgs/{org}/hooks", {
      pathParams: { org: "octocat" },
      accept: "application/vnd.github.superpro-preview+json",
    });
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github.superpro-preview+json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMeta()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMeta().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser("octocat")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMeta()).rejects.toThrow("Malformed JSON response");
  });

  test("decodes non-JSON payloads as text", async () => {
    const { fetch } = mockFetch(
      () => new Response("ASCII octocat", { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getOctocat("hi")).resolves.toBe("ASCII octocat");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMeta({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getMeta()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("pathParamNames extracts ordered placeholders", () => {
    expect(pathParamNames("/repos/{owner}/{repo}/pulls/{pull_number}")).toEqual(["owner", "repo", "pull_number"]);
    expect(pathParamNames("/meta")).toEqual([]);
  });

  test("toolName normalizes operation ids and falls back to method+path", () => {
    expect(toolName("GET", "/repos/{owner}/{repo}", "repos/get")).toBe("repos_get");
    expect(toolName("GET", "/enterprise/stats/gists", "")).toBe("get_enterprise_stats_gists");
  });

  test("endpointInputSchema requires every path parameter", () => {
    const schema = endpointInputSchema("/repos/{owner}/{repo}");
    expect(schema.safeParse({ owner: "octocat" }).success).toBe(false);
    expect(schema.safeParse({ owner: "octocat", repo: "Hello-World", query: { state: "open" } }).success).toBe(true);
  });

  test("tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.path === "/repos/{owner}/{repo}" && entry.method === "GET");
    if (!tool) {
      throw new Error("repository tool missing");
    }
    const result = await tool.handler({ owner: "octocat", repo: "Hello-World", query: { page: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":42}");
    expect(calls[0]?.url).toBe("https://api.github.com/repos/octocat/Hello-World?page=1");
  });

  test("callTool reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const repoName = toolName("GET", "/repos/{owner}/{repo}", "repos/get");
    const invalid = await server.callTool(repoName, { owner: "octocat" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(repoName, { owner: "octocat", repo: "Hello-World" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
