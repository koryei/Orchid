import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementWorkspaceLinksClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly authorization: string | null;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let listCalls = 0;

const WORKSPACE = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/workspaceLinks/ws-1",
  name: "ws-1",
  type: "Microsoft.ApiManagement/service/workspaceLinks",
  properties: { workspaceId: "ws-1", tenantId: "tenant-1", gatewayId: "gw-1" },
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
      });
      const prefix = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/workspaceLinks";
      if (url.pathname === prefix) {
        listCalls += 1;
        if (listCalls === 1) {
          return new Response(JSON.stringify({ error: { code: "TooManyRequests", message: "slow down" } }), {
            status: 429,
            headers: { "content-type": "application/json", "retry-after": "0" },
          });
        }
        return new Response(JSON.stringify({ value: [WORKSPACE], nextLink: "https://next" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === `${prefix}/ws-1`) {
        return new Response(JSON.stringify(WORKSPACE), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === `${prefix}/missing`) {
        return new Response(JSON.stringify({ error: { code: "NotFound", message: "gone" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("", { status: 500 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): ApiManagementWorkspaceLinksClient {
  return new ApiManagementWorkspaceLinksClient({
    baseUrl,
    subscriptionId: "sub-1",
    token: "test-token",
    maxRetries: 2,
    baseDelayMs: 1,
  });
}

describe("SDK", () => {
  test("declares every OpenAPI endpoint exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaceLinks"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaceLinks/{workspaceId}"
    );
  });

  test("listByService retries a 429 response and returns the list result", async () => {
    const client = makeClient();
    const result = await client.listByService({ resourceGroupName: "rg-1", serviceName: "svc-1" });
    expect(result.value?.[0]?.name).toBe("ws-1");
    expect(result.nextLink).toBe("https://next");
    const listRequests = recorded.filter((entry) => entry.pathname.endsWith("/workspaceLinks"));
    expect(listRequests.length).toBeGreaterThanOrEqual(2);
    expect(listRequests[0]?.search).toContain("api-version=2023-09-01-preview");
    expect(listRequests[0]?.authorization).toBe("Bearer test-token");
  });

  test("get returns a workspace link resource by id", async () => {
    const client = makeClient();
    const resource = await client.get({ resourceGroupName: "rg-1", serviceName: "svc-1", workspaceId: "ws-1" });
    expect(resource.id).toContain("/workspaceLinks/ws-1");
    expect(resource.properties?.tenantId).toBe("tenant-1");
  });

  test("get surfaces a non-retryable error as ApiError", async () => {
    const client = makeClient();
    let caught: unknown;
    try {
      await client.get({ resourceGroupName: "rg-1", serviceName: "svc-1", workspaceId: "missing" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
  });

  test("buildUrl rejects path traversal and unsupported protocols", () => {
    expect(() => buildUrl(baseUrl, "/x/{id}", { id: "../etc" })).toThrow();
    expect(() => buildUrl("ftp://example.com", "/x", {})).toThrow();
    const url = buildUrl(baseUrl, "/x/{id}", { id: "a b" }, { "api-version": "1" });
    expect(url.pathname).toBe("/x/a%20b");
    expect(url.searchParams.get("api-version")).toBe("1");
  });

  test("requires a subscription id when none is configured", async () => {
    const client = new ApiManagementWorkspaceLinksClient({ baseUrl });
    let caught: unknown;
    try {
      await client.listByService({ resourceGroupName: "rg-1", serviceName: "svc-1" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(String(caught)).toContain("subscriptionId");
  });
});

describe("MCP", () => {
  test("exposes one tool per OpenAPI endpoint with a strict schema", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(2);
    const minimalInputs: Array<Record<string, unknown>> = [
      { serviceName: "svc-1" },
      { serviceName: "svc-1", workspaceId: "ws-1" },
    ];
    for (const [index, tool] of MCP_TOOLS.entries()) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const minimal = minimalInputs[index] ?? {};
      expect(tool.inputSchema.safeParse(minimal).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...minimal, extra: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
    expect(listTools()).toHaveLength(2);
  });

  test("callTool executes the list handler through the SDK client", async () => {
    const context = createToolContext({ baseUrl, subscriptionId: "sub-1" });
    const result = (await callTool(
      "apimanagement_workspaceLinks_listByService",
      { resourceGroupName: "rg-1", serviceName: "svc-1" },
      context
    )) as { value?: Array<{ name?: string }> };
    expect(result.value?.[0]?.name).toBe("ws-1");
  });

  test("callTool executes the get handler and rejects malformed input", async () => {
    const context = createToolContext({ baseUrl, subscriptionId: "sub-1" });
    const resource = (await callTool(
      "apimanagement_workspaceLink_get",
      { resourceGroupName: "rg-1", serviceName: "svc-1", workspaceId: "ws-1" },
      context
    )) as { name?: string };
    expect(resource.name).toBe("ws-1");
    let caught: unknown;
    try {
      await callTool("apimanagement_workspaceLink_get", { serviceName: "svc-1" }, context);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(() => callTool("unknown_tool", {}, context)).toThrow();
  });
});
