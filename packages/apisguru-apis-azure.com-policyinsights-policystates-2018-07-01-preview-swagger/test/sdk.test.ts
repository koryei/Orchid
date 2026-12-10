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

const SUB = "00000000-0000-0000-0000-000000000000";
const RESOURCE_ID = `subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.KeyVault/vaults/vault1`;
const RESOURCE_PREFIX = `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.KeyVault/vaults/vault1`;
const AUTH = "Microsoft.Authorization";
const MGMT = "Microsoft.Management";

describe("SDK endpoint manifest", () => {
  test("covers all 18 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata"
    );
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.PolicyInsights/policyStates/queryResults/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.PolicyInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listQueryResultsForSubscription POSTs and forwards OData query options", async () => {
    const payload: PolicyStatesQueryResults = { "@odata.count": 1, value: [{ isCompliant: false }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: SUB });
    await expect(
      client.listQueryResultsForSubscription("latest", {
        top: 5,
        filter: "IsCompliant eq false",
        orderBy: "Timestamp desc",
        select: "Timestamp, ResourceId",
        from: "2018-02-05T18:00:00Z",
        to: "2018-02-06T18:00:00Z",
        apply: "groupby((PolicyAssignmentId))",
        expand: "policyEvaluationDetails",
      })
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`
    );
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("IsCompliant eq false");
    expect(url.searchParams.get("$orderby")).toBe("Timestamp desc");
    expect(url.searchParams.get("$select")).toBe("Timestamp, ResourceId");
    expect(url.searchParams.get("$from")).toBe("2018-02-05T18:00:00Z");
    expect(url.searchParams.get("$to")).toBe("2018-02-06T18:00:00Z");
    expect(url.searchParams.get("$apply")).toBe("groupby((PolicyAssignmentId))");
    expect(url.searchParams.get("$expand")).toBe("policyEvaluationDetails");
  });

  test("management group and summary paths keep their exact casing", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listQueryResultsForManagementGroup(MGMT, "myManagementGroup", "default", { top: 2 });
    await client.summarizeForManagementGroup(MGMT, "myManagementGroup", "latest", {
      filter: "PolicyDefinitionAction eq 'deny'",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/${MGMT}/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyStates/default/queryResults`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/providers/${MGMT}/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyStates/latest/summarize`
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$filter")).toBe("PolicyDefinitionAction eq 'deny'");
  });

  test("policy assignment helpers address resource group scoped paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listQueryResultsForResourceGroupLevelPolicyAssignment("rg1", AUTH, "assignment1", "latest");
    await client.summarizeForResourceGroupLevelPolicyAssignment("rg1", AUTH, "assignment1", "latest", { top: 1 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/rg1/providers/${AUTH}/policyAssignments/assignment1/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/rg1/providers/${AUTH}/policyAssignments/assignment1/providers/Microsoft.PolicyInsights/policyStates/latest/summarize`
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("resource scoped helpers keep the resource id slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listQueryResultsForResource(RESOURCE_ID, "default");
    await client.summarizeForResource(RESOURCE_ID, "latest");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${RESOURCE_PREFIX}/providers/Microsoft.PolicyInsights/policyStates/default/queryResults`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${RESOURCE_PREFIX}/providers/Microsoft.PolicyInsights/policyStates/latest/summarize`
    );
  });

  test("getMetadata returns the raw OData XML document", async () => {
    const xml = '<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx"></edmx:Edmx>';
    const { fetch, calls } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getMetadata(`subscriptions/${SUB}`)).resolves.toBe(xml);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.PolicyInsights/policyStates/$metadata`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml, text/xml");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe path parameters and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.PolicyInsights/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listQueryResultsForSubscription("latest")).toThrow("subscriptionId");
    expect(() => client.listQueryResultsForManagementGroup(MGMT, "../../etc/passwd", "latest")).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.listQueryResultsForResourceGroup("rg\r\nX-Injected: 1", "latest", {}, SUB)).toThrow(
      "Invalid CRLF sequence in path parameter"
    );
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

  test("policy_states_get_metadata handler executes the SDK call", async () => {
    const xml = "<edmx:Edmx />";
    const { fetch, calls } = mockFetch(() => new Response(xml, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_states_get_metadata");
    if (!tool) {
      throw new Error("policy_states_get_metadata tool missing");
    }
    const result = await tool.handler({ scope: `subscriptions/${SUB}` });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(xml);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.PolicyInsights/policyStates/$metadata`
    );
  });

  test("policy_states_list_query_results_for_subscription validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("policy_states_list_query_results_for_subscription", {
      policyStatesResource: "bogus",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("policy_states_list_query_results_for_subscription", {
      policyStatesResource: "latest",
      top: 3,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("policy_states_summarize_for_resource_group returns the JSON payload", async () => {
    const payload = { "@odata.count": 1, value: [{ results: { nonCompliantResources: 7 } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("policy_states_summarize_for_resource_group", {
      resourceGroupName: "rg1",
      policyStatesSummaryResource: "latest",
      filter: "IsCompliant eq false",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.PolicyInsights/policyStates/latest/summarize`
    );
    expect(url.searchParams.get("$filter")).toBe("IsCompliant eq false");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
