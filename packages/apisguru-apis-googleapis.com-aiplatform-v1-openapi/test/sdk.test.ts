import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { AiplatformClient, ApiError, SDK_ENDPOINTS, fillPath, pathParams } from "../src/client";
import { MCP_TOOLS, MCP_SERVER, createMcpServer, schemaFor, toolNameFor } from "../src/mcp";

interface Seen {
  method: string;
  path: string;
  query: string;
  body: string;
}

const seen: Seen[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      seen.push({ method: request.method, path: url.pathname, query: url.search, body });
      if (url.pathname.includes("missing")) {
        return new Response(JSON.stringify({ error: { message: "not found" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, method: request.method }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("sdk", () => {
  test("exposes every endpoint row with method, path and operation id", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    for (const row of SDK_ENDPOINTS) {
      expect(row.method).toMatch(/^[A-Z]+$/);
      expect(row.path.startsWith("/v1/")).toBe(true);
      expect(row.operationId.startsWith("aiplatform.")).toBe(true);
    }
  });

  test("fills path placeholders and collects their names", () => {
    expect(pathParams("/v1/{parent}/models/{model}")).toEqual(["parent", "model"]);
    expect(fillPath("/v1/{parent}/models", { parent: "projects/p/locations/l" })).toBe(
      "/v1/projects/p/locations/l/models"
    );
    expect(fillPath("/v1/{name}", { name: "a b/c" })).toBe("/v1/a%20b/c");
  });

  test("GET request sends the query parameters", async () => {
    const client = new AiplatformClient({ baseUrl });
    const result = await client.request<{ ok: boolean }>("GET", "/v1/{parent}/models", {
      path: { parent: "projects/demo/locations/us-central1" },
      query: { pageSize: 5, pageToken: "next" },
    });
    expect(result.ok).toBe(true);
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.query).toContain("pageSize=5");
    expect(last?.query).toContain("pageToken=next");
  });

  test("POST request sends the JSON body and content type", async () => {
    const client = new AiplatformClient({ baseUrl });
    await client.request("POST", "/v1/{parent}/endpoints", {
      path: { parent: "projects/demo/locations/us-central1" },
      body: { displayName: "demo" },
    });
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("POST");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ displayName: "demo" });
  });

  test("call dispatches by operation id", async () => {
    const client = new AiplatformClient({ baseUrl });
    const result = await client.call<{ method: string }>(
      "aiplatform.projects.locations.endpoints.deployModel",
      { path: { endpoint: "projects/demo/locations/us-central1/endpoints/1" }, body: {} }
    );
    expect(result.method).toBe("POST");
    const last = seen[seen.length - 1];
    expect(last?.path).toBe("/v1/projects/demo/locations/us-central1/endpoints/1:deployModel");
  });

  test("non-2xx responses raise ApiError with the status", async () => {
    const client = new AiplatformClient({ baseUrl });
    let caught: unknown = null;
    try {
      await client.request("GET", "/v1/{name}/missing", { path: { name: "projects/demo" } });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(404);
  });

  test("authorization, api key and custom headers are applied", () => {
    const client = new AiplatformClient({
      baseUrl,
      accessToken: "token",
      apiKey: "key",
      headers: { "x-goog-user-project": "demo" },
    });
    const headers = client.buildHeaders({ headers: { "x-request-id": "abc" } });
    expect(headers.get("authorization")).toBe("Bearer token");
    expect(headers.get("x-goog-api-key")).toBe("key");
    expect(headers.get("x-goog-user-project")).toBe("demo");
    expect(headers.get("x-request-id")).toBe("abc");
    expect(headers.get("accept")).toBe("application/json");
  });
});

describe("mcp", () => {
  test("one tool per endpoint with a real Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schema requires every path placeholder of the operation", () => {
    const row = SDK_ENDPOINTS.find((r) => r.path === "/v1/{parent}/models" && r.method === "GET");
    expect(row).toBeDefined();
    const schema = schemaFor(row!);
    expect(schema.safeParse({ path: {} }).success).toBe(false);
    expect(schema.safeParse({ path: { parent: "projects/demo" } }).success).toBe(true);
    expect(schema.safeParse({ path: { parent: "../../etc/passwd" } }).success).toBe(false);
    expect(schema.safeParse({ path: { parent: "projects/demo" }, extra: 1 }).success).toBe(false);
  });

  test("tool names are unique and derived from operation ids", () => {
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    expect(toolNameFor("aiplatform.projects.locations.models.list")).toBe("projects_locations_models_list");
  });

  test("tool handler performs the HTTP request", async () => {
    const mcp = createMcpServer(new AiplatformClient({ baseUrl }));
    const tool = mcp.tools.find((t) => t.operationId === "aiplatform.projects.locations.models.list");
    expect(tool).toBeDefined();
    const result = await tool!.handler({ path: { parent: "projects/demo/locations/us-central1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"ok\":true");
    const listed = mcp.listTools();
    expect(listed.length).toBe(mcp.tools.length);
  });

  test("tool handler rejects invalid input and reports errors", async () => {
    const invalid = await MCP_SERVER.callTool("projects_locations_models_list", { path: {} });
    expect(invalid.isError).toBe(true);
    const unknown = await MCP_SERVER.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const mcp = createMcpServer(new AiplatformClient({ baseUrl }));
    const failingTool = mcp.tools.find(
      (t) => t.operationId === "aiplatform.projects.locations.models.list"
    );
    const failing = await failingTool!.handler({ path: { parent: "projects/demo/missing" } });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]?.text).toContain("404");
  });
});
