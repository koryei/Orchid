import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  token: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failOnce = 0;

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
        body,
        token: request.headers.get("Authorization"),
      });
      if (url.pathname === "/retry-once" && failOnce === 0) {
        failOnce += 1;
        return new Response(JSON.stringify({ message: "slow down" }), {
          status: 429,
          headers: { "Retry-After": "0", "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/broken-json") {
        return new Response("{not json", { status: 200 });
      }
      if (url.pathname === "/server-error") {
        return new Response("boom", { status: 500 });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, method: request.method }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function newClient(): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1, timeoutMs: 5_000 });
}

describe("OrchidClient", () => {
  test("exposes the full endpoint table with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(150);
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /api/2/issue/{issueIdOrKey}");
    expect(keys).toContain("POST /auth/1/session");
  });

  test("substitutes path parameters and sends query parameters", async () => {
    recorded.length = 0;
    const client = newClient();
    const result = await client.request<{ path: string }>(
      "GET",
      "/api/2/issue/{issueIdOrKey}/comment/{id}",
      { pathParams: { issueIdOrKey: "JRA-1", id: 42 }, query: { expand: "renderedBody", startAt: 0 } }
    );
    expect(result.path).toBe("/api/2/issue/JRA-1/comment/42");
    expect(recorded[0]?.query).toContain("expand=renderedBody");
    expect(recorded[0]?.query).toContain("startAt=0");
  });

  test("sends a JSON body for write operations", async () => {
    recorded.length = 0;
    const client = newClient();
    await client.request("POST", "/api/2/issue", { body: { fields: { summary: "hello" } } });
    expect(recorded[0]?.method).toBe("POST");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ fields: { summary: "hello" } });
  });

  test("retries a 429 response with Retry-After", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.request<{ ok: boolean }>("GET", "/retry-once");
    expect(result.ok).toBe(true);
  });

  test("throws ApiError on a server error", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.request("GET", "/server-error")).rejects.toThrow(/HTTP 500/);
  });

  test("rejects malformed JSON on success", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.request("GET", "/broken-json")).rejects.toThrow(/Malformed JSON/);
  });

  test("blocks non-http protocols and header injection, encodes query", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.com/root" });
    expect(() => ftpClient.buildUrl("/x")).toThrow(/Unsupported protocol/);
    const client = new OrchidClient({ baseUrl, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.request("GET", "/api/2/search")).rejects.toThrow(/CRLF/);
    const url = newClient().buildUrl("/api/2/search", { jql: "project = JRA" });
    expect(url.searchParams.get("jql")).toBe("project = JRA");
  });

  test("call() dispatches by operation id and rejects unknown ones", async () => {
    const client = newClient();
    const result = await client.call("getServerInfo");
    expect(result).toEqual({ ok: true, path: "/api/2/serverInfo", method: "GET" });
    await expect(client.call("doesNotExist")).rejects.toThrow(/Unknown operationId/);
  });
});

describe("MCP tools", () => {
  test("covers every SDK endpoint with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("path parameter schemas are required and validated", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/api/2/issue/{issueIdOrKey}" && entry.method === "GET");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({}).success).toBe(false);
    expect(schema?.safeParse({ issueIdOrKey: "JRA-1" }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const tools = createMcpTools(newClient());
    const tool = tools.find((entry) => entry.operationId === "getIssue");
    const result = await tool?.handler({ issueIdOrKey: "JRA-1", query: { fields: "summary" } });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.type).toBe("text");
    expect(JSON.parse(result?.content[0]?.text ?? "{}")).toEqual({
      ok: true,
      path: "/api/2/issue/JRA-1",
      method: "GET",
    });
  });

  test("server callTool routes by name and reports unknown tools", async () => {
    const serverApi = createMcpServer(newClient());
    expect(serverApi.listTools().length).toBe(SDK_ENDPOINTS.length);
    const createIssue = MCP_TOOLS.find((entry) => entry.operationId === "createIssue");
    expect(createIssue).toBeDefined();
    const name = createIssue?.name ?? "";
    const result = await serverApi.callTool(name, { body: { fields: { summary: "x" } } });
    expect(result.isError).toBeUndefined();
    const missing = await serverApi.callTool("nope", {});
    expect(missing.isError).toBe(true);
  });
});
