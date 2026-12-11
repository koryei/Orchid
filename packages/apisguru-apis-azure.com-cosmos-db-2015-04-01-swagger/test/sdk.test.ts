import { afterAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  CosmosDbClient,
  ENDPOINT_TABLE,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpTools,
  fillPath,
  pathParamNames,
} from "../src";

interface Recorded {
  readonly method: string;
  readonly url: string;
}

const recorded: Recorded[] = [];
let failFirstRequests = 0;

const server = Bun.serve({
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    recorded.push({ method: request.method, url: url.toString() });
    if (failFirstRequests > 0) {
      failFirstRequests -= 1;
      return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
    }
    if (url.pathname.endsWith("/listKeys")) {
      return new Response(JSON.stringify({ primaryMasterKey: "k1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.pathname.endsWith("/broken")) {
      return new Response("{not json", { status: 200 });
    }
    if (url.pathname.endsWith("/missing")) {
      return new Response(JSON.stringify({ code: "NotFound" }), { status: 404 });
    }
    return new Response(
      JSON.stringify({ ok: true, path: url.pathname, query: Object.fromEntries(url.searchParams) }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  },
});

const baseUrl = `http://localhost:${server.port}`;

function makeClient(): CosmosDbClient {
  return new CosmosDbClient({ baseUrl, token: "test-token", maxRetries: 2, baseDelayMs: 1 });
}

afterAll(() => {
  server.stop(true);
});

describe("CosmosDbClient", () => {
  test("SDK_ENDPOINTS covers the whole operation table with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /providers/Microsoft.DocumentDB/operations")).toBe(true);
    expect(keys.has("HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}")).toBe(true);
  });

  test("request substitutes path parameters and appends api-version", async () => {
    recorded.length = 0;
    const client = makeClient();
    const response = await client.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}",
      { pathParams: { subscriptionId: "sub1", resourceGroupName: "rg 1", accountName: "ddb1" } }
    );
    expect(response.status).toBe(200);
    const first = recorded[0];
    expect(first?.method).toBe("GET");
    expect(first?.url).toContain("/subscriptions/sub1/resourceGroups/rg%201/");
    expect(first?.url).toContain("api-version=2015-04-01");
  });

  test("request rejects missing path parameters and traversal segments", () => {
    expect(() => fillPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing path parameter");
    expect(() => fillPath("/{accountName}", { accountName: ".." })).toThrow("Path traversal");
    expect(fillPath("/{accountName}", { accountName: "a/b" })).toBe("/a%2Fb");
  });

  test("request retries retryable failures and then succeeds", async () => {
    failFirstRequests = 2;
    const client = makeClient();
    const response = await client.request("POST", "/subscriptions/{subscriptionId}/listKeys", {
      pathParams: { subscriptionId: "sub1" },
    });
    expect(response.status).toBe(200);
    expect((response.data as { primaryMasterKey?: string }).primaryMasterKey).toBe("k1");
  });

  test("request throws ApiError for non-retryable status", async () => {
    const client = makeClient();
    await expect(
      client.request("GET", "/subscriptions/{subscriptionId}/missing", {
        pathParams: { subscriptionId: "sub1" },
      })
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      client.request("GET", "/subscriptions/{subscriptionId}/missing", {
        pathParams: { subscriptionId: "sub1" },
      })
    ).rejects.toMatchObject({ status: 404 });
  });

  test("request throws ApiError on malformed JSON", async () => {
    const client = makeClient();
    await expect(
      client.request("GET", "/subscriptions/{subscriptionId}/broken", {
        pathParams: { subscriptionId: "sub1" },
      })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("buildUrl encodes query parameters and drops empty ones", () => {
    const client = makeClient();
    const url = client.buildUrl("/ok", { "$filter": "x", skip: undefined });
    expect(url.searchParams.get("$filter")).toBe("x");
    expect(url.searchParams.has("skip")).toBe(false);
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS mirrors SDK_ENDPOINTS one-to-one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
  });

  test("input schemas require every path parameter", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path.includes("{accountName}") && entry.method === "GET");
    expect(tool).toBeDefined();
    expect(pathParamNames(tool?.path ?? "").length).toBeGreaterThan(0);
    const missing = tool?.inputSchema.safeParse({});
    expect(missing?.success).toBe(false);
  });

  test("handler executes the SDK call against the mock server", async () => {
    recorded.length = 0;
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "DatabaseAccounts_ListKeys");
    expect(tool).toBeDefined();
    const result = await tool?.handler({
      subscriptionId: "sub1",
      resourceGroupName: "rg1",
      accountName: "ddb1",
    });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("primaryMasterKey");
    expect(recorded[0]?.method).toBe("POST");
  });

  test("handler reports validation errors without calling the network", async () => {
    recorded.length = 0;
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "DatabaseAccounts_Get");
    const result = await tool?.handler({ subscriptionId: "sub1" });
    expect(result?.isError).toBe(true);
    expect(recorded.length).toBe(0);
  });

  test("handler reports API errors as MCP error results", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "DatabaseAccounts_Get");
    const result = await tool?.handler({
      subscriptionId: "sub1",
      resourceGroupName: "rg1",
      accountName: "missing",
    });
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("404");
  });
});
