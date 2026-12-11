import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlAdminClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

interface Recorded {
  pathname: string;
  search: URLSearchParams;
  method: string;
  headers: Headers;
  body: string | null;
}

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

const INSTANCE_PATH = "/sql/v1beta4/projects/demo/instances/main";

async function startMock(): Promise<MockServer> {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? null : await request.text();
      calls.push({
        pathname: url.pathname,
        search: url.searchParams,
        method: request.method,
        headers: request.headers,
        body,
      });
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ error: { message: "not found" } }, { status: 404 });
      }
      if (url.pathname.includes("/flaky/")) {
        const attempts = calls.filter((call) => call.pathname === url.pathname).length;
        if (attempts === 1) {
          return Response.json({ error: "rate" }, { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true });
      }
      return Response.json({ kind: "sql#response", path: url.pathname, method: request.method });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

let server: MockServer;

beforeAll(async () => {
  server = await startMock();
});

afterAll(() => {
  server.stop();
});

function clientFor(options: { accessToken?: string; maxRetries?: number } = {}): SqlAdminClient {
  return new SqlAdminClient({ baseUrl: server.baseUrl, baseDelayMs: 1, ...options });
}

describe("endpoint manifest", () => {
  test("covers every operation with method and path", () => {
    expect(SDK_ENDPOINTS.length).toBe(58);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("sql.instances.get")).toEqual({
      method: "GET",
      path: "/sql/v1beta4/projects/{project}/instances/{instance}",
      operationId: "sql.instances.get",
    });
    expect(byId.get("sql.users.update")?.method).toBe("PUT");
    expect(byId.get("sql.connect.generateEphemeral")?.path).toBe(
      "/sql/v1beta4/projects/{project}/instances/{instance}:generateEphemeralCert"
    );
    expect(byId.get("sql.operations.cancel")?.method).toBe("POST");
  });
});

describe("SqlAdminClient", () => {
  test("call() hits the real endpoint on a live mock server", async () => {
    const client = createClient({ baseUrl: server.baseUrl });
    const result = await client.call("sql.instances.get", { path: { project: "demo", instance: "main" } });
    expect(result).toEqual({ kind: "sql#response", path: INSTANCE_PATH, method: "GET" });
    const last = server.calls[server.calls.length - 1];
    expect(last?.pathname).toBe(INSTANCE_PATH);
    expect(last?.method).toBe("GET");
    expect(last?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards query parameters and JSON bodies", async () => {
    const client = clientFor({ accessToken: "test-token" });
    await client.call("sql.users.insert", {
      path: { project: "demo", instance: "main" },
      query: { host: "%", skip: undefined },
      body: { name: "app", host: "%" },
    });
    const last = server.calls[server.calls.length - 1];
    expect(last?.pathname).toBe(`${INSTANCE_PATH}/users`);
    expect(last?.method).toBe("POST");
    expect(last?.search.get("host")).toBe("%");
    expect(last?.search.has("skip")).toBe(false);
    expect(last?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(last?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ name: "app", host: "%" });
  });

  test("rejects unsafe path parameters, unknown operations and bad protocols", async () => {
    const client = clientFor();
    await expect(
      client.call("sql.instances.get", { path: { project: "../secret", instance: "main" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.call("sql.instances.get", { path: { instance: "main" } })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(() => client.endpoint("sql.nope.nope")).toThrow("Unknown operation");
    expect(() => new SqlAdminClient({ baseUrl: "ftp://example.test" }).buildUrl("/sql")).toThrow(
      "Unsupported protocol"
    );
    const injected = new SqlAdminClient({ baseUrl: server.baseUrl, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(injected.call("sql.flags.list")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("surfaces ApiError for 4xx without retrying", async () => {
    const client = clientFor({ maxRetries: 3 });
    const error = await client
      .call("sql.operations.get", { path: { project: "demo", operation: "missing" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(server.calls.filter((call) => call.pathname.endsWith("/missing")).length).toBe(1);
  });

  test("retries 429 responses and then succeeds", async () => {
    const client = clientFor({ maxRetries: 2 });
    const result = await client.call("sql.instances.list", { path: { project: "flaky" } });
    expect(result).toEqual({ ok: true });
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict path schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "sql.instances.get");
    expect(getTool?.inputSchema.safeParse({ path: { project: "demo", instance: "main" } }).success).toBe(true);
    expect(getTool?.inputSchema.safeParse({ path: { project: "demo" } }).success).toBe(false);
    expect(toolNameFor("sql.projects.instances.getDiskShrinkConfig")).toBe(
      "projects_instances_get_disk_shrink_config"
    );
  });

  test("handler executes the SDK call against the mock server", async () => {
    const tools = createMcpTools(clientFor());
    const tool = tools.find((entry) => entry.operationId === "sql.flags.list");
    if (!tool) {
      throw new Error("flags list tool missing");
    }
    const result = await tool.handler({ query: { databaseVersion: "MYSQL_8_0" } });
    expect(result.isError).toBeUndefined();
    const last = server.calls[server.calls.length - 1];
    expect(last?.pathname).toBe("/sql/v1beta4/flags");
    expect(last?.search.get("databaseVersion")).toBe("MYSQL_8_0");
    expect(result.content[0]?.type).toBe("text");
  });

  test("validates input and reports failures as tool errors", async () => {
    const mcp = createMcpServer(clientFor({ maxRetries: 0 }));
    const name = toolNameFor("sql.instances.get");
    const invalid = await mcp.callTool(name, { path: { project: "../secret", instance: "main" } });
    expect(invalid.isError).toBe(true);
    const missing = await mcp.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await mcp.callTool(name, { path: { project: "demo", instance: "missing" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("fetch injection", () => {
  test("accepts a custom FetchLike implementation", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      seen.push(String(input));
      return Response.json({ kind: "sql#empty" });
    };
    const client = new SqlAdminClient({ fetch: fetchImpl });
    const result = await client.call("sql.operations.cancel", {
      path: { project: "demo", operation: "op-1" },
    });
    expect(result).toEqual({ kind: "sql#empty" });
    expect(seen[0]).toBe(
      "https://sqladmin.googleapis.com/sql/v1beta4/projects/demo/operations/op-1/cancel"
    );
  });
});
