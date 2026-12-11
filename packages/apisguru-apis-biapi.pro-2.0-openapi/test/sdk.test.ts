import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, BiapiClient, SDK_ENDPOINTS, createClient, findEndpoint } from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("Authorization"),
        contentType: request.headers.get("Content-Type"),
        body,
      });
      if (url.pathname === "/2.0/rate") {
        return new Response(JSON.stringify({ message: "slow down" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (url.pathname === "/2.0/broken") {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname === "/2.0/users") {
        return new Response(JSON.stringify({ code: "authFailure", message: "Wrong password" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, method: request.method }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/2.0`;
});

afterAll(() => {
  server?.stop(true);
});

function reset(): void {
  recorded.length = 0;
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS covers the whole document with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(167);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("get", "/banks")?.operationId).toBe("get_banks");
    expect(findEndpoint("DELETE", "/webhooks/{id_webhook}/add_to_data/{key}")).toBeDefined();
  });
});

describe("BiapiClient against a local mock server", () => {
  test("GET sends the bearer token and query parameters", async () => {
    reset();
    const client = new BiapiClient({ baseUrl, token: "secret-token" });
    const result = await client.request<{ ok: boolean; path: string }>("GET", "/banks", {
      query: { expand: "fields", limit: 10, skip: undefined },
    });
    expect(result.ok).toBe(true);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe("/2.0/banks");
    expect(recorded[0]?.query).toBe("?expand=fields&limit=10");
    expect(recorded[0]?.authorization).toBe("Bearer secret-token");
  });

  test("path parameters are substituted and encoded", async () => {
    reset();
    const client = createClient({ baseUrl });
    await client.request("GET", "/users/{id_user}/connections/{id_connection}", {
      pathParams: { id_user: "me", id_connection: 7 },
    });
    expect(recorded[0]?.path).toBe("/2.0/users/me/connections/7");
    expect(() => BiapiClient.resolvePath("/users/{id_user}")).toThrow("Missing path parameter");
  });

  test("POST serializes the JSON body with the right content type", async () => {
    reset();
    const client = new BiapiClient({ baseUrl });
    await client.request("POST", "/auth/token", {
      body: { username: "demo", password: "hunter2", application: "orchid" },
    });
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.contentType).toBe("application/json");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      username: "demo",
      password: "hunter2",
      application: "orchid",
    });
  });

  test("retries 429 responses honouring Retry-After", async () => {
    reset();
    const client = new BiapiClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.request("GET", "/rate")).rejects.toThrow("HTTP 429");
    expect(recorded).toHaveLength(3);
  });

  test("surfaces ApiError for 4xx responses without retrying", async () => {
    reset();
    const client = new BiapiClient({ baseUrl, maxRetries: 3 });
    const error = await client.request("GET", "/users").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ code: "authFailure", message: "Wrong password" });
    }
    expect(recorded).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const client = new BiapiClient({ baseUrl, maxRetries: 0 });
    await expect(client.request("GET", "/broken")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http base URLs", () => {
    const client = new BiapiClient({ baseUrl: "ftp://example.test/2.0" });
    expect(() => client.buildUrl("/banks")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const schema = buildInputSchema("/users/{id_user}/connections/{id_connection}");
    expect(schema.safeParse({ id_user: "me", id_connection: 2 }).success).toBe(true);
    expect(schema.safeParse({ id_user: "me" }).success).toBe(false);
  });

  test("handlers execute the SDK call and validate their input", async () => {
    reset();
    const mcpServer = createMcpServer(new BiapiClient({ baseUrl, token: "mcp-token" }));
    const result = await mcpServer.callTool("get_banks", { query: { expand: "fields" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"ok\":true");
    expect(recorded[0]?.path).toBe("/2.0/banks");
    expect(recorded[0]?.authorization).toBe("Bearer mcp-token");

    const invalid = await mcpServer.callTool("get_banks", { query: { expand: { nested: true } } });
    expect(invalid.isError).toBe(true);

    const unknown = await mcpServer.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcpServer.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("handler errors are reported as HTTP status prefixed tool errors", async () => {
    const mcpServer = createMcpServer(new BiapiClient({ baseUrl, maxRetries: 0 }));
    const result = await mcpServer.callTool("get_users", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });
});
