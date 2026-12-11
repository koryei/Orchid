import { describe, expect, test, afterAll } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, fillPath, findEndpoint, toolNameFor, ApiError } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames, schemaFor } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string;
  readonly authorization: string | null;
}

const recorded: Recorded[] = [];
let flakyAttempts = 0;

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const url = new URL(request.url);
    const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
    recorded.push({
      method: request.method,
      path: url.pathname,
      query: url.search,
      body,
      authorization: request.headers.get("Authorization"),
    });
    if (url.pathname === "/flaky") {
      flakyAttempts += 1;
      if (flakyAttempts === 1) {
        return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
      }
      return Response.json({ ok: true });
    }
    if (url.pathname === "/broken") {
      return new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.pathname === "/missing" || url.pathname.includes("missing")) {
      return Response.json({ detail: "Requested item not found." }, { status: 404 });
    }
    if (url.pathname === "/empty") {
      return new Response(null, { status: 204 });
    }
    return Response.json({ method: request.method, path: url.pathname });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

function makeClient(): OrchidClient {
  return new OrchidClient({ baseUrl, token: "test-token", maxRetries: 2, baseDelayMs: 1 });
}

afterAll(() => {
  server.stop(true);
});

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers the operation table and has no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("get", "/v1/me")?.operationId).toBe("me");
    expect(findEndpoint("POST", "/auth/register/")?.operationId).toBe("auth_register");
  });

  test("request performs a real GET against the mock server with auth header", async () => {
    const client = makeClient();
    const data = await client.request<{ method: string; path: string }>("GET", "/v1/me");
    expect(data.method).toBe("GET");
    expect(data.path).toBe("/v1/me");
    const last = recorded[recorded.length - 1];
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("call resolves an operationId and serializes the JSON body", async () => {
    const client = makeClient();
    await client.call("teams_create", { body: { name: "team" } });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/v1/teams/");
    expect(last?.body).toBe(JSON.stringify({ name: "team" }));
  });

  test("path parameters are substituted and encoded", async () => {
    const client = makeClient();
    await client.call("teams_read", { path: { team: "my team" } });
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe("/v1/teams/my%20team/");
    expect(fillPath("/v1/teams/{team}/", { team: "a/b" })).toBe("/v1/teams/a%2Fb/");
    expect(() => fillPath("/v1/teams/{team}/", {})).toThrow("Missing path parameter");
  });

  test("query parameters are appended to the URL", async () => {
    const client = makeClient();
    await client.call("teams_list", { query: { limit: "10", offset: 0, empty: "" } });
    const last = recorded[recorded.length - 1];
    expect(last?.query).toContain("limit=10");
    expect(last?.query).toContain("offset=0");
    expect(last?.query).not.toContain("empty");
  });

  test("retries a 429 response and then succeeds", async () => {
    flakyAttempts = 0;
    const client = makeClient();
    const data = await client.request<{ ok: boolean }>("GET", "/flaky");
    expect(data.ok).toBe(true);
    expect(flakyAttempts).toBe(2);
  });

  test("throws ApiError with status for a 404 and for malformed JSON", async () => {
    const client = makeClient();
    const notFound = client.request("GET", "/missing");
    await expect(notFound).rejects.toBeInstanceOf(ApiError);
    await expect(client.request("GET", "/missing")).rejects.toMatchObject({ status: 404 });
    await expect(client.request("GET", "/broken")).rejects.toBeInstanceOf(ApiError);
  });

  test("returns undefined for an empty 204 response and guards URL construction", async () => {
    const client = makeClient();
    expect(await client.request("DELETE", "/empty")).toBeUndefined();
    expect(client.buildUrl("/v1/me", { q: "1" }).toString()).toBe(`${baseUrl}/v1/me?q=1`);
    expect(client.buildUrl("/@evil.example.com/v1/me").origin).toBe(baseUrl);
    expect(() => new OrchidClient({ baseUrl: "file:///etc" }).buildUrl("/passwd")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new OrchidClient({ headers: { "X-Bad": "a\r\nb" } }).request("GET", "/v1/me")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS has one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe(tool.method.toUpperCase());
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
  });

  test("schemaFor declares every path parameter of a row", () => {
    const endpoint = findEndpoint("GET", "/v1/{namespace}/projects/{project}/servers/{server}/");
    expect(endpoint).toBeDefined();
    if (!endpoint) return;
    expect(pathParamNames(endpoint.path)).toEqual(["namespace", "project", "server"]);
    const schema = schemaFor(endpoint);
    expect(schema.safeParse({}).success).toBe(false);
    expect(
      schema.safeParse({ namespace: "john", project: "p", server: "s", query: { limit: "1" } }).success
    ).toBe(true);
    expect(schema.safeParse({ namespace: "john", project: "p", server: "s", extra: 1 }).success).toBe(false);
  });

  test("tool handler executes the SDK call against the mock server", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "teams_read");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({ team: "acme" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("/v1/teams/acme/");
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe("/v1/teams/acme/");
  });

  test("tool handler validates input and reports errors as MCP content", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "teams_read");
    if (!tool) throw new Error("teams_read tool missing");
    const invalid = await tool.handler({});
    expect(invalid.isError).toBe(true);
    const readTool = tools.find((entry) => entry.operationId === "notification_read");
    expect(readTool).toBeDefined();
    if (!readTool) return;
    const missing = await readTool.handler({ namespace: "john", notification_id: "missing" });
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text.startsWith("404")).toBe(true);
  });

  test("createMcpServer lists tools and dispatches callTool by name", async () => {
    const mcp = createMcpServer(makeClient());
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
    const toolName = toolNameFor("me");
    const result = await mcp.callTool(toolName, {});
    expect(result.isError).toBeUndefined();
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
