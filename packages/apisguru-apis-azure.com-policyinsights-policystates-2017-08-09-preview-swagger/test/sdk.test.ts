import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyStatesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyStatesQueryResults,
} from "../src/client";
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SUBSCRIPTION = "fffedd8f-ffff-fffd-fffd-fffed2f84852";
const RESOURCE_GROUP = "myResourceGroup";
const RESOURCE_ID = `subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/myVnet`;
const QUERY_RESULTS: PolicyStatesQueryResults = {
  value: [{ columns: { Timestamp: { dataType: "DateTime", name: "Timestamp", ordinal: 1 } }, rows: [["2018-02-08T23:19:37Z"]] }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.PolicyInsights/operations",
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicyStatesClient", () => {
  test("listOperations targets the management host with api-version and bearer auth", async () => {
    const payload = { value: [{ name: "Microsoft.PolicyInsights/policyStates/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyStatesClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.PolicyInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-08-09-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listQueryResultsForSubscription POSTs and forwards every OData option", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = createClient({ fetch });
    const result = await client.listQueryResultsForSubscription(SUBSCRIPTION, "latest", {
      top: 2,
      orderBy: "Timestamp desc",
      select: "Timestamp, PolicyAssignmentId",
      from: "2018-02-05T18:00:00Z",
      to: "2018-02-06T18:00:00Z",
      filter: "IsCompliant eq false",
      apply: "groupby((PolicyAssignmentId))",
    });
    expect(result).toEqual(QUERY_RESULTS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`
    );
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("$orderby")).toBe("Timestamp desc");
    expect(url.searchParams.get("$select")).toBe("Timestamp, PolicyAssignmentId");
    expect(url.searchParams.get("$from")).toBe("2018-02-05T18:00:00Z");
    expect(url.searchParams.get("$to")).toBe("2018-02-06T18:00:00Z");
    expect(url.searchParams.get("$filter")).toBe("IsCompliant eq false");
    expect(url.searchParams.get("$apply")).toBe("groupby((PolicyAssignmentId))");
    expect(url.searchParams.get("api-version")).toBe("2017-08-09-preview");
  });

  test("listQueryResultsForResourceGroup and management group fill path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new PolicyStatesClient({ fetch });
    await client.listQueryResultsForResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, "default");
    await client.listQueryResultsForManagementGroup("Microsoft.Management", "myManagementGroup", "latest", {
      top: 5,
    });
    const groupUrl = new URL(calls[0]?.url ?? "");
    expect(groupUrl.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.PolicyInsights/policyStates/default/queryResults`
    );
    const mgUrl = new URL(calls[1]?.url ?? "");
    expect(mgUrl.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults"
    );
    expect(mgUrl.searchParams.get("$top")).toBe("5");
  });

  test("listQueryResultsForResource keeps the multi-segment resourceId intact", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new PolicyStatesClient({ fetch });
    await client.listQueryResultsForResource(RESOURCE_ID, "default", { top: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/${RESOURCE_ID}/providers/Microsoft.PolicyInsights/policyStates/default/queryResults`
    );
  });

  test("omits undefined options and retries 429 honouring Retry-After", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUERY_RESULTS)
    );
    const client = new PolicyStatesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQueryResultsForSubscription(SUBSCRIPTION, "latest")).resolves.toEqual(QUERY_RESULTS);
    expect(flaky.calls).toHaveLength(2);
    const url = new URL(flaky.calls[0]?.url ?? "");
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.searchParams.has("$filter")).toBe(false);
  });

  test("surfaces ApiError when a retryable status persists", async () => {
    const down = mockFetch(() => json({ error: { code: "Failed", message: "down" } }, 503));
    const client = new PolicyStatesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listQueryResultsForSubscription(SUBSCRIPTION, "latest").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Failed", message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported protocols", async () => {
    const traversal = new PolicyStatesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listQueryResultsForResource("subscriptions/../secrets", "latest")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyStatesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new PolicyStatesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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

  test("resource query tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new PolicyStatesClient({ fetch }));
    const invalid = await server.callTool("policy_states_list_query_results_for_resource", {
      resourceId: "",
      policyStatesResource: "latest",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const rejected = await server.callTool("policy_states_list_query_results_for_resource", {
      resourceId: RESOURCE_ID,
      policyStatesResource: "default",
      top: 3,
    });
    expect(rejected.isError).toBe(true);
    expect(rejected.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
  });

  test("subscription query tool forwards parsed options and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const server = createMcpServer(new PolicyStatesClient({ fetch }));
    const result = await server.callTool("policy_states_list_query_results_for_subscription", {
      subscriptionId: SUBSCRIPTION,
      policyStatesResource: "latest",
      top: 7,
      filter: "PolicyDefinitionAction eq 'deny'",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("7");
    expect(url.searchParams.get("$filter")).toBe("PolicyDefinitionAction eq 'deny'");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
