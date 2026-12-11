import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  CosmosDbClient,
  CosmosDbError,
  SDK_ENDPOINTS,
  buildPath,
  buildQuery,
  createSdk,
  getEndpoint,
  pathParameterNames,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
}

const recorded: Recorded[] = [];
let failoverAttempts = 0;
let server: ReturnType<typeof Bun.serve>;
let base = "";

const okBody = { value: [{ id: "ddb1", name: "ddb1" }] };

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(req) {
      const url = new URL(req.url);
      recorded.push({ method: req.method, path: url.pathname, query: url.search });
      if (url.pathname.endsWith("/listKeys")) {
        return Response.json({ primaryMasterKey: "redacted" });
      }
      if (url.pathname.endsWith("/failoverPriorityChange")) {
        failoverAttempts += 1;
        if (failoverAttempts < 3) {
          return new Response("slow down", { status: 429, headers: { "retry-after": "0" } });
        }
        return new Response(null, { status: 202 });
      }
      if (url.pathname.includes("missingAccount")) {
        return new Response("not found", { status: 404 });
      }
      if (url.pathname.endsWith("/tables/tableName")) {
        return new Response(null, { status: 204 });
      }
      return Response.json(okBody);
    },
  });
  base = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(extra: Record<string, unknown> = {}): CosmosDbClient {
  return new CosmosDbClient({ baseUrl: base, maxRetries: 2, retryDelayMs: 1, ...extra });
}

describe("sdk", () => {
  test("exposes an endpoint row for every operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(60);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
    }
    expect(getEndpoint("DatabaseAccounts_Get")?.method).toBe("GET");
    expect(getEndpoint("unknown_operation")).toBeUndefined();
  });

  test("builds paths and query strings safely", () => {
    expect(buildPath("/a/{b}/c/{d}", { b: "x y", d: 2 })).toBe("/a/x%20y/c/2");
    expect(() => buildPath("/a/{b}")).toThrow("missing path parameter: b");
    expect(pathParameterNames("/a/{b}/c/{d}/{b}")).toEqual(["b", "d"]);
    expect(buildQuery({ z: 1, a: "x y", skip: undefined })).toBe("?a=x%20y&z=1");
    expect(buildQuery()).toBe("");
  });

  test("GET request hits the expected url with api-version and auth header", async () => {
    const sdk = createSdk({ baseUrl: base, accessToken: "token-value" });
    const response = await sdk.operations.DatabaseAccounts_Get?.({
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg1", accountName: "ddb1" },
      query: { extra: "1" },
    });
    expect(response?.status).toBe(200);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1"
    );
    expect(last?.query).toContain("api-version=2019-12-12");
    expect(last?.query).toContain("extra=1");
    const parsed = (await response?.json()) as typeof okBody;
    expect(parsed.value[0]?.id).toBe("ddb1");
  });

  test("POST sends a json body and returns parsed json", async () => {
    const sdk = createSdk({ baseUrl: base });
    const result = await sdk.client.json<{ primaryMasterKey: string }>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/listKeys",
      {
        pathParams: { subscriptionId: "sub", resourceGroupName: "rg1", accountName: "ddb1" },
        body: { keyKind: "primary" },
      }
    );
    expect(result.primaryMasterKey).toBe("redacted");
    expect(recorded[recorded.length - 1]?.method).toBe("POST");
  });

  test("retries 429 responses honoring retry-after", async () => {
    const sdk = createSdk({ baseUrl: base, maxRetries: 3 });
    const before = recorded.length;
    const response = await sdk.operations.DatabaseAccounts_FailoverPriorityChange?.({
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg1", accountName: "ddb1" },
      body: { failoverPolicies: [] },
    });
    expect(response?.status).toBe(202);
    expect(recorded.length - before).toBe(3);
  });

  test("gives up after maxRetries and surfaces the last response", async () => {
    failoverAttempts = 0;
    const sdk = createSdk({ baseUrl: base, maxRetries: 1 });
    const response = await sdk.client.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/failoverPriorityChange",
      { pathParams: { subscriptionId: "sub", resourceGroupName: "rg1", accountName: "ddb1" } }
    );
    expect(response.status).toBe(429);
    failoverAttempts = 2;
  });

  test("throws CosmosDbError on non-ok responses and returns undefined for 204", async () => {
    const sdk = createSdk({ baseUrl: base });
    await expect(
      sdk.client.json("GET", "/subscriptions/{subscriptionId}/missingAccount", {
        pathParams: { subscriptionId: "sub" },
      })
    ).rejects.toBeInstanceOf(CosmosDbError);
    const empty = await sdk.client.json(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/tables/{tableName}",
      { pathParams: { subscriptionId: "sub", resourceGroupName: "rg1", accountName: "ddb1", tableName: "tableName" } }
    );
    expect(empty).toBeUndefined();
  });

  test("aborts in-flight requests through AbortController", async () => {
    const controller = new AbortController();
    controller.abort();
    const sdk = createSdk({ baseUrl: base });
    await expect(
      sdk.client.request("GET", "/providers/Microsoft.DocumentDB/operations", { signal: controller.signal })
    ).rejects.toBeDefined();
  });
});

describe("mcp", () => {
  test("every sdk endpoint has a tool with a zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description).toContain(tool.operationId);
    }
  });

  test("schema requires path params and rejects empty input", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "DatabaseAccounts_Get");
    expect(tool).toBeDefined();
    const bad = tool?.inputSchema.safeParse({});
    expect(bad?.success).toBe(false);
    const good = tool?.inputSchema.safeParse({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      accountName: "ddb1",
    });
    expect(good?.success).toBe(true);
  });

  test("handler executes against the mock server and unknown tools throw", async () => {
    const mcp = createMcpServer({ baseUrl: base });
    const response = await mcp.call("DatabaseAccounts_ListMetricDefinitions", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      accountName: "ddb1",
      query: { "$filter": "name.value eq 'Total Requests'" },
    });
    expect(response.status).toBe(200);
    const last = recorded[recorded.length - 1];
    expect(last?.path.endsWith("/metricDefinitions")).toBe(true);
    expect(decodeURIComponent(last?.query ?? "")).toContain("$filter=name.value eq 'Total Requests'");
    await expect(mcp.call("does_not_exist")).rejects.toThrow("unknown tool: does_not_exist");
    expect(mcp.list().length).toBe(SDK_ENDPOINTS.length);
    expect(mcp.byName.size).toBe(SDK_ENDPOINTS.length);
  });
});
