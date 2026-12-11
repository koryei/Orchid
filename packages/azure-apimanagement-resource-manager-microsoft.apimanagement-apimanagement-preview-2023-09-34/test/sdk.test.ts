import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiManagementClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  headers: Record<string, string>;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const LOGGER = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/workspaces/ws/loggers/log1",
  name: "log1",
  properties: { loggerType: "azureEventHub", description: "primary" }
};

function jsonResponse(data: unknown, status = 200, etag = "W/\"etag-1\""): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ETag: etag }
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key] = value;
      });
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        headers,
        body
      });
      const isCollection = url.pathname.endsWith("/loggers");
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "W/\"etag-1\"" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (request.method === "GET" && isCollection) {
        return jsonResponse({ value: [LOGGER], count: 1 });
      }
      if (request.method === "GET") {
        return jsonResponse(LOGGER);
      }
      if (request.method === "PUT" || request.method === "PATCH") {
        return jsonResponse(LOGGER);
      }
      return jsonResponse({ code: "NotFound", message: "missing" }, 404);
    }
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const scope = {
  resourceGroupName: "rg",
  serviceName: "svc",
  workspaceId: "ws",
  loggerId: "log1"
};

describe("SDK client", () => {
  test("exports endpoint manifest covering every operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers`);
    expect(keys).toContain(`HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}`);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}`);
    expect(keys).toContain(`PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}`);
    expect(keys).toContain(`PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}`);
    expect(keys).toContain(`DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers/{loggerId}`);
    expect(SDK_ENDPOINTS).toHaveLength(6);
  });

  test("listByWorkspace sends filter/top/skip and api-version", async () => {
    const client = new ApiManagementClient({ baseUrl, subscriptionId: "sub", token: "tok" });
    const res = await client.listByWorkspace(scope, { filter: "name eq 'log1'", top: 5, skip: 2 });
    expect(res.status).toBe(200);
    expect(res.data?.value?.[0]?.name).toBe("log1");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/workspaces/ws/loggers");
    expect(last?.query).toContain("api-version=2023-09-01-preview");
    expect(last?.query).toContain("%24top=5");
    expect(last?.query).toContain("%24skip=2");
    expect(last?.headers["authorization"]).toBe("Bearer tok");
  });

  test("get returns entity with etag and getEntityTag returns etag header", async () => {
    const client = new ApiManagementClient({ baseUrl, subscriptionId: "sub" });
    const got = await client.get(scope);
    expect(got.data?.name).toBe("log1");
    expect(got.etag).toBe("W/\"etag-1\"");
    const tag = await client.getEntityTag(scope);
    expect(tag.status).toBe(200);
    expect(tag.etag).toBe("W/\"etag-1\"");
    const paths = recorded.slice(-2).map((r) => `${r.method} ${r.path}`);
    expect(paths).toEqual([
      "GET /subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/workspaces/ws/loggers/log1",
      "HEAD /subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/workspaces/ws/loggers/log1"
    ]);
  });

  test("createOrUpdate sends JSON body with If-Match", async () => {
    const client = new ApiManagementClient({ baseUrl, subscriptionId: "sub" });
    const res = await client.createOrUpdate(scope, { properties: { loggerType: "azureEventHub" } }, "W/\"etag-1\"");
    expect(res.status).toBe(200);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.headers["if-match"]).toBe("W/\"etag-1\"");
    expect(last?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ properties: { loggerType: "azureEventHub" } });
  });

  test("update then delete hit PATCH and DELETE", async () => {
    const client = new ApiManagementClient({ baseUrl, subscriptionId: "sub" });
    const patched = await client.update(scope, { properties: { description: "updated" } }, "W/\"etag-1\"");
    expect(patched.data?.name).toBe("log1");
    const deleted = await client.delete(scope, "W/\"etag-1\"");
    expect(deleted.status).toBe(204);
    const methods = recorded.slice(-2).map((r) => r.method);
    expect(methods).toEqual(["PATCH", "DELETE"]);
  });

  test("propagates HTTP errors with status and body", async () => {
    const failing = Bun.serve({
      port: 0,
      fetch() {
        return new Response(JSON.stringify({ code: "BadRequest", message: "boom" }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }
    });
    try {
      const client = new ApiManagementClient({
        baseUrl: `http://127.0.0.1:${failing.port}`,
        subscriptionId: "sub"
      });
      let caught: unknown;
      try {
        await client.get(scope);
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(Error);
      expect((caught as { status: number }).status).toBe(400);
      expect((caught as Error).message).toBe("boom");
    } finally {
      failing.stop(true);
    }
  });
});

describe("MCP tools", () => {
  test("every tool has a Zod schema with safeParse and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("callTool validates input and executes the SDK handler", async () => {
    const result = await callTool("workspace_logger_get", {
      baseUrl,
      subscriptionId: "sub",
      ...scope
    });
    expect((result as { name?: string }).name).toBe("log1");
  });

  test("callTool rejects invalid input before hitting the network", async () => {
    const before = recorded.length;
    let caught: unknown;
    try {
      await callTool("workspace_logger_delete", { subscriptionId: "sub" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(recorded.length).toBe(before);
  });

  test("callTool create_or_update forwards the logger payload", async () => {
    const result = await callTool("workspace_logger_create_or_update", {
      baseUrl,
      subscriptionId: "sub",
      ...scope,
      logger: { properties: { loggerType: "azureEventHub" } }
    });
    expect((result as { name?: string }).name).toBe("log1");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
  });
});
