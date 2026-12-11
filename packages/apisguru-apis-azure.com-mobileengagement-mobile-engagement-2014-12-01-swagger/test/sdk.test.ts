import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  buildInputSchema,
  createMcpTools,
  expandPath,
  pathParamNames,
  toolName,
} from "../src/index";

interface Captured {
  method: string;
  pathname: string;
  search: string;
  body: string;
  contentType: string | null;
  authorization: string | null;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failuresLeft = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        body,
        contentType: request.headers.get("Content-Type"),
        authorization: request.headers.get("Authorization"),
      });
      if (url.pathname.endsWith("/retry-me") && failuresLeft > 0) {
        failuresLeft -= 1;
        return new Response(JSON.stringify({ error: { message: "throttled" } }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response(JSON.stringify({ error: { code: "BadRequest", message: "nope" } }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, query: url.search }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = server.url.href.replace(/\/$/, "");
});

afterAll(() => {
  server.stop(true);
});

function newClient(overrides: { accessToken?: string; maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    apiVersion: "2014-12-01",
    baseDelayMs: 1,
    timeoutMs: 5_000,
    ...overrides,
  });
}

describe("sdk", () => {
  test("SDK_ENDPOINTS covers every operation with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(37);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.MobileEngagement/appCollections")
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}"
      )
    ).toBe(true);
  });

  test("GET request expands path parameters and adds api-version", async () => {
    captured.length = 0;
    const client = newClient();
    const result = await client.callOperation<{ ok: boolean; path: string }>("Apps_List", {
      pathParams: { subscriptionId: "sub 1", resourceGroupName: "rg", appCollection: "ac" },
    });
    expect(result.ok).toBe(true);
    const request = captured[0];
    expect(request?.method).toBe("GET");
    expect(request?.pathname).toContain("/subscriptions/sub%201/resourceGroups/rg/providers/");
    expect(request?.pathname.endsWith("/appcollections/ac/apps")).toBe(true);
    expect(request?.search).toContain("api-version=2014-12-01");
  });

  test("POST request serializes the JSON body and forwards the bearer token", async () => {
    captured.length = 0;
    const client = newClient({ accessToken: "token-123" });
    await client.callOperation("Campaigns_Create", {
      pathParams: {
        subscriptionId: "s",
        resourceGroupName: "rg",
        appCollection: "ac",
        appName: "app",
        kind: "announcements",
      },
      query: { $top: 5 },
      body: { name: "campaign", pushMode: "manual" },
    });
    const request = captured[0];
    expect(request?.method).toBe("POST");
    expect(request?.contentType).toContain("application/json");
    expect(request?.authorization).toBe("Bearer token-123");
    expect(request?.search).toContain("%24top=5");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ name: "campaign", pushMode: "manual" });
  });

  test("retries a 429 response and then succeeds", async () => {
    captured.length = 0;
    failuresLeft = 1;
    const client = newClient({ maxRetries: 2 });
    const result = await client.request<{ ok: boolean }>("GET", "/retry-me");
    expect(result.ok).toBe(true);
    expect(captured.length).toBe(2);
  });

  test("throws ApiError with status and body for a non-retryable failure", async () => {
    const client = newClient({ maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.request("GET", "/broken");
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(400);
    expect(JSON.stringify(apiError.body)).toContain("BadRequest");
  });

  test("rejects path traversal values and missing path parameters", () => {
    expect(() => expandPath("/apps/{appName}", { appName: "../admin" })).toThrow();
    expect(() => expandPath("/apps/{appName}", {})).toThrow();
    expect(expandPath("/apps/{appName}", { appName: "my app" })).toBe("/apps/my%20app");
  });
});

describe("mcp", () => {
  test("MCP_TOOLS matches SDK_ENDPOINTS one to one with schemas and handlers", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(toolKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(pathParamNames(tool.path).length === 0);
    }
  });

  test("tool handler executes the underlying SDK request", async () => {
    captured.length = 0;
    const tools = createMcpTools(newClient());
    const tool = tools.find((entry) => entry.operationId === "ExportTasks_Get");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      appCollection: "ac",
      appName: "app",
      id: "task-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(captured[0]?.pathname.endsWith("/devices/exportTasks/task-1")).toBe(true);
  });

  test("tool handler reports invalid input without calling the API", async () => {
    captured.length = 0;
    const tools = createMcpTools(newClient());
    const tool = tools.find((entry) => entry.operationId === "Devices_GetByDeviceId");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({ subscriptionId: "s" });
    expect(result.isError).toBe(true);
    expect(captured.length).toBe(0);
  });

  test("schema generation derives required path parameters from the template", () => {
    const schema = buildInputSchema("GET", "/apps/{appName}/devices/{deviceId}");
    expect(schema.safeParse({ appName: "a", deviceId: "d" }).success).toBe(true);
    expect(schema.safeParse({ appName: "a" }).success).toBe(false);
    expect(pathParamNames("/apps/{appName}/devices/{deviceId}")).toEqual(["appName", "deviceId"]);
    expect(toolName("Campaigns_GetByName")).toBe("campaigns_get_by_name");
  });
});
