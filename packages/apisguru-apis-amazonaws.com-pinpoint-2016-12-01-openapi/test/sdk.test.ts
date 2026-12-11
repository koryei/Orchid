import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, schemaFor, toolName } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        body: await request.text(),
      });
      if (url.pathname === "/v1/apps/boom") {
        return new Response(JSON.stringify({ message: "boom" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/v1/apps/retry") {
        const hits = recorded.filter((entry) => entry.pathname === "/v1/apps/retry").length;
        if (hits < 2) {
          return new Response("{}", { status: 503, headers: { "Retry-After": "0" } });
        }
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

function client(options: { maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: options.maxRetries ?? 0, baseDelayMs: 0 });
}

describe("SDK", () => {
  test("manifest covers every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /v1/apps")).toBe(true);
    expect(keys.has("GET /v1/apps/{application-id}/campaigns")).toBe(true);
    expect(keys.has("DELETE /v1/tags/{resource-arn}#tagKeys")).toBe(true);
  });

  test("GET request fills path parameters and query string", async () => {
    recorded.length = 0;
    const result = await client().call<{ ok: boolean; path: string }>("GetCampaigns", {
      path: { "application-id": "app 1" },
      query: { "page-size": "5", token: "abc", ignored: "" },
    });
    expect(result.ok).toBe(true);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.pathname).toBe("/v1/apps/app%201/campaigns");
    expect(recorded[0]?.search).toBe("?page-size=5&token=abc");
  });

  test("POST request serializes the JSON body and content type", async () => {
    recorded.length = 0;
    await client().call("CreateApp", { body: { CreateApplicationRequest: { Name: "demo" } } });
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.pathname).toBe("/v1/apps");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ CreateApplicationRequest: { Name: "demo" } });
  });

  test("missing path parameter is rejected before any request", async () => {
    recorded.length = 0;
    await expect(client().call("GetApp", {})).rejects.toThrow("Missing path parameter");
    expect(recorded.length).toBe(0);
  });

  test("non-2xx response raises ApiError with the status", async () => {
    await expect(client().call("GetApp", { path: { "application-id": "boom" } })).rejects.toBeInstanceOf(ApiError);
  });

  test("retries retryable statuses and then succeeds", async () => {
    recorded.length = 0;
    const result = await client({ maxRetries: 2 }).call<{ ok: boolean }>("GetApp", {
      path: { "application-id": "retry" },
    });
    expect(result.ok).toBe(true);
    expect(recorded.filter((entry) => entry.pathname === "/v1/apps/retry").length).toBe(2);
  });
});

describe("MCP", () => {
  test("tool catalogue mirrors the SDK manifest with real schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("generated schema requires each path parameter", () => {
    const schema = schemaFor("/v1/apps/{application-id}/campaigns/{campaign-id}");
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ "application-id": "a", "campaign-id": "c" }).success).toBe(true);
  });

  test("tool handler performs the underlying request", async () => {
    recorded.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.operationId === "GetApp");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ "application-id": "abc" });
    expect(result?.isError).toBeUndefined();
    expect(recorded[0]?.pathname).toBe("/v1/apps/abc");
  });

  test("server dispatches by tool name and reports unknown tools", async () => {
    const mcp = createMcpServer(client());
    const ok = await mcp.callTool(toolName("GetApps"), {});
    expect(ok.isError).toBeUndefined();
    const missing = await mcp.callTool("nope", {});
    expect(missing.isError).toBe(true);
  });

  test("server surfaces handler errors as error results", async () => {
    const mcp = createMcpServer(client());
    const failed = await mcp.callTool(toolName("GetApp"), { "application-id": "boom" });
    expect(failed.isError).toBe(true);
  });
});
