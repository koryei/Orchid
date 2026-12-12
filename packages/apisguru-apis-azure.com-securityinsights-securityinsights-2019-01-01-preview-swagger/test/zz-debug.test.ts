import { test } from "bun:test";
import { OrchidClient, type FetchLike, type WorkspaceScope } from "../src/client";
import { createMcpTools } from "../src/mcp";

const scope: WorkspaceScope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "myRg",
  operationalInsightsResourceProvider: "Microsoft.OperationalInsights",
  workspaceName: "myWorkspace",
};

const fetch: FetchLike = async () =>
  new Response(JSON.stringify({ name: "rule1" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

test("zz debug", async () => {
  const client = new OrchidClient({ fetch, scope });
  try {
    const result = await client.call("AlertRules_CreateOrUpdate", {
      params: { ruleId: "rule1" },
      body: { kind: "Fusion" },
    });
    console.log("DEBUG-CALL-OK", JSON.stringify(result));
  } catch (error) {
    console.log("DEBUG-CALL-ERR", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  }
  try {
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "bookmarks_get");
    const out = await tool?.handler({ ...scope, bookmarkId: "bk1" });
    console.log("DEBUG-MCP-OK", JSON.stringify(out));
  } catch (error) {
    console.log("DEBUG-MCP-ERR", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  }
});
