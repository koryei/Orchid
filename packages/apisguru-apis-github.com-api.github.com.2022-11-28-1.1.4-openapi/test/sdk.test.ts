import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GitHubClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  decodeOperations,
  fillPath,
  findEndpoint,
} from "../src/client.js";
import {
  MCP_TOOLS,
  buildInputSchema,
  callTool,
  findTool,
  listToolDescriptors,
  pathParamNames,
  toolName,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body?: string;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS mirrors OPERATIONS and MCP_TOOLS covers every endpoint", () => {
    expect(SDK_ENDPOINTS.length).toBe(OPERATIONS.length);
    expect(MCP_TOOLS.length).toBe(OPERATIONS.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);

    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("decodes the compact endpoint table", () => {
    const ops = decodeOperations("GET|/a/{x}|a/get\n\nPOST|/b|b/create\nmalformed\n");
    expect(ops).toEqual([
      ["GET", "/a/{x}", "a/get"],
      ["POST", "/b", "b/create"],
    ]);
  });

  test("tool names are unique and MCP-safe", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z0-9_]+$/);
    }
    expect(toolName("repos/get")).toBe("repos_get");
    expect(findEndpoint("meta/root")?.path).toBe("/");
  });
});

describe("URL building", () => {
  test("fills path parameters with URI encoding", () => {
    expect(
      fillPath("/repos/{owner}/{repo}/issues/{issue_number}", {
        owner: "octo org",
        repo: "hello/world",
        issue_number: 7,
      })
    ).toBe("/repos/octo%20org/hello%2Fworld/issues/7");
  });

  test("throws on a missing path parameter", () => {
    expect(() => fillPath("/repos/{owner}/{repo}", { owner: "octocat" })).toThrow(
      "Missing path parameter: repo"
    );
  });

  test("builds a URL with query parameters and drops empty values", () => {
    const url = new URL(
      buildUrl("https://api.github.com", "/repos/{owner}", {
        owner: "x",
        state: "open",
        empty: "",
        skip: undefined,
      })
    );
    expect(url.origin).toBe("https://api.github.com");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/")).toThrow("Unsupported protocol: file:");
  });
});

describe("GitHubClient", () => {
  test("sends default GitHub headers and parses JSON", async () => {
    const mock = makeFetch([jsonResponse({ current_user_url: "https://api.github.com/user" })]);
    const client = createClient({ fetch: mock.fetch });
    const root = await client.getRoot();

    expect(root["current_user_url"]).toBe("https://api.github.com/user");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://api.github.com/");
    expect(call?.headers.get("Accept")).toBe("application/vnd.github+json");
    expect(call?.headers.get("X-GitHub-Api-Version")).toBe("2022-11-28");
  });

  test("authenticates with a bearer token and forwards path/query parameters", async () => {
    const mock = makeFetch([jsonResponse([{ id: 1, number: 2, title: "t", state: "open" }])]);
    const client = new GitHubClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/api",
      headers: { Authorization: "Bearer token-123" },
    });
    const issues = await client.listIssues({
      owner: "octocat",
      repo: "Hello-World",
      state: "open",
      per_page: 5,
    });

    expect(issues.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/repos/octocat/Hello-World/issues");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("5");
  });

  test("serializes a JSON request body for POST", async () => {
    const mock = makeFetch([jsonResponse({ id: 9, number: 1, title: "New issue", state: "open" }, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const issue = await client.createIssue({ owner: "o", repo: "r", title: "New issue", body: "details" });

    expect(issue.title).toBe("New issue");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ title: "New issue", body: "details" });
  });

  test("rejects header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.request("GET", "/", { headers: { "X-Evil": "value\r\nInjected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("dispatches by operationId", async () => {
    const mock = makeFetch([jsonResponse({ id: 42, name: "repo", full_name: "o/repo", private: false })]);
    const client = createClient({ fetch: mock.fetch });
    const repo = await client.operation<{ id: number }>("repos/get", {
      pathParams: { owner: "o", repo: "repo" },
    });

    expect(repo.id).toBe(42);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/repos/o/repo");
  });

  test("throws for an unknown operationId", async () => {
    const client = createClient();
    await expect(client.operation("nope/nothing")).rejects.toThrow("Unknown operation: nope/nothing");
  });

  test("handles 204 responses with an empty body", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request("DELETE", "/repos/{owner}/{repo}", {
      pathParams: { owner: "o", repo: "r" },
    });
    expect(result).toBeUndefined();
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ login: "octocat", id: 1 }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const user = await client.getAuthenticatedUser();

    expect(user.login).toBe("octocat");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ id: 1, name: "r", full_name: "o/r", private: false }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const repo = await client.getRepository({ owner: "o", repo: "r" });

    expect(repo.full_name).toBe("o/r");
    expect(mock.calls.length).toBe(3);
  });

  test("does not retry a 404 and surfaces ApiError", async () => {
    const mock = makeFetch([jsonResponse({ message: "Not Found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const error = await client
      .getIssue({ owner: "o", repo: "r", issue_number: 1 })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("aborts a request when the timeout elapses", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getRoot()).rejects.toThrow("aborted");
  });
});

describe("MCP tools", () => {
  test("builds a strict schema with typed path parameters", () => {
    const schema = buildInputSchema("/repos/{owner}/{repo}/issues/{issue_number}");
    expect(schema.safeParse({ pathParams: { owner: "o", repo: "r", issue_number: 3 } }).success).toBe(true);
    expect(schema.safeParse({ pathParams: { owner: "o", repo: "r" } }).success).toBe(false);
    expect(schema.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("pathParamNames dedupes placeholders", () => {
    expect(pathParamNames("/a/{x}/b/{y}/c/{x}")).toEqual(["x", "y"]);
    expect(pathParamNames("/plain")).toEqual([]);
  });

  test("handler executes the SDK request for the tool's endpoint", async () => {
    const mock = makeFetch([jsonResponse({ id: 5, number: 1, title: "Bug", state: "open" })]);
    const tool = findTool("issues_get");
    expect(tool).toBeDefined();
    if (!tool) return;

    const input = tool.inputSchema.parse({
      pathParams: { owner: "octocat", repo: "Hello-World", issue_number: 1 },
    });
    const client = new GitHubClient({ fetch: mock.fetch });
    const result = await client.request(tool.method, tool.path, {
      pathParams: input.pathParams,
      query: input.query,
      body: input.body,
    });

    expect((result as { title: string }).title).toBe("Bug");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/repos/octocat/Hello-World/issues/1");
  });

  test("callTool validates input and dispatches", async () => {
    const mock = makeFetch([jsonResponse({ login: "octocat", id: 1 })]);
    const result = await callTool("users_get_authenticated", {}, { fetch: mock.fetch });
    expect((result as { login: string }).login).toBe("octocat");
  });

  test("callTool rejects unknown tools and invalid input", async () => {
    await expect(callTool("does_not_exist", {})).rejects.toThrow("Unknown MCP tool: does_not_exist");
    await expect(callTool("issues_get", { pathParams: { owner: "o" } })).rejects.toThrow();
  });

  test("listToolDescriptors returns name/description pairs", () => {
    const descriptors = listToolDescriptors();
    expect(descriptors.length).toBe(MCP_TOOLS.length);
    expect(descriptors[0]?.name).toBe(MCP_TOOLS[0]?.name);
    expect(typeof descriptors[0]?.description).toBe("string");
  });
});
