import { describe, expect, test } from "bun:test";
import { OrchidClient, SecurityError, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-resource-group";
const WS = "my-workspace";
const SCOPE = `/modelmanagement/v1.0/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MachineLearningServices/workspaces/${WS}`;
const SCOPE_PARAMS = { subscriptionId: SUB, resourceGroup: RG, workspace: WS };

interface Call {
  url: URL;
  method: string;
}

function mockFetch(body: unknown = { value: [] }): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: new URL(input instanceof Request ? input.url : String(input)), method: init?.method ?? "GET" });
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK query mapping", () => {
  test("listModels forwards every documented filter", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await client.listModels({
      name: "m",
      framework: "sklearn",
      description: "d",
      count: 3,
      skipToken: "tok",
      tags: "a,b",
      properties: "c,d",
      runId: "run",
      orderBy: "CreatedAtDesc",
    });
    const params = calls[0]?.url.searchParams;
    expect(calls[0]?.url.pathname).toBe(`${SCOPE}/models`);
    expect(params?.get("name")).toBe("m");
    expect(params?.get("framework")).toBe("sklearn");
    expect(params?.get("description")).toBe("d");
    expect(params?.get("count")).toBe("3");
    expect(params?.get("$skipToken")).toBe("tok");
    expect(params?.get("tags")).toBe("a,b");
    expect(params?.get("properties")).toBe("c,d");
    expect(params?.get("runId")).toBe("run");
    expect(params?.get("orderBy")).toBe("CreatedAtDesc");
  });

  test("listServices and getService forward expand and ordering", async () => {
    const { fetch, calls } = mockFetch({ computeType: "AKS" });
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await client.listServices({ expand: true, orderby: "UpdatedAtAsc", computeType: "AKS", imageName: "img" });
    const listParams = calls[0]?.url.searchParams;
    expect(listParams?.get("expand")).toBe("true");
    expect(listParams?.get("orderby")).toBe("UpdatedAtAsc");
    expect(listParams?.get("computeType")).toBe("AKS");
    expect(listParams?.get("imageName")).toBe("img");

    await client.getService("svc-1");
    expect(calls[1]?.url.searchParams.has("expand")).toBe(false);
  });

  test("profile and operation reads address their scoped paths", async () => {
    const { fetch, calls } = mockFetch({ id: "op-1" });
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await client.getProfile("image 1", "profile:2");
    await client.getOperation("op-1");
    expect(calls[0]?.url.pathname).toBe(`${SCOPE}/images/image%201/profiles/profile%3A2`);
    expect(calls[1]?.url.pathname).toBe(`${SCOPE}/operations/op-1`);
    expect(calls[1]?.method).toBe("GET");
  });

  test("buildUrl refuses an abusive number of query parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    const query: Record<string, string> = {};
    for (let i = 0; i < 65; i += 1) {
      query[`p${i}`] = "v";
    }
    let caught: unknown;
    try {
      client.buildUrl("/models", query);
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof SecurityError).toBe(true);
  });
});

describe("MCP schema strictness", () => {
  test("every tool rejects unknown keys and empty required path parameters", async () => {
    const { fetch } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE_PARAMS }));
    for (const tool of server.tools) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      if (tool.path.includes("{id}")) {
        expect(tool.inputSchema.safeParse({ id: "" }).success).toBe(false);
      }
    }
    const rejected = await server.callTool("assets_list_query", { unexpected: true });
    expect(rejected.isError).toBe(true);
  });

  test("handlers cover the remaining service operations", async () => {
    const { fetch, calls } = mockFetch({ primaryKey: "p" });
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE_PARAMS }));
    const keys = await server.callTool("services_list_service_keys", { id: "svc-1" });
    expect(keys.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${SCOPE}/services/svc-1/listkeys`);
    expect(calls[0]?.method).toBe("POST");

    const token = await server.callTool("services_get_service_token", { id: "svc-1" });
    expect(token.isError).toBeUndefined();
    expect(calls[1]?.url.pathname).toBe(`${SCOPE}/services/svc-1/token`);

    const deleted = await server.callTool("services_delete", { id: "svc-1" });
    expect(deleted.isError).toBeUndefined();
    expect(calls[2]?.method).toBe("DELETE");
  });
});
