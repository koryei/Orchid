import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, findEndpoint, type FetchLike } from "../src/client";
import { MCP_TOOLS, TOOL_INPUT_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(786);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(keys).toContain("GET /");
    expect(keys).toContain("POST /repos/{owner}/{repo}/issues/{issue_number}/comments");
    expect(keys).toContain("DELETE /user/starred/{owner}/{repo}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("operation ids are unique and resolvable", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(findEndpoint("get_root")?.path).toBe("/");
    expect(findEndpoint("does_not_exist")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("issues a GET and decodes the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ login: "octocat", id: 1 }));
    const client = new OrchidClient({ fetch });
    const user = await client.request<{ login: string; id: number }>("GET", "/users/{username}", {
      params: { username: "octocat" },
    });
    expect(user.login).toBe("octocat");
    expect(user.id).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.github.com/users/octocat");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github+json");
  });

  test("encodes path parameters and serialises query values", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, baseUrl: "https://ghe.example/api/v3" });
    await client.request("GET", "/repos/{owner}/{repo}/issues", {
      params: { owner: "octo cat", repo: "hello" },
      query: { state: "open", per_page: 30, labels: ["bug", "docs"], skip: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ghe.example");
    expect(url.pathname).toBe("/api/v3/repos/octo%20cat/hello/issues");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("30");
    expect(url.searchParams.getAll("labels")).toEqual(["bug", "docs"]);
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("sends a JSON body for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.request<{ id: number }>("POST", "/repos/{owner}/{repo}/issues", {
      params: { owner: "octo", repo: "hello" },
      body: { title: "Bug" },
    });
    expect(created.id).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"title":"Bug"}');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/meta")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/meta").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.request("GET", "/user")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/meta")).rejects.toThrow("Malformed JSON response");
  });

  test("handles empty 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.request("DELETE", "/user/starred/{owner}/{repo}", {
      params: { owner: "octo", repo: "hello" },
    });
    expect(result).toBeUndefined();
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.request("GET", "/meta", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, missing params and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/meta")).toThrow("Unsupported protocol");
    const local = new OrchidClient();
    expect(() => local.buildUrl("/repos/{owner}/{repo}", { owner: "octo" })).toThrow("Missing path parameter");
    const { fetch } = mockFetch(() => json({}));
    const injector = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injector.request("GET", "/meta")).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handler executes the SDK call through the client", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, title: "Bug" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.method === "GET" && entry.path === "/repos/{owner}/{repo}/issues");
    if (!tool) {
      throw new Error("issues tool missing");
    }
    const result = await tool.handler({
      params: { owner: "octo", repo: "hello" },
      query: { state: "open" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":1,"title":"Bug"}]');
    expect(calls[0]?.url).toBe("https://api.github.com/repos/octo/hello/issues?state=open");
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_root", { params: { unexpected: true } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_root", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(TOOL_INPUT_SCHEMA.safeParse({}).success).toBe(true);
  });
});
