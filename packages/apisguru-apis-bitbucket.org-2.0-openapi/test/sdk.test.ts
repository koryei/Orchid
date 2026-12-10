import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  buildQueryString,
  createClient,
  expandPath,
  getEndpoint,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(305);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(305);
    expect(keys.has("GET /repositories/{workspace}/{repo_slug}")).toBe(true);
    expect(keys.has("GET /workspaces/{workspace}/search/code")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("operationIds are unique and resolvable", () => {
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(305);
    expect(getEndpoint("getRepository")?.path).toBe("/repositories/{workspace}/{repo_slug}");
    expect(getEndpoint("nope")).toBeUndefined();
  });
});

describe("path and query helpers", () => {
  test("expandPath substitutes and URL-encodes parameters", () => {
    expect(expandPath("/repositories/{workspace}/{repo_slug}", { workspace: "a b", repo_slug: "x" })).toBe(
      "/repositories/a%20b/x"
    );
  });

  test("expandPath rejects missing and traversal parameters", () => {
    expect(() => expandPath("/repositories/{workspace}")).toThrow("Missing path parameter");
    expect(() => expandPath("/repositories/{workspace}", { workspace: ".." })).toThrow(
      "Invalid path parameter"
    );
    expect(() => expandPath("/src/{path}", { path: "a/b" })).toThrow("Invalid path parameter");
  });

  test("buildQueryString repeats arrays and skips empty values", () => {
    expect(buildQueryString({ a: "1", b: ["x", "y"], c: undefined, d: "", e: 0 })).toBe(
      "a=1&b=x&b=y&e=0"
    );
  });
});

describe("OrchidClient", () => {
  test("call dispatches by operationId onto the OpenAPI template", async () => {
    const { fetch, calls } = mockFetch(() => json({ slug: "geordi" }));
    const client = new OrchidClient({ fetch });
    const repo = await client.call<{ slug: string }>("getRepository", {
      path: { workspace: "atlassian", repo_slug: "geordi" },
    });
    expect(repo.slug).toBe("geordi");
    expect(calls[0]?.url).toBe("https://api.bitbucket.org/2.0/repositories/atlassian/geordi");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call rejects unknown operationIds", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("doesNotExist")).rejects.toThrow("Unknown operationId");
  });

  test("POST sends the JSON body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.call<{ id: number }>("createIssue", {
      path: { workspace: "w", repo_slug: "r" },
      query: { q: "state=\"new\"" },
      body: { title: "Bug" },
    });
    expect(created.id).toBe(7);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/2.0/repositories/w/r/issues");
    expect(url.searchParams.get("q")).toBe('state="new"');
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ title: "Bug" });
  });

  test("static and per-call headers are merged", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { Authorization: "Bearer t" } });
    await client.call("listWorkspaces", { headers: { "X-Trace": "abc" } });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer t");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });

  test("send exposes status and headers", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }, 202, { "X-Rate": "10" }));
    const response = await new OrchidClient({ fetch }).send("POST", "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/stopPipeline", {
      path: { workspace: "w", repo_slug: "r", pipeline_uuid: "p" },
    });
    expect(response.status).toBe(202);
    expect(response.headers.get("X-Rate")).toBe("10");
    expect(response.data).toEqual({ ok: true });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["ws"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("listWorkspaces")).resolves.toEqual(["ws"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("listWorkspaces").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ type: "error" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("getCurrentUser")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("handles empty 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const data = await new OrchidClient({ fetch }).call("deleteWorkspaceHook", {
      path: { workspace: "w", uid: "u" },
    });
    expect(data).toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getCurrentUser")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getCurrentUser", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/workspaces")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.call("getCurrentUser")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(305);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(305);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required by the input schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getRepository");
    if (!tool) {
      throw new Error("getRepository tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ workspace: "w", repo_slug: "r" }).success).toBe(true);
  });

  test("handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ slug: "geordi" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getRepository");
    if (!tool) {
      throw new Error("getRepository tool missing");
    }
    const result = await tool.handler({ workspace: "w", repo_slug: "r" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"slug\":\"geordi\"}");
    expect(calls[0]?.url).toBe("https://api.bitbucket.org/2.0/repositories/w/r");
  });

  test("handler reports invalid input and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ type: "error" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_repository", { workspace: "w" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_repository", { workspace: "w", repo_slug: "r" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain("HTTP 401");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(305);
    expect(server.name).toBe("apisguru-apis-bitbucket.org-2.0-openapi");
  });
});
