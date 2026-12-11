/** SDK and MCP server tests against a real local mock HTTP server. */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, Id4iClient, SDK_ENDPOINTS, findEndpoint } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface ReceivedRequest {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const received: ReceivedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      received.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/retry-me")) {
        const attempt = received.filter((r) => r.path.endsWith("/retry-me")).length;
        if (attempt === 1) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response("{not json", { status: 400, headers: { "Content-Type": "application/json" } });
      }
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ code: "ERR_ENTITY_NOT_FOUND", message: "GUID unknown" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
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

function makeClient(): Id4iClient {
  return new Id4iClient({ baseUrl, token: "test-token", backoffMs: 1 });
}

describe("endpoint table", () => {
  test("manifest is complete and unique", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("login")?.path).toBe("/login");
    expect(findEndpoint("login")?.method).toBe("POST");
  });

  test("every endpoint has an MCP tool with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const tool = findTool("get_guid");
    expect(tool?.path).toBe("/api/v1/guids/{id4n}");
    expect(tool?.inputSchema.safeParse({ pathParams: { id4n: "abc" } }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ pathParams: {} }).success).toBe(false);
  });
});

describe("sdk requests", () => {
  test("GET with path parameter and query string", async () => {
    const client = makeClient();
    const result = await client.invoke<{ ok: boolean; path: string }>("getGuid", {
      pathParams: { id4n: "3THvgrWxqgTFC4" },
      query: { organizationId: "de.acme", limit: 5 },
    });
    expect(result.ok).toBe(true);
    const last = received[received.length - 1]!;
    expect(last.method).toBe("GET");
    expect(last.path).toBe("/api/v1/guids/3THvgrWxqgTFC4");
    expect(last.query).toContain("organizationId=de.acme");
    expect(last.query).toContain("limit=5");
    expect(last.authorization).toBe("Bearer test-token");
  });

  test("POST sends a JSON body with content type", async () => {
    const client = makeClient();
    await client.invoke("createCollection", { body: { length: 8, organizationId: "de.acme", type: "LOGISTIC_COLLECTION" } });
    const last = received[received.length - 1]!;
    expect(last.method).toBe("POST");
    expect(last.path).toBe("/api/v1/collections");
    expect(last.contentType).toContain("application/json");
    expect(JSON.parse(last.body).organizationId).toBe("de.acme");
  });

  test("missing path parameter is rejected before any request", async () => {
    const client = makeClient();
    const before = received.length;
    await expect(client.invoke("getApiKey", {})).rejects.toThrow("Missing required path parameter: key");
    expect(received.length).toBe(before);
  });

  test("path traversal in a path parameter is rejected", async () => {
    const client = makeClient();
    await expect(client.invoke("getApiKey", { pathParams: { key: "../admin" } })).rejects.toThrow("Unsafe path parameter");
  });

  test("429 is retried and then succeeds", async () => {
    const client = makeClient();
    const endpoint = { method: "GET", path: "/retry-me", operationId: "retryMe", pathParams: [] as string[] };
    const result = await client.call<{ ok: boolean }>(endpoint);
    expect(result.ok).toBe(true);
    expect(received.filter((r) => r.path.endsWith("/retry-me")).length).toBe(2);
  });

  test("non-2xx raises ApiError with status and body", async () => {
    const client = makeClient();
    const error = await client
      .invoke("getGuid", { pathParams: { id4n: "missing" } })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { code: string }).code).toBe("ERR_ENTITY_NOT_FOUND");
  });

  test("malformed JSON error response raises ApiError", async () => {
    const client = makeClient();
    const endpoint = { method: "GET", path: "/broken", operationId: "broken", pathParams: [] as string[] };
    const error = await client.call(endpoint).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
  });
});

describe("mcp tools", () => {
  test("handler executes the operation through the client", async () => {
    const client = makeClient();
    const result = await callTool(client, "find_user_by_username", { pathParams: { username: "jane" } });
    expect(result).toEqual({ ok: true, path: "/api/v1/users/jane", method: "GET" });
  });

  test("handler validates arguments with the generated schema", async () => {
    const client = makeClient();
    await expect(callTool(client, "get_api_key", { pathParams: { key: 42 } })).resolves.toBeDefined();
    await expect(callTool(client, "get_api_key", { unknownField: true })).rejects.toThrow();
  });

  test("unknown tool name is rejected", async () => {
    const client = makeClient();
    await expect(callTool(client, "no_such_tool", {})).rejects.toThrow("Unknown MCP tool: no_such_tool");
  });
});
