import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  init: RequestInit | undefined;
}

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(responses: Response[]): Recorded[] {
  const calls: Recorded[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: new URL(String(input)), init });
    const next = responses.shift();
    if (!next) {
      throw new Error("unexpected fetch call");
    }
    return next;
  }) as typeof fetch;
  return calls;
}

describe("SDK surface", () => {
  test("SDK_ENDPOINTS exposes every documented operation with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(827);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(827);
    expect(SDK_ENDPOINTS[0]).toEqual({ method: "GET", path: "/", operationId: "get_" });
    const repoGet = SDK_ENDPOINTS.find(
      (e) => e.method === "GET" && e.path === "/repos/{owner}/{repo}/issues/{issue_number}"
    );
    expect(repoGet?.operationId).toBe("get_repos_by_owner_by_repo_issues_by_issue_number");
  });

  test("buildUrl substitutes path parameters and query values", () => {
    const client = createClient({ baseUrl: "https://ghe.example.com/api/v3" });
    const url = client.buildUrl(
      "/repos/{owner}/{repo}/issues/{issue_number}",
      { owner: "octo cat", repo: "hello", issue_number: 42 },
      { state: "open", per_page: 30, ignored: undefined }
    );
    expect(url.pathname).toBe("/api/v3/repos/octo%20cat/hello/issues/42");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("30");
    expect(url.searchParams.has("ignored")).toBe(false);
  });

  test("buildUrl rejects missing and traversing path parameters", () => {
    const client = createClient({ baseUrl: "https://api.github.com" });
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "a" })).toThrow(
      "Missing required path parameter: repo"
    );
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "..", repo: "x" })).toThrow(
      "Unsafe path parameter: owner"
    );
  });

  test("GET sends bearer auth, accept header and returns parsed JSON", async () => {
    const calls = mockFetch([jsonResponse({ login: "octocat", id: 1 })]);
    const client = new OrchidClient({ token: "tkn", baseUrl: "https://api.github.com" });
    const user = await client.get<{ login: string }>("/user");
    expect(user.login).toBe("octocat");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.toString()).toBe("https://api.github.com/user");
    expect(calls[0]?.init?.method).toBe("GET");
    const headers = calls[0]?.init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer tkn");
    expect(headers.get("Accept")).toBe("application/vnd.github+json");
  });

  test("POST serialises a JSON body and supports an async token provider", async () => {
    const calls = mockFetch([jsonResponse({ id: 7 }, 201)]);
    const client = new OrchidClient({ token: async () => "async-token" });
    const created = await client.post<{ id: number }>("/orgs/{org}/repos", {
      pathParams: { org: "acme" },
      body: { name: "demo" },
    });
    expect(created.id).toBe(7);
    expect(calls[0]?.url.toString()).toBe("https://api.github.com/orgs/acme/repos");
    expect(calls[0]?.init?.body).toBe(JSON.stringify({ name: "demo" }));
    const headers = calls[0]?.init?.headers as Headers;
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Authorization")).toBe("Bearer async-token");
  });

  test("retries transient 503 responses and honours Retry-After on 429", async () => {
    const calls = mockFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }),
      jsonResponse({ ok: true }),
    ]);
    const client = new OrchidClient({ baseDelayMs: 1, maxRetries: 3 });
    const result = await client.get<{ ok: boolean }>("/zen");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(3);
  });

  test("throws a typed ApiError for non-retryable failures", async () => {
    mockFetch([jsonResponse({ message: "Not Found" }, 404)]);
    const client = new OrchidClient({ maxRetries: 0 });
    const error = await client.get("/missing").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ message: "Not Found" });
  });

  test("rejects CRLF injection in custom headers", async () => {
    mockFetch([jsonResponse({})]);
    const client = new OrchidClient({ headers: { "X-Test": "ok\r\nInjected: 1" } });
    await expect(client.get("/")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS covers 100% of SDK endpoints with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method.toUpperCase()} ${t.path}`));
    expect(toolNamesMatch(sdkKeys, toolKeys)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("tool handler dispatches through the SDK and returns text content", async () => {
    const calls = mockFetch([jsonResponse({ full_name: "acme/demo" })]);
    const server = createMcpServer(new OrchidClient({ token: "tkn" }));
    const tool = MCP_TOOLS.find((t) => t.method === "GET" && t.path === "/repos/{owner}/{repo}");
    expect(tool).toBeDefined();
    const result = await server.callTool(tool?.name ?? "", {
      pathParams: { owner: "acme", repo: "demo" },
      query: { per_page: 5 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ full_name: "acme/demo" });
    expect(calls[0]?.url.toString()).toBe("https://api.github.com/repos/acme/demo?per_page=5");
  });

  test("invalid tool input and unknown tools return error results", async () => {
    mockFetch([]);
    const server = createMcpServer(new OrchidClient());
    const tool = MCP_TOOLS[0];
    const invalid = await server.callTool(tool?.name ?? "", { unexpected: true });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("listTools exposes name, description and schema for every tool", () => {
    const listed = MCP_SERVER.listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    expect(listed.every((t) => t.name.length > 0 && t.description.length > 0)).toBe(true);
  });
});

function toolNamesMatch(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const key of a) {
    if (!b.has(key)) {
      return false;
    }
  }
  return true;
}
