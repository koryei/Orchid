import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const SUBSCRIPTION_ID = "fffedd8f-ffff-fffd-fffd-fffed2f84852";

const QUERY_RESULTS: PolicyStatesQueryResults = {
  "@odata.context": "https://management.azure.com/subscriptions/sub/providers/Microsoft.PolicyInsights/policyStates/$metadata#latest",
  "@odata.count": 1,
  value: [
    {
      complianceState: "NonCompliant",
      isCompliant: false,
      policyAssignmentId: "/subscriptions/sub/providers/Microsoft.Authorization/policyAssignments/a",
      resourceId: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/publicIPAddresses/ip",
      subscriptionId: SUBSCRIPTION_ID,
      timestamp: "2019-10-09T17:48:05Z",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.PolicyInsights/operations");
    expect(keys).toContain(
      "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/latest/triggerEvaluation"
        .replace(/^/, "POST ")
    );
    expect(keys).toContain(
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize"
    );
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends GET with api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.PolicyInsights/policyStates/queryResults/action" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.PolicyInsights/policyStates/queryResults/action");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.PolicyInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listQueryResultsForSubscription sends POST with OData query options", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = createClient({ fetch });
    const result = await client.listQueryResultsForSubscription({
      subscriptionId: SUBSCRIPTION_ID,
      policyStatesResource: "latest",
      top: 10,
      filter: "IsCompliant eq false",
      orderBy: "Timestamp desc",
      select: "PolicyAssignmentId,ResourceId",
      from: "2019-10-05T18:00:00Z",
      to: "2019-10-06T18:00:00Z",
      apply: "groupby((PolicyAssignmentId))",
    });
    expect(result["@odata.count"]).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`
    );
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$filter")).toBe("IsCompliant eq false");
    expect(url.searchParams.get("$orderby")).toBe("Timestamp desc");
    expect(url.searchParams.get("$select")).toBe("PolicyAssignmentId,ResourceId");
    expect(url.searchParams.get("$from")).toBe("2019-10-05T18:00:00Z");
    expect(url.searchParams.get("$to")).toBe("2019-10-06T18:00:00Z");
    expect(url.searchParams.get("$apply")).toBe("groupby((PolicyAssignmentId))");
  });

  test("management group paths are encoded and summarize uses its own template", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listQueryResultsForManagementGroup({
      managementGroupsNamespace: "Microsoft.Management",
      managementGroupName: "my group",
      policyStatesResource: "default",
    });
    await client.summarizeForManagementGroup({
      managementGroupsNamespace: "Microsoft.Management",
      managementGroupName: "myGroup",
      policyStatesSummaryResource: "latest",
      filter: "PolicyDefinitionAction eq 'deny'",
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/my%20group/providers/Microsoft.PolicyInsights/policyStates/default/queryResults"
    );
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname.endsWith("/policyStates/latest/summarize")).toBe(true);
    expect(second.searchParams.get("$filter")).toBe("PolicyDefinitionAction eq 'deny'");
  });

  test("resource scope keeps the resource id unencoded", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch });
    const resourceId =
      "subscriptions/fff10b27/resourceGroups/myResourceGroup/providers/Microsoft.ClassicCompute/domainNames/myDomainName";
    await client.listQueryResultsForResource({
      resourceId,
      policyStatesResource: "default",
      expand: "policyEvaluationDetails",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/${resourceId}/providers/Microsoft.PolicyInsights/policyStates/default/queryResults`
    );
    expect(url.searchParams.get("$expand")).toBe("policyEvaluationDetails");
  });

  test("triggerEvaluation resolves 202 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202, headers: { Location: "https://example.test/op" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.triggerSubscriptionEvaluation({ subscriptionId: SUBSCRIPTION_ID });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.PolicyInsights/policyStates/latest/triggerEvaluation`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(QUERY_RESULTS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listQueryResultsForResourceGroup({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "myResourceGroup",
        policyStatesResource: "latest",
      })
    ).resolves.toEqual(QUERY_RESULTS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.summarizeForSubscription({
      subscriptionId: SUBSCRIPTION_ID,
      policyStatesSummaryResource: "latest",
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.summarizeForResource({ resourceId: "subscriptions/sub", policyStatesSummaryResource: "latest" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.PolicyInsights/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.listQueryResultsForResource({ resourceId: "", policyStatesResource: "latest" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out a hanging request via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 5 });
    await expect(client.listOperations()).rejects.toThrow("timed out");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.PolicyInsights/operations");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.PolicyInsights/policyStates/queryResults/action" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_states_list_query_results_for_subscription", {
      subscriptionId: SUBSCRIPTION_ID,
      policyStatesResource: "unknown",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("policy_states_list_query_results_for_subscription", {
      subscriptionId: SUBSCRIPTION_ID,
      policyStatesResource: "latest",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler dispatches through the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch });
    const inputs: Record<string, Record<string, unknown>> = {};
    for (const tool of MCP_TOOLS) {
      const shape = tool.inputSchema;
      const base: Record<string, unknown> = {};
      const parsed = shape.safeParse(base);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = String(issue.path[0] ?? "");
          if (field === "managementGroupsNamespace") base[field] = "Microsoft.Management";
          else if (field === "authorizationNamespace") base[field] = "Microsoft.Authorization";
          else if (field === "policyStatesResource") base[field] = "latest";
          else if (field === "policyStatesSummaryResource") base[field] = "latest";
          else if (field === "subscriptionId") base[field] = SUBSCRIPTION_ID;
          else if (field === "resourceGroupName") base[field] = "myResourceGroup";
          else if (field === "managementGroupName") base[field] = "myGroup";
          else if (field === "policyAssignmentName") base[field] = "myPolicyAssignment";
          else if (field === "policyDefinitionName") base[field] = "myDefinition";
          else if (field === "policySetDefinitionName") base[field] = "mySet";
          else if (field === "resourceId") base[field] = "subscriptions/sub/resourceGroups/rg/providers/ns/t/n";
        }
      }
      inputs[tool.name] = base;
    }
    const tools = createMcpTools(client);
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name] ?? {});
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(MCP_TOOLS.length);
    expect(calls.every((call) => call.method !== "GET" || calls.indexOf(call) === 0)).toBe(true);
    expect(calls.every((call) => new URL(call.url).searchParams.get("api-version") === "2019-10-01")).toBe(true);
  });

  test("unknown tools error and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json(QUERY_RESULTS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
    expect(server.name).toBe("apisguru-apis-azure.com-policyinsights-policystates-2019-10-01-swagger");
    expect(server.version).toBe("0.0.1");
  });

  test("trigger tool serialises the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_states_trigger_subscription_evaluation");
    if (!tool) {
      throw new Error("trigger tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
