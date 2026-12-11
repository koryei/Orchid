import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  SDK_ENDPOINTS,
  buildPath,
  buildQuery,
  createClient,
  findEndpointByOperationId,
  findTool,
} from "../src/index.js";

interface RecordedRequest {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let client: ReturnType<typeof createClient>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        body,
      });
      if (url.pathname.endsWith("/failoverPriorityChange")) {
        return new Response(JSON.stringify({ code: "Conflict", message: "failover rejected" }), {
          status: 409,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/operations")) {
        return new Response(JSON.stringify({ value: [{ name: "Microsoft.DocumentDB/databaseAccounts/read" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/accountNames/ddb1")) {
        return new Response(null, { status: 200 });
      }
      return new Response(JSON.stringify({ id: url.pathname, ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  client = createClient({ baseUrl: `http://127.0.0.1:${server.port}`, token: "test-token" });
});

afterAll(() => {
  server.stop(true);
});

describe("sdk", () => {
  test("SDK_ENDPOINTS covers the full Cosmos DB operation table", () => {
    expect(SDK_ENDPOINTS.length).toBe(89);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(89);
    expect(keys.has("HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/regenerateKey")).toBe(true);
  });

  test("buildPath substitutes and escapes path parameters", () => {
    const path = buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
      subscriptionId: "sub 1",
      resourceGroupName: "rg1",
    });
    expect(path).toBe("/subscriptions/sub%201/resourceGroups/rg1");
    expect(() => buildPath("/a/{missing}", {})).toThrow("missing path parameter: missing");
  });

  test("buildQuery sorts keys and skips undefined values", () => {
    const query = buildQuery({ b: "2", a: "1", c: undefined });
    expect(query).toBe("?a=1&b=2");
    expect(buildQuery({})).toBe("");
  });

  test("request sends the api-version, bearer token, and JSON body", async () => {
    recorded.length = 0;
    const response = await client.call("DatabaseAccounts_CreateOrUpdate", {
      pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" },
      query: { "api-version": "2016-03-19" },
      body: { location: "West US", properties: { databaseAccountOfferType: "Standard" } },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.path).toBe("/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1");
    expect(last?.query).toContain("api-version=2016-03-19");
    expect(last?.authorization).toBe("Bearer test-token");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { databaseAccountOfferType: "Standard" },
    });
  });

  test("HEAD and DELETE responses surface their real status codes", async () => {
    const head = await client.call("DatabaseAccounts_CheckNameExists", {
      pathParams: { accountName: "ddb1" },
    });
    expect(head.status).toBe(200);
    expect(head.data).toBeNull();
    const del = await client.call("DatabaseAccounts_Delete", {
      pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" },
    });
    expect(del.ok).toBe(true);
    expect(recorded[recorded.length - 1]?.method).toBe("DELETE");
  });

  test("non-2xx responses are returned with ok=false instead of throwing", async () => {
    const response = await client.call("DatabaseAccounts_FailoverPriorityChange", {
      pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" },
      body: { failoverPolicies: [{ failoverPriority: 0, locationName: "East US" }] },
    });
    expect(response.status).toBe(409);
    expect(response.ok).toBe(false);
    expect(response.data).toEqual({ code: "Conflict", message: "failover rejected" });
  });

  test("unknown operationIds and endpoints are rejected", async () => {
    expect(findEndpointByOperationId("Nope_Missing")).toBeUndefined();
    await expect(client.call("Nope_Missing")).rejects.toThrow("unknown operationId: Nope_Missing");
  });
});

describe("mcp", () => {
  test("MCP_TOOLS mirrors every SDK endpoint with a real schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
    }
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("generated schemas require exactly the path parameters of the route", () => {
    const tool = findTool("get_DatabaseAccounts_GetCassandraKeyspace");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({ subscriptionId: "s", resourceGroupName: "r", accountName: "a", keyspaceName: "k" }).success).toBe(true);
    expect(schema?.safeParse({ subscriptionId: "s", resourceGroupName: "r", accountName: "a" }).success).toBe(false);
    const listTool = findTool("get_Operations_List");
    expect(listTool?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("handler performs the HTTP call and returns text content", async () => {
    recorded.length = 0;
    const tool = findTool("post_DatabaseAccounts_ListKeys");
    expect(tool).toBeDefined();
    const result = await tool?.handler(
      { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" },
      client
    );
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.type).toBe("text");
    expect(recorded[recorded.length - 1]?.method).toBe("POST");
    expect(recorded[recorded.length - 1]?.path).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1/listKeys"
    );
  });

  test("handler reports invalid input and upstream failures as errors", async () => {
    const getTool = findTool("get_DatabaseAccounts_GetTable");
    const invalid = await getTool?.handler({ subscriptionId: "subid" }, client);
    expect(invalid?.isError).toBe(true);
    expect(invalid?.content[0]?.text).toContain("invalid input");

    const failover = findTool("post_DatabaseAccounts_FailoverPriorityChange");
    const failed = await failover?.handler(
      { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1", body: { failoverPolicies: [] } },
      client
    );
    expect(failed?.isError).toBe(true);
    expect(failed?.content[0]?.text).toContain("409");
  });
});
