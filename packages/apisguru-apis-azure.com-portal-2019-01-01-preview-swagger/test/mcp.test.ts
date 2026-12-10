import { describe, expect, test } from "bun:test";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";
import { PortalClient, type FetchLike } from "../src/client";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testRG";
const DASHBOARD_NAME = "testDashboard";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("MCP tool contract", () => {
  test("every tool declares a unique name, a description and its OpenAPI operationId", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(tool.method);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    expect(MCP_SERVER.name).toBe("apisguru-apis-azure.com-portal-2019-01-01-preview-swagger");
    expect(MCP_SERVER.version).toBe("0.0.1");
    expect(MCP_SERVER.tools).toHaveLength(MCP_TOOLS.length);
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ extraneous: 1 }).success).toBe(false);
      if (tool.name !== "operations_list") {
        expect(tool.inputSchema.safeParse({}).success).toBe(false);
      }
    }
    const operations = MCP_TOOLS.find((tool) => tool.name === "operations_list");
    expect(operations?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("dashboards_list_by_resource_group calls the SDK with both scope parameters", async () => {
    const seen: string[] = [];
    const fetchFn: FetchLike = async (input) => {
      seen.push(String(input));
      return jsonResponse({ value: [] });
    };
    const server = createMcpServer(new PortalClient({ fetch: fetchFn }));
    const result = await server.callTool("dashboards_list_by_resource_group", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
    const url = new URL(seen[0] ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Portal/dashboards`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
  });

  test("dashboards_update sends a PATCH with the patch body", async () => {
    const methods: string[] = [];
    const bodies: string[] = [];
    const fetchFn: FetchLike = async (_input, init) => {
      methods.push(init?.method ?? "GET");
      bodies.push(typeof init?.body === "string" ? init.body : "");
      return jsonResponse({ location: "eastus", tags: { aKey: "bValue" } });
    };
    const server = createMcpServer(new PortalClient({ fetch: fetchFn }));
    const result = await server.callTool("dashboards_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      dashboardName: DASHBOARD_NAME,
      body: { tags: { aKey: "bValue" } },
    });
    expect(result.isError).toBeUndefined();
    expect(methods).toEqual(["PATCH"]);
    expect(JSON.parse(bodies[0] ?? "{}")).toEqual({ tags: { aKey: "bValue" } });
  });
});
