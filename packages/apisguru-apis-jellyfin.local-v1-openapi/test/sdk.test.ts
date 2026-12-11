import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Seen {
  method: string;
  path: string;
  query: URLSearchParams;
  authorization: string | null;
  body: string;
}

const seen: Seen[] = [];
let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      seen.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        authorization: request.headers.get("authorization"),
        body,
      });
      if (url.pathname === "/System/Info/Public") {
        return jsonResponse({ ServerName: "Jellyfin", Version: "10.7.0" });
      }
      if (url.pathname === "/Items/Counts") {
        return jsonResponse({ MovieCount: 42 });
      }
      if (url.pathname === "/flaky") {
        return jsonResponse({ message: "unavailable" }, 503);
      }
      if (url.pathname === "/limited") {
        return jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" });
      }
      if (url.pathname.startsWith("/Users/")) {
        return jsonResponse({ Id: decodeURIComponent(url.pathname.split("/")[2] ?? "") });
      }
      if (url.pathname === "/Items") {
        if (request.method === "DELETE") {
          return new Response(null, { status: 204 });
        }
        if (request.method === "POST") {
          return jsonResponse({ echoed: body });
        }
        return jsonResponse({ Items: [], TotalRecordCount: 0, ids: url.searchParams.get("ids") });
      }
      return jsonResponse({ message: "missing" }, 404);
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("describes every table row as a method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(408);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("keeps operation ids unique across the manifest", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("OrchidClient", () => {
  test("operation executes a GET against the live mock server", async () => {
    const client = new OrchidClient({ baseUrl });
    const info = await client.request<{ ServerName: string }>("GET", "/System/Info/Public");
    expect(info.ServerName).toBe("Jellyfin");
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/System/Info/Public");
  });

  test("sends the api key as query parameter and the token as auth header", async () => {
    const client = createClient({ baseUrl, apiKey: "key-123", token: "tok-456" });
    await client.request("GET", "/Items/Counts", { query: { isFavorite: true, limit: 10 } });
    const last = seen[seen.length - 1];
    expect(last?.query.get("api_key")).toBe("key-123");
    expect(last?.query.get("isFavorite")).toBe("true");
    expect(last?.query.get("limit")).toBe("10");
    expect(last?.authorization).toBe('MediaBrowser Token="tok-456"');
  });

  test("joins array query values with commas and skips undefined", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.request<{ ids: string }>("GET", "/Items", {
      query: { ids: ["a", "b"], searchTerm: undefined },
    });
    expect(result.ids).toBe("a,b");
    const last = seen[seen.length - 1];
    expect(last?.query.get("ids")).toBe("a,b");
    expect(last?.query.has("searchTerm")).toBe(false);
  });

  test("fills and encodes path parameters", async () => {
    const templated = SDK_ENDPOINTS.find((endpoint) => endpoint.path.includes("{"));
    if (!templated) {
      throw new Error("expected at least one templated endpoint");
    }
    const pathParams: Record<string, string> = {};
    for (const name of templated.path.matchAll(/\{([^}]+)\}/g)) {
      if (name[1] !== undefined) {
        pathParams[name[1]] = "value with space";
      }
    }
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await client.request(templated.method, templated.path, { pathParams }).catch(() => undefined);
    const last = seen[seen.length - 1];
    expect(last?.path.includes("value%20with%20space")).toBe(true);
  });

  test("rejects a missing path parameter before sending", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const before = seen.length;
    await expect(client.request("GET", "/Items/{itemId}")).rejects.toThrow("Missing path parameter: itemId");
    expect(seen.length).toBe(before);
  });

  test("retries 503 responses and surfaces ApiError when exhausted", async () => {
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/flaky").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(seen.filter((entry) => entry.path === "/flaky")).toHaveLength(2);
  });

  test("retries 429 responses and exposes the parsed error body", async () => {
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/limited").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(seen.filter((entry) => entry.path === "/limited")).toHaveLength(2);
  });

  test("serialises JSON bodies and returns 204 as undefined", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const created = await client.request<{ echoed: string }>("POST", "/Items", { body: { Name: "Movie" } });
    expect(created.echoed).toContain("Movie");
    const last = seen[seen.length - 1];
    expect(last?.body).toBe('{"Name":"Movie"}');
    const deleted = await client.request("DELETE", "/Items", { query: { ids: ["a"] } });
    expect(deleted).toBeUndefined();
  });

  test("rejects unsupported protocols and traversal in path values", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Items/Counts")).toThrow("Unsupported protocol");
    const http = new OrchidClient({ baseUrl });
    expect(() => http.buildUrl("/Items/{itemId}", { pathParams: { itemId: "../../etc/passwd" } })).toThrow(
      "parent directory segment"
    );
  });

  test("rejects header injection", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.request("GET", "/Items/Counts", { headers: { "X-Test": "a\r\nb" } })).rejects.toThrow("CR or LF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per SDK endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
      expect(tool.method).toBe(tool.method.toUpperCase());
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });

  test("builds path parameter schemas from the path template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/Items/{itemId}");
    if (!tool) {
      throw new Error("expected a tool for /Items/{itemId}");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ itemId: "abc" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ itemId: 5 }).success).toBe(false);
  });

  test("tool handler performs the SDK request", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "GetPublicSystemInfo");
    if (!tool) {
      throw new Error("expected the GetPublicSystemInfo tool");
    }
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await mcp.callTool(tool.name, {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text.includes("Jellyfin")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("invalid input returns an error result without a request", async () => {
    const templated = MCP_TOOLS.find((entry) => entry.path.includes("{"));
    if (!templated) {
      throw new Error("expected a templated tool");
    }
    const before = seen.length;
    const invalid = await templated.handler({});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid arguments")).toBe(true);
    expect(seen.length).toBe(before);
  });
});
