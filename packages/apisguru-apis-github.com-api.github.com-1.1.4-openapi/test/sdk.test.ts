import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  pathParameterNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
    expect(SDK_ENDPOINTS.length).toBe(845);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(845);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.method === "GET" && e.path === "/repos/{owner}/{repo}")).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.method === "POST" && e.path === "/repos/{owner}/{repo}/merges")).toBe(true);
  });

  test("extracts path parameter names from a template", () => {
    expect(pathParameterNames("/repos/{owner}/{repo}/issues/{issue_number}")).toEqual([
      "owner",
      "repo",
      "issue_number",
    ]);
    expect(pathParameterNames("/zen")).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("call() resolves the operationId to its method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ login: "octocat", id: 1 }));
    const client = new OrchidClient({ fetch, token: "t0ken" });
    const me = await client.call("users/get-authenticated");
    expect(me).toEqual({ login: "octocat", id: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.github.com/user");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer t0ken");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github+json");
  });

  test("path parameters are encoded and query parameters serialized", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.call("issues/list-for-repo", {
      path: { owner: "octo cat", repo: "hello/world" },
      query: { state: "open", per_page: 30, draft: false, ignored: undefined, empty: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/repos/octo%20cat/hello%2Fworld/issues");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("30");
    expect(url.searchParams.get("draft")).toBe("false");
    expect(url.searchParams.has("ignored")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("write operations send a JSON body with the right method", async () => {
    const { fetch, calls } = mockFetch(() => json({ merged: true }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.call("repos/merge", {
      path: { owner: "octocat", repo: "Hello-World" },
      body: { base: "master", head: "feature" },
    });
    expect(result).toEqual({ merged: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.github.com/repos/octocat/Hello-World/merges");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["ok"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("meta/get-zen")).resolves.toEqual(["ok"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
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
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("users/get-by-username", { path: { username: "ghost" } })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("meta/get-zen")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("meta/get", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/zen")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/repos/{owner}/{repo}")).toThrow("Missing path parameter: owner");
  });

  test("unknown operationIds are rejected", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.endpoint("does/not-exist")).toThrow("Unknown operationId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(845);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(845);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required by the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "repos/get");
    if (!tool) {
      throw new Error("repos/get tool missing");
    }
    expect(tool.method).toBe("GET");
    expect(tool.path).toBe("/repos/{owner}/{repo}");
    expect(tool.inputSchema.safeParse({ owner: "octocat", repo: "Hello-World" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ owner: "octocat" }).success).toBe(false);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Hello-World" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "repos/get");
    if (!tool) {
      throw new Error("repos/get tool missing");
    }
    const result = await tool.handler({ owner: "octocat", repo: "Hello-World", query: { per_page: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"Hello-World\"}");
    expect(calls[0]?.url).toBe("https://api.github.com/repos/octocat/Hello-World?per_page=1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "gists/create");
    if (!tool) {
      throw new Error("gists/create tool missing");
    }
    const invalid = await server.callTool(tool.name, { body: "not-an-object" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(tool.name, { body: { files: { "a.txt": { content: "hi" } } } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(845);
  });
});
