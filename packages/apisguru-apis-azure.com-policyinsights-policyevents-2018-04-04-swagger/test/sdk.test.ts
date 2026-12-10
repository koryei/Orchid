import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SPEC_PATHS: string[] = [
  "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
  "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
  "/{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
  "/{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => entry.path)).toEqual(SPEC_PATHS);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "GET")).toHaveLength(1);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "POST")).toHaveLength(8);
  });
});

describe("OrchidClient", () => {
  test("management group query builds the documented path and OData query", async () => {
    const payload = { "@odata.count": 0, value: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listQueryResultsForManagementGroup({
      managementGroupName: "myManagementGroup",
      top: 5,
      filter: "PolicyDefinitionAction eq 'deny'",
      apply: "aggregate($count as NumDenyEvents)",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-04");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("PolicyDefinitionAction eq 'deny'");
    expect(url.searchParams.get("$apply")).toBe("aggregate($count as NumDenyEvents)");
    expect(calls[0]?.method).toBe("POST");
  });

  test("subscription query uses the client default subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ resourceId: "abc" }] }));
    const client = createClient({ fetch, subscriptionId: "sub-123" });
    const result = await client.listQueryResultsForSubscription({ orderBy: "Timestamp desc" });
    expect(result.value?.[0]?.resourceId).toBe("abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
    expect(url.searchParams.get("$orderby")).toBe("Timestamp desc");
  });

  test("subscription level policy assignment and policy definition paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.listQueryResultsForSubscriptionLevelPolicyAssignment({ policyAssignmentName: "assign-1" });
    await client.listQueryResultsForPolicyDefinition({ policyDefinitionName: "def-1" });
    await client.listQueryResultsForPolicySetDefinition({ policySetDefinitionName: "set-1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyAssignments/assign-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyDefinitions/def-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policySetDefinitions/set-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });

  test("resource group and resource group level policy assignment paths preserve casing", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-2" });
    await client.listQueryResultsForResourceGroup({ resourceGroupName: "myResourceGroup" });
    await client.listQueryResultsForResourceGroupLevelPolicyAssignment({
      resourceGroupName: "myResourceGroup",
      policyAssignmentName: "myPolicyAssignment",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-2/resourceGroups/myResourceGroup/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-2/resourcegroups/myResourceGroup/providers/Microsoft.Authorization/policyAssignments/myPolicyAssignment/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });

  test("resource scope query keeps the resource id hierarchy and time range", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listQueryResultsForResource({
      resourceId: "subscriptions/sub-3/resourceGroups/rg/providers/Microsoft.ClassicCompute/domainNames/myDomainName",
      from: "2018-02-05T18:00:00Z",
      to: "2018-02-06T18:00:00Z",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-3/resourceGroups/rg/providers/Microsoft.ClassicCompute/domainNames/myDomainName/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
    expect(url.searchParams.get("$from")).toBe("2018-02-05T18:00:00Z");
    expect(url.searchParams.get("$to")).toBe("2018-02-06T18:00:00Z");
  });

  test("metadata operation returns the raw XML document", async () => {
    const xml = "<edmx:Edmx Version=\"4.0\" />";
    const { fetch, calls } = mockFetch(() => new Response(xml, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getMetadata({ scope: "subscriptions/fffedd8f-ffff-fffd-fffd-fffed2f84852" });
    expect(result).toBe(xml);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/fffedd8f-ffff-fffd-fffd-fffed2f84852/providers/Microsoft.PolicyInsights/policyEvents/$metadata"
    );
  });

  test("missing required path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listQueryResultsForSubscription()).rejects.toThrow("subscriptionId");
    await expect(client.listQueryResultsForResourceGroup({ resourceGroupName: "rg" })).rejects.toThrow(
      "subscriptionId"
    );
    await expect(client.getMetadata()).rejects.toThrow("scope");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQueryResultsForSubscription({ subscriptionId: "s" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listQueryResultsForSubscription({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listQueryResultsForSubscription({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQueryResultsForSubscription({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listQueryResultsForSubscription({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe path segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => httpClient.getMetadata({ scope: "subscriptions/../secrets" })).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => tool.path)).toEqual(SPEC_PATHS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("metadata tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => new Response("<edmx:Edmx />", { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_events_get_metadata");
    if (!tool) {
      throw new Error("policy_events_get_metadata tool missing");
    }
    const result = await tool.handler({ scope: "subscriptions/s1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("<edmx:Edmx />");
  });

  test("query tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "s1" }));
    const invalid = await server.callTool("policy_events_list_query_results_for_subscription", { top: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_events_list_query_results_for_subscription", { top: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
