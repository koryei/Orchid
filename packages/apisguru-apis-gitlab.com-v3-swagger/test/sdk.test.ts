import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS_BY_ID,
  OrchidClient,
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

describe("endpoint manifest", () => {
  test("lists every operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(358);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(OPERATIONS_BY_ID.size).toBe(ids.length);
  });

  test("exposes representative operations from every tag group", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /v3/projects/{id}")).toBe(true);
    expect(keys.has("PUT /v3/projects/{id}/services/slack")).toBe(true);
    expect(keys.has("POST /v3/projects/{id}/(ref/{ref}/)trigger/builds")).toBe(true);
    expect(keys.has("GET /v3/version")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("GET substitutes path parameters and forwards query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, name: "demo" }));
    const client = new OrchidClient({ fetch });
    const project = await client.call<{ id: number }>("getV3ProjectsId", {
      path: { id: 42 },
      query: { statistics: true, per_page: 20 },
    });
    expect(project.id).toBe(42);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://gitlab.com");
    expect(url.pathname).toBe("/api/v3/projects/42");
    expect(url.searchParams.get("statistics")).toBe("true");
    expect(url.searchParams.get("per_page")).toBe("20");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("POST serialises the form body and sets the form content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }, 201));
    const client = createClient({ fetch });
    await client.call("postV3Groups", { body: { name: "team", path: "team", visibility_level: 20 } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("name=team&path=team&visibility_level=20");
  });

  test("sends the private token as a header, or as a query parameter when configured", async () => {
    const headerMock = mockFetch(() => json([]));
    await new OrchidClient({ fetch: headerMock.fetch, privateToken: "secret-token" }).call("getV3Projects");
    expect(headerMock.calls[0]?.headers.get("PRIVATE-TOKEN")).toBe("secret-token");

    const queryMock = mockFetch(() => json([]));
    await new OrchidClient({
      fetch: queryMock.fetch,
      privateToken: "secret-token",
      tokenQueryParam: "private_token",
    }).call("getV3Projects");
    expect(queryMock.calls[0]?.headers.get("PRIVATE-TOKEN")).toBeNull();
    expect(new URL(queryMock.calls[0]?.url ?? "").searchParams.get("private_token")).toBe("secret-token");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getV3Todos")).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "404 Not Found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.call("getV3ProjectsId", { path: { id: 999 } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "404 Not Found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getV3Version")).rejects.toThrow("Malformed JSON response");
  });

  test("buildUrl blocks unsafe path parameters and unknown protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v3/projects/{id}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/v3/projects/{id}", { id: "../../admin" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v3/projects/{id}", { id: "a/b" })).toThrow("Unsafe path parameter");
    const url = client.buildUrl("/v3/projects/{id}", { id: "group%2Fproject" });
    expect(url.pathname).toBe("/api/v3/projects/group%252Fproject");
    expect(() => new OrchidClient({ baseUrl: "ftp://gitlab.com" }).buildUrl("/v3/version")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod-schema tool with a handler per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    const specKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys).toEqual(specKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("handlers execute the bound SDK operation", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, name: "runner" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getV3ProjectsIdRunners");
    if (!tool) {
      throw new Error("getV3ProjectsIdRunners tool missing");
    }
    const result = await tool.handler({ id: 5, query: { scope: "active" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":1,\"name\":\"runner\"}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/projects/5/runners");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("scope")).toBe("active");
  });

  test("callTool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "401 Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_v3_projects_id", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_v3_projects_id", { id: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("not_a_tool", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
