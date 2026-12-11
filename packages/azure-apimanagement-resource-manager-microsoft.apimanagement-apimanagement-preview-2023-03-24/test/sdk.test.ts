import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  resolveOperation,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, inputSchemaFor } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  body: string | null;
  headers: Headers;
}

interface MockServer {
  readonly url: string;
  readonly calls: Recorded[];
  stop(): void;
}

const running: MockServer[] = [];

function startServer(handler: (call: Recorded, index: number) => Response): MockServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const call: Recorded = {
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        body: request.method === "GET" || request.method === "HEAD" ? null : await request.text(),
        headers: request.headers,
      };
      calls.push(call);
      return handler(call, calls.length);
    },
  });
  const mock: MockServer = {
    url: `http://localhost:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const WORKSPACE_PATH_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
};

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/apis/{apiId}?export=true"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/namedValues/{namedValueId}"
    );
    expect(resolveOperation("Workspace_Get").method).toBe("GET");
  });

  test("rejects unknown operations and unsafe path values", () => {
    expect(() => resolveOperation("Nope_Missing")).toThrow("Unknown operation");
    expect(() => expandPath("/a/{id}", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/a/{id}", { id: ".." })).toThrow("Invalid path parameter");
    expect(() => expandPath("/a/{id}", { id: "x/y" })).toThrow("Invalid path parameter");
    expect(expandPath("/a/{id}", { id: "ok value" })).toBe("/a/ok%20value");
  });
});

describe("OrchidClient", () => {
  test("lists workspaces with path parameters and query options", async () => {
    const payload = { value: [{ name: "ws-1" }], nextLink: null };
    const server = startServer(() => json(payload));
    const client = new OrchidClient({ baseUrl: server.url });
    const result = await client.call("Workspace_ListByService", {
      path: WORKSPACE_PATH_PARAMS,
      query: { $top: 10, $skip: 0 },
    });
    expect(result).toEqual(payload);
    expect(server.calls).toHaveLength(1);
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/workspaces"
    );
    expect(call?.search.get("$top")).toBe("10");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("exposes a camel-cased method per operation and sends JSON bodies", async () => {
    const server = startServer(() => json({ name: "ws-1" }, 201));
    const client = createClient({ baseUrl: server.url, headers: { "x-ms-test": "1" } });
    expect(Object.keys(client.operations)).toHaveLength(SDK_ENDPOINTS.length);
    const create = client.operations["workspaceCreateOrUpdate"];
    expect(typeof create).toBe("function");
    const created = await create?.({
      path: { ...WORKSPACE_PATH_PARAMS, workspaceId: "ws-1" },
      body: { properties: { displayName: "Workspace one" } },
    });
    expect(created).toEqual({ name: "ws-1" });
    const call = server.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.pathname.endsWith("/workspaces/ws-1")).toBe(true);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("x-ms-test")).toBe("1");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { displayName: "Workspace one" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const server = startServer((_call, index) =>
      index === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "ws-1" })
    );
    const client = new OrchidClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("Workspace_Get", { path: { ...WORKSPACE_PATH_PARAMS, workspaceId: "ws-1" } })
    ).resolves.toEqual({ id: "ws-1" });
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const server = startServer(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("Workspace_Get", { path: { ...WORKSPACE_PATH_PARAMS, workspaceId: "ws-1" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(server.calls).toHaveLength(2);
  });

  test("does not retry client errors and rejects malformed JSON", async () => {
    const server = startServer((call) =>
      call.pathname.endsWith("/broken")
        ? new Response("{not-json", { status: 200 })
        : json({ message: "bad key" }, 401)
    );
    const client = new OrchidClient({ baseUrl: server.url, maxRetries: 3 });
    await expect(
      client.call("Workspace_Get", { path: { ...WORKSPACE_PATH_PARAMS, workspaceId: "ws-2" } })
    ).rejects.toThrow("HTTP 401");
    expect(server.calls).toHaveLength(1);
    await expect(
      client.call("Workspace_Get", { path: { ...WORKSPACE_PATH_PARAMS, workspaceId: "broken" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks cross-origin and unsupported base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/workspaces")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x")
    ).toThrow("URL origin mismatch");
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("/a\\b")
    ).toThrow("URL origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation with a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe(tool.method.toUpperCase());
      expect(tool.path.startsWith("/subscriptions/")).toBe(true);
    }
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "Workspace_Get");
    expect(getTool?.name).toBe("workspace_get");
    const schema = inputSchemaFor("Workspace_Get");
    expect(schema.safeParse({ path: { ...WORKSPACE_PATH_PARAMS, workspaceId: "ws-1" } }).success).toBe(
      true
    );
    expect(schema.safeParse({ path: { ...WORKSPACE_PATH_PARAMS } }).success).toBe(false);
    expect(schema.safeParse({ path: WORKSPACE_PATH_PARAMS, unexpected: true }).success).toBe(false);
  });

  test("tool handlers execute the SDK call and report failures", async () => {
    const server = startServer((call) =>
      call.pathname.endsWith("/ws-err") ? json({ message: "forbidden" }, 403) : json({ name: "ws-ok" })
    );
    const tools = createMcpTools(new OrchidClient({ baseUrl: server.url }));
    const tool = tools.find((entry) => entry.operationId === "Workspace_Get");
    if (!tool) {
      throw new Error("Workspace_Get tool missing");
    }
    const ok = await tool.handler({ path: { ...WORKSPACE_PATH_PARAMS, workspaceId: "ws-ok" } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe('{"name":"ws-ok"}');
    const failure = await tool.handler({ path: { ...WORKSPACE_PATH_PARAMS, workspaceId: "ws-err" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const invalid = await tool.handler({ path: {} });
    expect(invalid.isError).toBe(true);
  });

  test("server dispatches tools by name and rejects unknown ones", async () => {
    const server = startServer(() => json({ value: [] }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.url }));
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    const result = await mcp.callTool("workspace_list_by_service", { path: WORKSPACE_PATH_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[]}');
    const missing = await mcp.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.calls).toHaveLength(1);
  });
});
