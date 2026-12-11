import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  CosmosDbClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
  findEndpoint,
} from "../src/index";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string | null;
  readonly body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        body: await request.text(),
      });
      if (url.pathname.endsWith("/listKeys")) {
        return Response.json({ primaryMasterKey: "primary", secondaryMasterKey: "secondary" });
      }
      if (url.pathname.endsWith("/metrics")) {
        return Response.json({ value: [{ name: { value: "Total Requests" } }] });
      }
      if (url.pathname.endsWith("/operations")) {
        return Response.json({ value: [{ name: "Microsoft.DocumentDB/databaseAccounts/read" }] });
      }
      return Response.json({ id: url.pathname, ok: true });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): CosmosDbClient {
  return new CosmosDbClient({ baseUrl, accessToken: "test-token", maxRetries: 0 });
}

describe("Cosmos DB SDK", () => {
  test("SDK_ENDPOINTS covers the full operation table with unique rows", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(50);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("DatabaseAccounts_ListKeys")).toBeDefined();
  });

  test("call() substitutes path params and sends api-version plus bearer auth", async () => {
    const client = makeClient();
    const result = await client.call<{ primaryMasterKey: string }>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/listKeys",
      { pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" } }
    );
    expect(result.primaryMasterKey).toBe("primary");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1/listKeys"
    );
    expect(last?.query).toContain("api-version=2015-11-06");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("call() forwards JSON bodies and $filter query parameters", async () => {
    const client = makeClient();
    await client.call(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}",
      {
        pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" },
        body: { location: "West US" },
      }
    );
    await client.call(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/metrics",
      {
        pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" },
        query: { $filter: "name.value eq 'Total Requests'" },
      }
    );
    const put = recorded[recorded.length - 2];
    const metrics = recorded[recorded.length - 1];
    expect(put?.body).toBe('{"location":"West US"}');
    expect(metrics?.query).toContain("api-version=2015-11-06");
    const decoded = decodeURIComponent((metrics?.query ?? "").replace(/\+/g, " "));
    expect(decoded).toContain("$filter=name.value eq 'Total Requests'");
  });

  test("call() rejects missing and unsafe path parameters", async () => {
    const client = makeClient();
    await expect(
      client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts")
    ).rejects.toThrow("Missing path parameter: subscriptionId");
    await expect(
      client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts", {
        pathParams: { subscriptionId: "../evil" },
      })
    ).rejects.toThrow("Invalid path parameter value for subscriptionId");
  });

  test("call() surfaces ApiError for non-retryable HTTP failures", async () => {
    const failing = Bun.serve({
      port: 0,
      fetch() {
        return new Response(JSON.stringify({ code: "NotFound" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      },
    });
    try {
      const client = new CosmosDbClient({ baseUrl: `http://127.0.0.1:${failing.port}`, maxRetries: 0 });
      const error = await client
        .call("GET", "/providers/Microsoft.DocumentDB/operations")
        .catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(404);
    } finally {
      failing.stop(true);
    }
  });
});

describe("Cosmos DB MCP server", () => {
  test("MCP_TOOLS exposes one tool per endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const metricsTool = MCP_TOOLS.find((tool) => tool.operationId === "DatabaseAccounts_ListMetrics");
    expect(metricsTool?.inputSchema.safeParse({ subscriptionId: "subid" }).success).toBe(false);
    expect(
      metricsTool?.inputSchema.safeParse({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        accountName: "ddb1",
      }).success
    ).toBe(true);
  });

  test("tool handler executes the SDK call and returns JSON text content", async () => {
    const mcp = createMcpServer(makeClient());
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Operations_List");
    expect(tool).toBeDefined();
    const result = await mcp.callTool(tool?.name ?? "", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(result.content[0]?.text).toContain("Microsoft.DocumentDB/databaseAccounts/read");
  });

  test("tool handler reports validation and unknown tool errors", async () => {
    const mcp = createMcpServer(makeClient());
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "DatabaseAccounts_Get");
    const invalid = await (tool?.handler({}) ?? Promise.resolve({ content: [], isError: true }));
    expect(invalid.isError).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
