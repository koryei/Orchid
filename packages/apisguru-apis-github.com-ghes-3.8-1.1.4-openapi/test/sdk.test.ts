import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_SERVER,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  TOOL_RECORDS,
  createMcpServer,
  createMcpTools,
  toolName,
} from "../src/index";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockClient(
  response: { status?: number; body?: string; headers?: Record<string, string> } = {},
  options: { token?: string; baseUrl?: string } = {}
): { client: OrchidClient; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const status = response.status ?? 200;
  const body = response.body ?? "{}";
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(status === 204 ? null : body, {
      status,
      headers: { "Content-Type": "application/json", ...(response.headers ?? {}) },
    });
  };
  return {
    client: new OrchidClient({ fetch: fetchFn, maxRetries: 0, ...options }),
    calls,
  };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every operation with method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(869);
    expect(SDK_ENDPOINTS.length).toBe(TOOL_RECORDS.length);
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const endpoint of SDK_ENDPOINTS) {
      if (seen.has(endpoint.operationId)) duplicates.push(endpoint.operationId);
      seen.add(endpoint.operationId);
    }
    expect(duplicates).toEqual([]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(SDK_ENDPOINTS[0]).toEqual({ method: "GET", path: "/", operationId: "meta/root" });
  });

  test("MCP_TOOLS exposes one strict-schema tool per operation", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set<string>();
    for (const tool of MCP_TOOLS) {
      keys.add(`${tool.method} ${tool.path}`);
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("tool names are unique and slugified", () => {
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    expect(toolName("repos/get")).toBe("repos_get");
    expect(toolName("enterprise-admin/list-global-webhooks")).toBe("enterprise_admin_list_global_webhooks");
  });
});

describe("SDK client", () => {
  test("GET with path parameters builds the expected URL", async () => {
    const { client, calls } = mockClient({ body: '{"id":1,"name":"hello"}' });
    const result = await client.call("repos/get", { pathParams: { owner: "octocat", repo: "hello" } });
    expect(result).toEqual({ id: 1, name: "hello" });
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.github.com/repos/octocat/hello");
  });

  test("query parameters are serialized, arrays repeated, undefined dropped", async () => {
    const { client, calls } = mockClient();
    await client.call("issues/list-for-repo", {
      pathParams: { owner: "o", repo: "r" },
      query: { state: "open", per_page: 10, labels: ["bug", "help"], sort: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/repos/o/r/issues");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("10");
    expect(url.searchParams.getAll("labels")).toEqual(["bug", "help"]);
    expect(url.searchParams.has("sort")).toBe(false);
  });

  test("POST serializes the JSON body and sets headers", async () => {
    const { client, calls } = mockClient({ status: 201, body: '{"id":42}' }, { token: "secret-token" });
    const result = await client.call("issues/create", {
      pathParams: { owner: "o", repo: "r" },
      body: { title: "Bug" },
    });
    expect(result).toEqual({ id: 42 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"title":"Bug"}');
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("204 responses resolve to undefined", async () => {
    const { client } = mockClient({ status: 204 });
    await expect(client.call("repos/delete", { pathParams: { owner: "o", repo: "r" } })).resolves.toBeUndefined();
  });

  test("non-2xx responses throw ApiError with the status and body", async () => {
    const { client } = mockClient({ status: 404, body: '{"message":"Not Found"}' });
    let caught: unknown = null;
    try {
      await client.call("repos/get", { pathParams: { owner: "o", repo: "missing" } });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(404);
    expect((caught as ApiError).body).toEqual({ message: "Not Found" });
  });

  test("missing path parameters and unknown operations are rejected", async () => {
    const { client } = mockClient();
    await expect(client.call("repos/get", { pathParams: { owner: "o" } })).rejects.toThrow(
      "Missing path parameter: repo"
    );
    expect(() => client.call("nope/nothing")).toThrow("Unknown operation: nope/nothing");
  });

  test("CRLF injection in headers is blocked", async () => {
    const { client } = mockClient();
    await expect(
      client.call("meta/get", { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("operations() returns a bound method per endpoint", async () => {
    const { client } = mockClient({ body: "[]" });
    const ops = client.operations();
    expect(Object.keys(ops).length).toBe(SDK_ENDPOINTS.length);
    await expect(ops["meta/get-zen"]?.()).resolves.toEqual([]);
  });
});

describe("MCP server", () => {
  test("callTool runs a tool handler against the SDK", async () => {
    const { client, calls } = mockClient({ body: '{"login":"octocat"}' });
    const server = createMcpServer(client);
    const result = await server.callTool(toolName("users/get-by-username"), { username: "octocat" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"login":"octocat"}');
    expect(calls[0]?.url).toBe("https://api.github.com/users/octocat");
  });

  test("input schema rejects unknown keys and missing path params", async () => {
    const { client, calls } = mockClient();
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "repos/get");
    expect(tool).toBeDefined();
    const bad = await tool?.handler({ owner: "o", repo: "r", nope: 1 });
    expect(bad?.isError).toBe(true);
    const missing = await tool?.handler({ owner: "o" });
    expect(missing?.isError).toBe(true);
    expect(calls.length).toBe(0);
  });

  test("handler reports HTTP failures as error content", async () => {
    const { client } = mockClient({ status: 500, body: '{"message":"boom"}' });
    const server = createMcpServer(client);
    const result = await server.callTool(toolName("meta/get"), {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tool names and listTools are handled", async () => {
    const server = createMcpServer(mockClient().client);
    const listed = server.listTools();
    expect(listed.length).toBe(SDK_ENDPOINTS.length);
    expect(listed[0]?.inputSchema).toBeDefined();
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("default server exports are wired", () => {
    expect(MCP_SERVER.name).toBe("apisguru-apis-github.com-ghes-3.8-1.1.4-openapi");
    expect(MCP_SERVER.tools.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
