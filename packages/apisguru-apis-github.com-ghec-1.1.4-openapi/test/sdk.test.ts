import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, pathParamNames, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { OPERATION_PARAMS } from "../src/operation-params";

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
  test("covers the whole OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(938);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys[0]).toBe("GET /");
    expect(keys).toContain("GET /repos/{owner}/{repo}");
    expect(keys).toContain("DELETE /repos/{owner}/{repo}/issues/{issue_number}/lock");
    expect(keys).toContain("POST /repos/{template_owner}/{template_repo}/generate");
    expect(keys[keys.length - 1]).toBe("GET /zen");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("every manifest entry has operation metadata keyed by method and path", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(OPERATION_PARAMS[`${endpoint.method} ${endpoint.path}`]).toBeDefined();
    }
  });
});

describe("OrchidClient", () => {
  test("GET decodes JSON and sends the GitHub media type headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ login: "octocat", id: 1 }));
    const client = new OrchidClient({ fetch, token: "tok" });
    const user = await client.get<{ login: string }>("/user");
    expect(user.login).toBe("octocat");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.github.com/user");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github+json");
    expect(calls[0]?.headers.get("X-GitHub-Api-Version")).toBe("2022-11-28");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("path placeholders are encoded and query parameters are forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.get("/repos/{owner}/{repo}/issues", {
      path: { owner: "octo cat", repo: "hello/world" },
      query: { state: "open", per_page: 5, draft: false, ignored: null },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/repos/octo%20cat/hello%2Fworld/issues");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("5");
    expect(url.searchParams.get("draft")).toBe("false");
    expect(url.searchParams.has("ignored")).toBe(false);
  });

  test("POST serialises the JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.post<{ id: number }>("/repos/{owner}/{repo}/issues", {
      path: { owner: "o", repo: "r" },
      body: { title: "bug" },
    });
    expect(created.id).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "bug" });
  });

  test("DELETE with an empty body resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete("/gists/{gist_id}", { path: { gist_id: "abc" } })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get("/rate_limit")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("/meta").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credential" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get("/user")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get("/zen")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get("/user", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/zen")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("/repos/{owner}/{repo}")).toThrow('Missing path parameter "owner"');
    expect(pathParamNames("/repos/{owner}/{repo}/issues/{issue_number}")).toEqual([
      "owner",
      "repo",
      "issue_number",
    ]);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nB: c" } });
    await expect(client.get("/zen")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required and validated by the Zod schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/repos/{owner}/{repo}");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { owner: "o", repo: "r" } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ path: { owner: "o" } }).success).toBe(false);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ full_name: "octocat/Hello-World" }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.method === "GET" && entry.path === "/repos/{owner}/{repo}"
    );
    if (!tool) throw new Error("repo tool missing");
    const result = await tool.handler({ path: { owner: "octocat", repo: "Hello-World" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"full_name":"octocat/Hello-World"}');
    expect(calls[0]?.url).toBe("https://api.github.com/repos/octocat/Hello-World");
  });

  test("handler reports HTTP failures and validation errors as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Not Found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const repoName = MCP_TOOLS.find((entry) => entry.path === "/repos/{owner}/{repo}")?.name ?? "";
    const failure = await server.callTool(repoName, { path: { owner: "o", repo: "r" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const invalid = await server.callTool(repoName, { path: { owner: "o" } });
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-github.com-ghec-1.1.4-openapi");
  });
});
