import { describe, expect, test } from "bun:test";
import { DatabricksClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET" });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const WORKSPACE = {
  location: "East US 2",
  name: "myWorkspace",
  properties: {
    managedResourceGroupId: "/subscriptions/subid/resourceGroups/myManagedRG",
    provisioningState: "Created",
  },
  type: "Microsoft.Databricks/workspaces",
};

describe("MCP tool catalogue", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort());
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(
      SDK_ENDPOINTS.map((e) => e.operationId).sort()
    );
  });

  test("workspace path schemas enforce OpenAPI parameter constraints", () => {
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "Workspaces_Get");
    if (!getTool) {
      throw new Error("Workspaces_Get tool missing");
    }
    const base = { subscriptionId: "subid", resourceGroupName: "rg", workspaceName: "myWorkspace" };
    expect(getTool.inputSchema.safeParse(base).success).toBe(true);
    expect(getTool.inputSchema.safeParse({ ...base, workspaceName: "ab" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ ...base, workspaceName: "w".repeat(65) }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ ...base, resourceGroupName: "" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ ...base, subscriptionId: "" }).success).toBe(false);
  });
});

describe("MCP tool handlers", () => {
  test("workspaces_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WORKSPACE));
    const tools = createMcpTools(new DatabricksClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_get");
    if (!tool) {
      throw new Error("workspaces_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      workspaceName: "myWorkspace",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("myWorkspace");
  });

  test("workspaces_create_or_update handler sends the workspace body", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE, 201));
    const server = createMcpServer(new DatabricksClient({ fetch }));
    const result = await server.callTool("workspaces_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      workspaceName: "myWorkspace",
      workspace: { location: "East US 2", properties: { managedResourceGroupId: "/managed" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("workspaces_delete handler performs the DELETE and returns an empty payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new DatabricksClient({ fetch }));
    const result = await server.callTool("workspaces_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      workspaceName: "myWorkspace",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: "AuthorizationFailed", message: "nope" } }, 401)
    );
    const server = createMcpServer(new DatabricksClient({ fetch }));
    const invalid = await server.callTool("workspaces_list_by_subscription", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workspaces_list_by_subscription", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new DatabricksClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("the default server instance is wired to the full catalogue", () => {
    expect(MCP_SERVER.tools).toHaveLength(7);
    expect(MCP_SERVER.name).toBe("apisguru-apis-azure.com-databricks-2018-04-01-swagger");
    expect(MCP_SERVER.listTools().map((tool) => tool.name).sort()).toEqual(
      MCP_TOOLS.map((tool) => tool.name).sort()
    );
  });
});
