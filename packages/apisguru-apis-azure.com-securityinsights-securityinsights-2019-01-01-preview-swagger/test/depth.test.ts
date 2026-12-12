import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type WorkspaceScope } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const scope: WorkspaceScope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "depthRg",
  operationalInsightsResourceProvider: "Microsoft.OperationalInsights",
  workspaceName: "depthWorkspace",
};

const WORKSPACE =
  `/subscriptions/${scope.subscriptionId}/resourceGroups/depthRg` +
  `/providers/Microsoft.OperationalInsights/workspaces/depthWorkspace/providers/Microsoft.SecurityInsights`;

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", body: String(init?.body ?? "") });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("Depth: query, path and version handling", () => {
  test("BookmarkRelations_List forwards the OData filter together with the bookmark id", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, scope });
    await client.call("BookmarkRelations_List", {
      params: { bookmarkId: "bk-1" },
      query: { filter: "kind eq 'Case'", top: 5 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${WORKSPACE}/bookmarks/bk-1/relations`);
    expect(url.searchParams.get("$filter")).toBe("kind eq 'Case'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBeNull();
  });

  test("unset OData options are never serialised", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, scope });
    await client.call("Cases_List", { query: { filter: undefined, top: 0 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBeNull();
    expect(url.searchParams.get("$top")).toBe("0");
    expect(url.searchParams.get("$skipToken")).toBeNull();
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
  });

  test("an explicit api-version overrides the default", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, apiVersion: "2030-01-01" });
    await client.call("Operations_List");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2030-01-01");
  });

  test("per-resource path parameters are expanded for entities, queries and consents", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, scope });
    await client.call("Entities_Get", { params: { entityId: "entity-9" } });
    await client.call("EntityQueries_Get", { params: { entityQueryId: "query-9" } });
    await client.call("OfficeConsents_Get", { params: { consentId: "consent-9" } });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `${WORKSPACE}/entities/entity-9`,
      `${WORKSPACE}/entityQueries/query-9`,
      `${WORKSPACE}/officeConsents/consent-9`,
    ]);
  });

  test("a call-scoped workspace overrides the client scope", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, scope });
    await client.call("Bookmarks_List", { scope: { ...scope, workspaceName: "otherWorkspace" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/workspaces/otherWorkspace/");
  });

  test("a missing path parameter is reported before any request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, scope });
    expect(() => client.call("Entities_Get", { params: {} })).toThrow("Missing required workspace scope");
    expect(calls).toHaveLength(0);
  });
});

describe("Depth: MCP schemas generated from the operation table", () => {
  test("Operations_List accepts only an empty object", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Operations_List");
    if (!tool) {
      throw new Error("Operations_List tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(true);
    expect(tool.inputSchema.safeParse({ subscriptionId: "x" }).success).toBe(false);
  });

  test("path parameters become required string fields of the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "EntityQueries_Get");
    if (!tool) {
      throw new Error("EntityQueries_Get tool missing");
    }
    expect(tool.inputSchema.safeParse({ ...scope, entityQueryId: "q1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...scope }).success).toBe(false);
  });

  test("DataConnectors_CreateOrUpdate rejects unknown connector kinds and accepts known ones", async () => {
    const { fetch } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch, scope }));
    const rejected = await server.callTool("data_connectors_create_or_update", {
      ...scope,
      dataConnectorId: "dc1",
      body: { kind: "NotAConnector" },
    });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("data_connectors_create_or_update", {
      ...scope,
      dataConnectorId: "dc1",
      body: { kind: "Office365", properties: { tenantId: "tenant-1" } },
    });
    expect(accepted.isError).toBeUndefined();
  });

  test("oversized path parameters are rejected by the tool schema", async () => {
    const { fetch } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch, scope }));
    const result = await server.callTool("entities_get", { ...scope, entityId: "e".repeat(300) });
    expect(result.isError).toBe(true);
  });
});
