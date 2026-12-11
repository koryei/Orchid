import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, ZoomClient, ZoomError, buildUrl, camel, createClient, pathParamNames } from "../src/client";
import { MCP_TOOLS, createMcpServer, listTools } from "../src/mcp";

interface Captured {
  method: string;
  path: string;
  search: string;
  auth: string | null;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        auth: request.headers.get("authorization"),
      });
      if (url.pathname.includes("/missing")) {
        return new Response(JSON.stringify({ code: 404, message: "not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, query: url.search }), {
        status: 200,
        headers: { "content-type": "application/json", "x-request-id": "req-1" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): ZoomClient {
  return new ZoomClient({ baseUrl, headers: { authorization: "Bearer test-token" } });
}

function firstMatching(predicate: (method: string, path: string) => boolean): {
  method: string;
  path: string;
  operationId: string;
} {
  const found = SDK_ENDPOINTS.find((endpoint) => predicate(endpoint.method, endpoint.path));
  if (!found) throw new Error("no matching endpoint in SDK_ENDPOINTS");
  return found;
}

describe("SDK_ENDPOINTS manifest", () => {
  test("is non-empty and every row has a method, path and operation id", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("extracts path parameter names from templates", () => {
    expect(pathParamNames("/users/{userId}/meetings/{meetingId}")).toEqual(["userId", "meetingId"]);
    expect(pathParamNames("/users")).toEqual([]);
    expect(camel("next_page_token")).toBe("nextPageToken");
  });

  test("buildUrl encodes path params and query values", () => {
    const endpoint = firstMatching((method) => method === "GET");
    const url = buildUrl("https://api.zoom.us/v2", endpoint, {
      pathParams: Object.fromEntries(pathParamNames(endpoint.path).map((name) => [name, "a b"])),
      query: { page_size: 30, next_page_token: undefined },
    });
    expect(url.origin).toBe("https://api.zoom.us");
    expect(url.search).toBe("?page_size=30");
    expect(url.pathname.startsWith("/v2/")).toBe(true);
  });
});

describe("ZoomClient against a local mock server", () => {
  test("GET request reaches the mock server with query parameters", async () => {
    captured.length = 0;
    const endpoint = firstMatching((method) => method === "GET");
    const result = await client().call(endpoint.operationId, { query: { page_size: 5 } });
    expect(result.status).toBe(200);
    expect(result.ok).toBe(true);
    expect(captured.length).toBe(1);
    expect(captured[0]?.method).toBe("GET");
    expect(captured[0]?.search).toBe("?page_size=5");
    expect(captured[0]?.auth).toBe("Bearer test-token");
    expect(result.headers["x-request-id"]).toBe("req-1");
  });

  test("path parameters are interpolated into the request path", async () => {
    captured.length = 0;
    const endpoint = firstMatching((method, path) => method === "GET" && pathParamNames(path).length > 0);
    const names = pathParamNames(endpoint.path);
    const pathParams: Record<string, string> = {};
    for (const name of names) pathParams[name] = `value-${name}`;
    await client().call(endpoint.operationId, { pathParams });
    expect(captured.length).toBe(1);
    for (const name of names) expect(captured[0]?.path).toContain(`value-${name}`);
    expect(captured[0]?.path).not.toContain("{");
  });

  test("POST request forwards the method to the mock server", async () => {
    captured.length = 0;
    const endpoint = firstMatching((method) => method === "POST");
    await client().call(endpoint.operationId, {
      pathParams: Object.fromEntries(pathParamNames(endpoint.path).map((name) => [name, "x"])),
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ topic: "demo" }),
    });
    expect(captured[0]?.method).toBe("POST");
  });

  test("callOrThrow raises ZoomError on a 4xx response", async () => {
    const endpoint = firstMatching((method) => method === "GET");
    const failing = new ZoomClient({ baseUrl: `${baseUrl}/missing` });
    const outcome = await failing.callOrThrow(endpoint.operationId).catch((error: unknown) => error);
    expect(outcome).toBeInstanceOf(ZoomError);
    if (outcome instanceof ZoomError) {
      expect(outcome.status).toBe(404);
      expect(outcome.operationId).toBe(endpoint.operationId);
    }
  });

  test("createClient defaults to the Zoom base URL", () => {
    const defaultClient = createClient();
    expect(defaultClient.baseUrl).toBe("https://api.zoom.us/v2");
  });

  test("an aborted signal cancels the request", async () => {
    const controller = new AbortController();
    controller.abort();
    const endpoint = firstMatching((method) => method === "GET");
    const outcome = await client()
      .call(endpoint.operationId, { signal: controller.signal })
      .then(() => "resolved")
      .catch(() => "aborted");
    expect(outcome).toBe("aborted");
  });
});

describe("MCP tool surface", () => {
  test("exposes one Zod tool per endpoint with an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("schema requires every path parameter", () => {
    const endpoint = firstMatching((method, path) => method === "GET" && pathParamNames(path).length > 0);
    const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
    if (!tool) throw new Error("tool missing for endpoint");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    const input: Record<string, string> = {};
    for (const name of pathParamNames(endpoint.path)) input[camel(name)] = "v";
    expect(tool.inputSchema.safeParse(input).success).toBe(true);
  });

  test("handler performs a real request through the mock server", async () => {
    captured.length = 0;
    const mcp = createMcpServer({ client: client() });
    const endpoint = firstMatching((method) => method === "GET");
    const tool = mcp.tools.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
    if (!tool) throw new Error("tool missing for endpoint");
    const result = await tool.handler({
      query: { page_size: 2 },
      ...Object.fromEntries(pathParamNames(endpoint.path).map((name) => [camel(name), "p"])),
    });
    expect(result.status).toBe(200);
    expect(captured.length).toBe(1);
    expect(captured[0]?.search).toBe("?page_size=2");
  });

  test("unknown tool names fail loudly", async () => {
    const mcp = createMcpServer({ client: client() });
    const outcome = await mcp.callTool("does-not-exist", {}).catch((error: unknown) => error);
    expect(outcome).toBeInstanceOf(Error);
    expect(String(outcome)).toContain("Unknown MCP tool");
  });
});
