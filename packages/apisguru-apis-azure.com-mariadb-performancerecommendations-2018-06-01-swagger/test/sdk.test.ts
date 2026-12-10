import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers all 7 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession"
    );
  });
});

describe("OrchidClient", () => {
  test("listAdvisors sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: "/advisors/Index", name: "Index", type: "Microsoft.DBforMariaDB/servers/advisors" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listAdvisors({ resourceGroupName: "rg1", serverName: "srv1" })).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.DBforMariaDB/servers/srv1/advisors`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAdvisor encodes the advisor name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Index" }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const advisor = await client.getAdvisor({ resourceGroupName: "rg1", serverName: "srv1", advisorName: "Index" });
    expect(advisor.name).toBe("Index");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.DBforMariaDB/servers/srv1/advisors/Index`
    );
  });

  test("createRecommendedActionSession POSTs databaseName as query and accepts 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.createRecommendedActionSession({
        resourceGroupName: "rg1",
        serverName: "srv1",
        advisorName: "Index",
        databaseName: "someDatabaseName",
      })
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("databaseName")).toBe("someDatabaseName");
    expect(url.pathname.endsWith("/advisors/Index/createRecommendedActionSession")).toBe(true);
  });

  test("listRecommendedActions forwards sessionId and returns the page", async () => {
    const payload = { value: [{ name: "Index-1", properties: { actionId: 1 } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const page = await client.listRecommendedActions({
      resourceGroupName: "rg1",
      serverName: "srv1",
      advisorName: "Index",
      sessionId: "c63c2114",
    });
    expect(page.value?.[0]?.name).toBe("Index-1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sessionId")).toBe("c63c2114");
  });

  test("getRecommendedAction hits the nested action path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Index-1", properties: { recommendationType: "Add" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const action = await client.getRecommendedAction({
      resourceGroupName: "rg1",
      serverName: "srv1",
      advisorName: "Index",
      recommendedActionName: "Index-1",
    });
    expect(action.properties?.recommendationType).toBe("Add");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/recommendedActions/Index-1")).toBe(true);
  });

  test("location operation status and results use the location scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("recommendedActionSessionsAzureAsyncOperation")
        ? json({ name: "op", status: "succeeded" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const status = await client.getRecommendedActionSessionOperationStatus("WestUS", "op-guid");
    expect(status.status).toBe("succeeded");
    const results = await client.listRecommendedActionSessionResults("WestUS", "op-guid");
    expect(results).toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.DBforMariaDB/locations/WestUS/recommendedActionSessionsAzureAsyncOperation/op-guid`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.DBforMariaDB/locations/WestUS/recommendedActionSessionsOperationResults/op-guid`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAdvisors({ resourceGroupName: "rg1", serverName: "srv1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAdvisors({ resourceGroupName: "rg1", serverName: "srv1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listAdvisors({ resourceGroupName: "rg1", serverName: "srv1" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(broken.listAdvisors({ resourceGroupName: "rg1", serverName: "srv1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe base urls, unsafe path params and missing subscription ids", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listAdvisors({ resourceGroupName: "rg1", serverName: "srv1" })).toThrow("subscriptionId");
    expect(() =>
      client.listAdvisors({ subscriptionId: SUB, resourceGroupName: "../etc", serverName: "srv1" })
    ).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("advisors_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Index" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "advisors_get");
    if (!tool) {
      throw new Error("advisors_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serverName: "srv1", advisorName: "Index" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "Index" }));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/advisors/Index")).toBe(true);
  });

  test("recommended_action_session_create validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("recommended_action_session_create", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("recommended_action_session_create", {
      resourceGroupName: "rg1",
      serverName: "srv1",
      advisorName: "Index",
      databaseName: "db1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
