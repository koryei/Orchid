import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, schemaFor } from "../src/mcp";
import { ENDPOINTS } from "../src/endpoints/index";
import { pathParams, toolName } from "../src/endpoints/row";

interface Received {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const received: Received[] = [];
let failNext = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      received.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        body: await request.text(),
      });
      if (failNext > 0) {
        failNext -= 1;
        return new Response(JSON.stringify({ message: "rate limited" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (url.pathname.startsWith("/projects/") && request.method === "GET") {
        return new Response(JSON.stringify({ id: url.pathname.split("/")[2], name: "demo" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ ok: true, method: request.method, path: url.pathname }), {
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(ENDPOINTS.length);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /projects/{id}");
    expect(keys).toContain("POST /invitations/accept/{token}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("tool names are unique across the MCP catalogue", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names).toHaveLength(ENDPOINTS.length);
    expect(new Set(names).size).toBe(names.length);
    expect(toolName(["GET", "/projects/{id}", "getProjectItem"])).toBe("get_get_project_item");
  });
});

describe("OrchidClient against a local mock server", () => {
  test("GET /projects sends the Authorization header", async () => {
    received.length = 0;
    const client = new OrchidClient({ baseUrl, apiKey: "token-1" });
    const result = await client.call<Record<string, unknown>>("GET", "/projects");
    expect(result).toEqual({ ok: true, method: "GET", path: "/projects" });
    expect(received).toHaveLength(1);
    expect(received[0]?.authorization).toBe("token-1");
    expect(received[0]?.method).toBe("GET");
  });

  test("path parameters are encoded and query parameters forwarded", async () => {
    received.length = 0;
    const client = createClient({ baseUrl });
    const result = await client.call<{ id: string }>("GET", "/projects/{id}", {
      pathParams: { id: "a b/c" },
      query: { page: 2, search: "x", skip: undefined },
    });
    expect(received[0]?.path).toBe("/projects/a%20b%2Fc");
    expect(received[0]?.query).toBe("?page=2&search=x");
    expect(result.id).toBe("a%20b%2Fc");
  });

  test("missing path parameters are rejected before any request", () => {
    const client = new OrchidClient({ baseUrl });
    expect(() => OrchidClient.resolvePath("/users/{id}", {})).toThrow("Missing path parameter: id");
    expect(client.buildUrl("/users/{id}").pathname).toBe("/users/%7Bid%7D");
  });

  test("POST bodies are JSON encoded with the right content type", async () => {
    received.length = 0;
    const client = new OrchidClient({ baseUrl });
    await client.call("POST", "/markers", { body: { type: "redirect", name: "m1" } });
    expect(received[0]?.method).toBe("POST");
    expect(received[0]?.body).toBe(JSON.stringify({ type: "redirect", name: "m1" }));
  });

  test("204 responses resolve to undefined", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.call("DELETE", "/markers/{id}", { pathParams: { id: "7" } });
    expect(result).toBeUndefined();
  });

  test("429 responses are retried honouring Retry-After", async () => {
    received.length = 0;
    failNext = 1;
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<Record<string, unknown>>("GET", "/logs");
    expect(result["ok"]).toBe(true);
    expect(received).toHaveLength(2);
  });

  test("ApiError carries the status of exhausted failures", async () => {
    failNext = 0;
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:1", maxRetries: 0, timeoutMs: 200 });
    const error = await client.call("GET", "/logs").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const bad = new ApiError("boom", 418, { detail: "teapot" });
    expect(bad.status).toBe(418);
    expect(bad.body).toEqual({ detail: "teapot" });
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/projects")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("every operation has a tool with a strict Zod schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("schemas are generated from path parameters", () => {
    const schema = schemaFor(["GET", "/users/{id}/edit-email/{token}", "edit_emailUserItem"]);
    expect(schema.safeParse({ id: "1", token: "t" }).success).toBe(true);
    expect(schema.safeParse({ id: "1" }).success).toBe(false);
    expect(pathParams("/users/{id}/confirm-new-email/{newEmailToken}")).toEqual(["id", "newEmailToken"]);
  });

  test("tool handlers execute the SDK call against the mock server", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.method === "GET" && entry.path === "/projects/{id}");
    if (!tool) {
      throw new Error("GET /projects/{id} tool missing");
    }
    const result = await tool.handler({ id: "42" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "42", name: "demo" }));
  });

  test("invalid input and unknown tools return error results", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const invalid = await server.callTool("get_get_project_item", {});
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(ENDPOINTS.length);
  });
});
