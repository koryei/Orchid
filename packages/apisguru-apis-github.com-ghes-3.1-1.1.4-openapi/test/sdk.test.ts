import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools, pathParameterNames, toolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

describe("endpoint manifest", () => {
  test("is non-empty, unique and fully described", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(500);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("contains the documented root and repository operations", () => {
    const find = (method: string, path: string): boolean =>
      SDK_ENDPOINTS.some((entry) => entry.method === method && entry.path === path);
    expect(find("GET", "/")).toBe(true);
    expect(find("GET", "/repos/{owner}/{repo}")).toBe(true);
    expect(find("POST", "/repos/{owner}/{repo}/issues")).toBe(true);
    expect(find("GET", "/rate_limit")).toBe(true);
  });
});

describe("expandPath", () => {
  test("substitutes and encodes every placeholder", () => {
    expect(expandPath("/repos/{owner}/{repo}", { owner: "octo cat", repo: "hello" })).toBe(
      "/repos/octo%20cat/hello"
    );
    expect(expandPath("/teams/{team_id}/members", { team_id: 7 })).toBe("/teams/7/members");
  });

  test("rejects missing, traversal and control-character values", () => {
    expect(() => expandPath("/repos/{owner}/{repo}", { owner: "octo" })).toThrow("Missing path parameter");
    expect(() => expandPath("/repos/{owner}", { owner: ".." })).toThrow("Unsafe value");
    expect(() => expandPath("/repos/{owner}", { owner: "a/b" })).toThrow("Unsafe value");
    expect(() => expandPath("/repos/{owner}", { owner: "a\r\nb" })).toThrow("Unsafe value");
  });

  test("pathParameterNames lists placeholders in order", () => {
    expect(pathParameterNames("/repos/{owner}/{repo}/issues/{issue_number}")).toEqual([
      "owner",
      "repo",
      "issue_number",
    ]);
  });
});

describe("OrchidClient", () => {
  test("buildUrl keeps the configured origin and expands array query values", () => {
    const client = new OrchidClient({ baseUrl: "https://ghe.test/api/v3/" });
    const url = client.buildUrl("/repos", { per_page: 5, labels: ["bug", "help wanted"], empty: "" });
    expect(url.origin).toBe("https://ghe.test");
    expect(url.pathname).toBe("/api/v3/repos");
    expect(url.searchParams.get("per_page")).toBe("5");
    expect(url.searchParams.getAll("labels")).toEqual(["bug", "help wanted"]);
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("sends the token header and per-call headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch, token: "secret-token", headers: { "X-Trace": "abc" } });
    await client.get("/meta", { headers: { "X-Call": "1" } });
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("token secret-token");
    expect(call?.headers.get("X-Trace")).toBe("abc");
    expect(call?.headers.get("X-Call")).toBe("1");
    expect(call?.headers.get("Accept")).toBe("application/vnd.github.v3+json");
  });

  test("call() resolves an operationId and sends a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1 }, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://ghe.test/api/v3" });
    const result = await client.call<{ id: number }>("issues/create", {
      pathParams: { owner: "octo", repo: "hello" },
      body: { title: "Bug" },
    });
    expect(result).toEqual({ id: 1 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://ghe.test/api/v3/repos/octo/hello/issues");
    expect(calls[0]?.body).toBe(JSON.stringify({ title: "Bug" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get("/zen")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError and stops retrying after the retry budget", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("/zen").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Not Found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get("/repos/o/r")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get("/zen")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get("/zen", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://ghe.test/api/v3" });
    expect(() => client.buildUrl("/zen")).toThrow("Unsupported protocol");
  });

  test("endpoint() throws for unknown operation ids", () => {
    const client = new OrchidClient();
    expect(() => client.endpoint("does/not-exist")).toThrow("Unknown operationId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS.slice(0, 50)) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique and derived from operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(toolName("repos/get")).toBe("repos_get");
    expect(toolName("oauth-authorizations/delete-grant")).toBe("oauth_authorizations_delete_grant");
  });

  test("input schema requires every path parameter of the template", () => {
    const endpoint = { method: "GET", path: "/repos/{owner}/{repo}", operationId: "repos/get" };
    const schema = buildInputSchema(endpoint);
    expect(schema.safeParse({ owner: "octo" }).success).toBe(false);
    expect(schema.safeParse({ owner: "octo", repo: "hello" }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ full_name: "octo/hello" }));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: "https://ghe.test/api/v3" }));
    const tool = tools.find((entry) => entry.operationId === "repos/get");
    if (!tool) {
      throw new Error("repos/get tool missing");
    }
    const result = await tool.handler({ owner: "octo", repo: "hello", query: { page: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ full_name: "octo/hello" }));
    expect(calls[0]?.url).toBe("https://ghe.test/api/v3/repos/octo/hello?page=1");
  });

  test("handler reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Not Found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("repos_get", { owner: "octo" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("repos_get", { owner: "octo", repo: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.version).toBe("1.1.4");
  });
});
