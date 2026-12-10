import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MySQLPerformanceRecommendationsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RecommendedActionsListByServerInput,
  CreateRecommendedActionSessionInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const ADVISOR = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMySQL/servers/server-1/advisors/Index",
  name: "Index",
  properties: {},
  type: "Microsoft.DBforMySQL/servers/advisors",
};

const ACTION = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMySQL/servers/server-1/advisors/Index/recommendedActions/Index-1",
  name: "Index-1",
  properties: {
    actionId: 1,
    advisorName: "Index",
    createdTime: "2019-05-01T23:43:24Z",
    details: { engine: "InnoDB", indexName: "idx_movie_id" },
    expirationTime: "2019-05-08T23:43:24Z",
    reason: "Column appear in Join On clause(s).",
    recommendationType: "Add",
    sessionId: "c63c2114-e2a4-4c7a-98c1-85577d1a5d50",
  },
  type: "Microsoft.DBforMySQL/servers/advisors/recommendedActions",
};

const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}";

const SERVER_PATH =
  "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMySQL/servers/server-1";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 7 MySQL performance recommendation operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}"
      )
    ).toBe(true);
    expect(keys.has(`GET ${SERVER_TEMPLATE}/advisors`)).toBe(true);
    expect(keys.has(`GET ${SERVER_TEMPLATE}/advisors/{advisorName}`)).toBe(true);
    expect(keys.has(`POST ${SERVER_TEMPLATE}/advisors/{advisorName}/createRecommendedActionSession`)).toBe(true);
    expect(keys.has(`GET ${SERVER_TEMPLATE}/advisors/{advisorName}/recommendedActions`)).toBe(true);
    expect(
      keys.has(`GET ${SERVER_TEMPLATE}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`)
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("mysql_perf_recommendations_advisors_get")?.path).toBe(
      `${SERVER_TEMPLATE}/advisors/{advisorName}`
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and injection", () => {
    expect(sanitizePathParam("server-1")).toBe("server-1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("MySQLPerformanceRecommendationsClient", () => {
  test("listAdvisorsByServer calls the advisors endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [ADVISOR], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAdvisorsByServer({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
    });

    expect(result?.value?.[0]?.name).toBe("Index");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVER_PATH}/advisors`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("getAdvisor fetches a single advisor", async () => {
    const mock = makeFetch([jsonResponse(ADVISOR)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAdvisor({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
      advisorName: "Index",
    });

    expect(result?.type).toBe("Microsoft.DBforMySQL/servers/advisors");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${SERVER_PATH}/advisors/Index`);
  });

  test("createRecommendedActionSession POSTs with the databaseName query", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createRecommendedActionSession({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
      advisorName: "Index",
      databaseName: "movies",
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`${SERVER_PATH}/advisors/Index/createRecommendedActionSession`);
    expect(url.searchParams.get("databaseName")).toBe("movies");
  });

  test("listRecommendedActionsByServer forwards sessionId", async () => {
    const mock = makeFetch([jsonResponse({ value: [ACTION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRecommendedActionsByServer({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
      advisorName: "Index",
      sessionId: "session-1",
    });

    expect(result?.value?.[0]?.properties?.actionId).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("sessionId")).toBe("session-1");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("getRecommendedAction fetches by name", async () => {
    const mock = makeFetch([jsonResponse(ACTION)]);
    const client = new MySQLPerformanceRecommendationsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
    });
    const result = await client.getRecommendedAction({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
      advisorName: "Index",
      recommendedActionName: "Index-1",
    });

    expect(result?.name).toBe("Index-1");
    expect(mock.calls[0]?.url).toStartWith(
      `https://example.test${SERVER_PATH}/advisors/Index/recommendedActions/Index-1`
    );
  });

  test("getRecommendedActionSessionsOperationStatus returns status", async () => {
    const mock = makeFetch([jsonResponse({ name: "op-1", status: "succeeded" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRecommendedActionSessionsOperationStatus({
      subscriptionId: "sub-1",
      locationName: "westus",
      operationId: "op-1",
    });

    expect(result?.status).toBe("succeeded");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.DBforMySQL/locations/westus/recommendedActionSessionsAzureAsyncOperation/op-1"
    );
  });

  test("listRecommendedActionSessionsResults handles a 201 response", async () => {
    const mock = makeFetch([jsonResponse({ value: [ACTION] }, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRecommendedActionSessionsResults({
      subscriptionId: "sub-1",
      locationName: "westus",
      operationId: "op-1",
    });

    expect(result?.value?.length).toBe(1);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [ADVISOR] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAdvisorsByServer({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
    });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.listAdvisorsByServer({ subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "server-1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getAdvisor({
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
        serverName: "server-1",
        advisorName: "Index",
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listAdvisorsByServer({ subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "server-1" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listAdvisorsByServer({ subscriptionId: "", resourceGroupName: "rg", serverName: "server-1" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(
      client.listAdvisorsByServer({ subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "server-1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.listAdvisorsByServer({ subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "server-1" })
    ).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("advisors_list_by_server handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [ADVISOR] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_perf_recommendations_advisors_list_by_server");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("actions_list_by_server handler forwards sessionId", async () => {
    const mock = makeFetch([jsonResponse({ value: [ACTION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_perf_recommendations_actions_list_by_server");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
      advisorName: "Index",
      sessionId: "session-1",
    });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("sessionId")).toBe("session-1");
  });

  test("create_action_session handler posts and reports acceptance", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_perf_recommendations_create_action_session");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
      advisorName: "Index",
      databaseName: "movies",
    });
    expect(result).toEqual({ accepted: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("actions_get handler returns the recommendation action", async () => {
    const mock = makeFetch([jsonResponse(ACTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_perf_recommendations_actions_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
      advisorName: "Index",
      recommendedActionName: "Index-1",
    });
    expect(result).toEqual(ACTION);
  });

  test("session_result_list handler returns the result list", async () => {
    const mock = makeFetch([jsonResponse({ value: [ACTION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_perf_recommendations_session_result_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", locationName: "westus", operationId: "op-1" });
    expect(result).toEqual({ value: [ACTION] });
  });

  test("session_operation_status_get handler returns the status", async () => {
    const mock = makeFetch([jsonResponse({ name: "op-1", status: "succeeded" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_perf_recommendations_session_operation_status_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", locationName: "westus", operationId: "op-1" });
    expect(result).toEqual({ name: "op-1", status: "succeeded" });
  });

  test("advisors_get handler returns the advisor", async () => {
    const mock = makeFetch([jsonResponse(ADVISOR)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_perf_recommendations_advisors_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      serverName: "server-1",
      advisorName: "Index",
    });
    expect(result).toEqual(ADVISOR);
  });
});

describe("Zod schemas", () => {
  test("RecommendedActionsListByServerInput rejects unknown properties", () => {
    expect(
      RecommendedActionsListByServerInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        advisorName: "a",
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("RecommendedActionsListByServerInput rejects an invalid resource group name", () => {
    expect(
      RecommendedActionsListByServerInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "bad/group",
        serverName: "srv",
        advisorName: "a",
      }).success
    ).toBe(false);
  });

  test("CreateRecommendedActionSessionInput requires databaseName", () => {
    expect(
      CreateRecommendedActionSessionInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        advisorName: "a",
      }).success
    ).toBe(false);
    expect(
      CreateRecommendedActionSessionInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        advisorName: "a",
        databaseName: "movies",
      }).success
    ).toBe(true);
  });
});
