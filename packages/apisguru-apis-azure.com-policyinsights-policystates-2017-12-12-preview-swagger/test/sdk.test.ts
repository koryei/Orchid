import { describe, expect, test } from "bun:test";
import {
  PolicyStatesClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.KeyVault/vaults/vault1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.PolicyInsights/operations",
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      "GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("PolicyStatesClient", () => {
  test("listOperations targets the management host with api-version and auth headers", async () => {
    const payload = { value: [{ name: "Microsoft.PolicyInsights/policyStates/queryResults/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyStatesClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.PolicyInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-12-12-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listQueryResultsForSubscription forwards OData query options via POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listQueryResultsForSubscription({
      subscriptionId: SUBSCRIPTION,
      policyStatesResource: "latest",
      top: 2,
      orderBy: "Timestamp desc",
      select: "Timestamp, ResourceId",
      from: "2018-02-05T18:00:00Z",
      to: "2018-02-06T18:00:00Z",
      filter: "IsCompliant eq false",
      apply: "groupby((PolicyAssignmentId))",
    });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`
    );
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("$orderby")).toBe("Timestamp desc");
    expect(url.searchParams.get("$select")).toBe("Timestamp, ResourceId");
    expect(url.searchParams.get("$from")).toBe("2018-02-05T18:00:00Z");
    expect(url.searchParams.get("$to")).toBe("2018-02-06T18:00:00Z");
    expect(url.searchParams.get("$filter")).toBe("IsCompliant eq false");
    expect(url.searchParams.get("$apply")).toBe("groupby((PolicyAssignmentId))");
    expect(url.searchParams.get("api-version")).toBe("2017-12-12-preview");
  });

  test("summarizeForManagementGroup hits the summarize action with only summarize options", async () => {
    const payload = { value: [{ results: { nonCompliantResources: 15410 } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyStatesClient({ fetch });
    const result = await client.summarizeForManagementGroup({
      managementGroupsNamespace: "Microsoft.Management",
      managementGroupName: "myManagementGroup",
      policyStatesSummaryResource: "latest",
      top: 1,
      filter: "PolicyDefinitionAction eq 'deny'",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyStates/latest/summarize"
    );
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("$filter")).toBe("PolicyDefinitionAction eq 'deny'");
    expect(url.searchParams.has("$orderby")).toBe(false);
  });

  test("listQueryResultsForResource keeps the resourceId as a multi-segment path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new PolicyStatesClient({ fetch });
    await client.listQueryResultsForResource({ resourceId: RESOURCE_ID, policyStatesResource: "default" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${RESOURCE_ID}/providers/Microsoft.PolicyInsights/policyStates/default/queryResults`
    );
  });

  test("resource group level policy assignment paths preserve the lowercase resourcegroups segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new PolicyStatesClient({ fetch });
    await client.listQueryResultsForResourceGroupLevelPolicyAssignment({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "myResourceGroup",
      authorizationNamespace: "Microsoft.Authorization",
      policyAssignmentName: "myPolicyAssignment",
      policyStatesResource: "latest",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/myResourceGroup/providers/Microsoft.Authorization/policyAssignments/myPolicyAssignment/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`
    );
  });

  test("getMetadata returns the raw OData XML document", async () => {
    const xml = "<edmx:Edmx Version=\"4.0\"></edmx:Edmx>";
    const { fetch, calls } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new PolicyStatesClient({ fetch });
    const result = await client.getMetadata({ scope: `subscriptions/${SUBSCRIPTION}` });
    expect(result).toBe(xml);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/policyStates/$metadata`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new PolicyStatesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const failing = new PolicyStatesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PolicyStatesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.listQueryResultsForResource({ resourceId: "/subscriptions/../secrets", policyStatesResource: "latest" })
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(
      traversal.listQueryResultsForSubscription({ subscriptionId: "", policyStatesResource: "latest" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new PolicyStatesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new PolicyStatesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PolicyStatesClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new PolicyStatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("query tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new PolicyStatesClient({ fetch }));
    const invalid = await server.callTool("policy_states_list_query_results_for_resource", {
      resourceId: "",
      policyStatesResource: "latest",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_states_list_query_results_for_resource", {
      resourceId: RESOURCE_ID,
      policyStatesResource: "latest",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("summarize tool forwards query options and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new PolicyStatesClient({ fetch }));
    const result = await server.callTool("policy_states_summarize_for_subscription", {
      subscriptionId: SUBSCRIPTION,
      policyStatesSummaryResource: "latest",
      top: 5,
      filter: "IsCompliant eq false",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/policyStates/latest/summarize`
    );
    expect(url.searchParams.get("$top")).toBe("5");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });

  test("metadata tool returns the XML document as text content", async () => {
    const xml = "<edmx:Edmx Version=\"4.0\"></edmx:Edmx>";
    const { fetch } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const server = createMcpServer(new PolicyStatesClient({ fetch }));
    const result = await server.callTool("policy_states_get_metadata", { scope: `subscriptions/${SUBSCRIPTION}` });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(xml);
  });
});
