import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DatabricksClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /providers/Microsoft.Databricks/operations",
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Databricks/workspaces",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces",
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
      ].sort()
    );
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("DatabricksClient read operations", () => {
  test("listOperations hits the provider operations path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "Microsoft.Databricks/workspaces/read" }] })
    );
    const client = new DatabricksClient({ fetch });
    const result = await client.listOperations();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Databricks/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listWorkspacesBySubscription encodes the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [WORKSPACE] }));
    const client = createClient({ fetch });
    const result = await client.listWorkspacesBySubscription({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("myWorkspace");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Databricks/workspaces"
    );
  });

  test("listWorkspacesByResourceGroup escapes path segments and honours apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new DatabricksClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.listWorkspacesByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg",
      apiVersion: "2019-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/arm/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.Databricks/workspaces"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("getWorkspace returns a single workspace", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE));
    const client = new DatabricksClient({ fetch });
    const workspace = await client.getWorkspace({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      workspaceName: "myWorkspace",
    });
    expect(workspace.properties.managedResourceGroupId).toBe(
      "/subscriptions/subid/resourceGroups/myManagedRG"
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Databricks/workspaces/myWorkspace"
    );
  });
});
