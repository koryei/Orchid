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
const RESOURCE_GROUP = "rg1";
const RESOURCE_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1`;

const sampleResults: PolicyStatesQueryResults = {
  "@odata.context": "https://management.azure.com/subscriptions/sub/providers/Microsoft.PolicyInsights/policyStates/$metadata#latest",
  "@odata.count": 1,
  value: [
    {
      isCompliant: false,
      policyAssignmentId: "/providers/Microsoft.Authorization/policyAssignments/a1",
      policyDefinitionAction: "audit",
      resourceId: RESOURCE_ID,
      subscriptionId: SUBSCRIPTION,
      timestamp: "2018-02-09T17:41:47Z",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.PolicyInsights/operations",
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      "GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicyStatesClient", () => {
  test("listOperations targets the management host with api-version and auth", async () => {
    const payload = { "@odata.count": 1, value: [{ name: "Microsoft.PolicyInsights/policyStates/queryResults/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyStatesClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.PolicyInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-10-17-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listQueryResultsForSubscription posts and forwards every OData option", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResults));
    const client = createClient({ fetch });
    const result = await client.listQueryResultsForSubscription("latest", SUBSCRIPTION, {
      top: 2,
      orderBy: "Timestamp desc",
      select: "Timestamp, ResourceId",
      from: "2018-02-05T18:00:00Z",
      to: "2018-02-06T18:00:00Z",
      filter: "IsCompliant eq false",
      apply: "groupby((PolicyAssignmentId))",
    });
    expect(result).toEqual(sampleResults);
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
    expect(url.searchParams.get("api-version")).toBe("2017-10-17-preview");
  });

  test("management group and resource group scopes build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResults));
    const client = new PolicyStatesClient({ fetch });
    await client.listQueryResultsForManagementGroup("Microsoft.Management", "myManagementGroup", "latest");
    await client.listQueryResultsForResourceGroup("default", SUBSCRIPTION, RESOURCE_GROUP);

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.PolicyInsights/policyStates/default/queryResults`
    );
  });

  test("listQueryResultsForResource keeps resourceId as a multi-segment path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResults));
    const client = createClient({ fetch });
    await client.listQueryResultsForResource(RESOURCE_ID, "default", { filter: "IsCompliant eq false" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${RESOURCE_ID}/providers/Microsoft.PolicyInsights/policyStates/default/queryResults`
    );
  });

  test("getMetadata requests XML and returns the raw document", async () => {
    const xml = '<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx" />';
    const { fetch, calls } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new PolicyStatesClient({ fetch });
    const metadata = await client.getMetadata(`subscriptions/${SUBSCRIPTION}`);
    expect(metadata).toBe(xml);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/policyStates/$metadata`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleResults)
    );
    const client = new PolicyStatesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQueryResultsForSubscription("latest", SUBSCRIPTION)).resolves.toEqual(sampleResults);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const failing = new PolicyStatesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listQueryResultsForSubscription("latest", SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF header injection and cross-origin base URLs", async () => {
    const traversal = new PolicyStatesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listQueryResultsForResource("/subscriptions/../secrets", "latest")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const injected = new PolicyStatesClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "abc\r\nX-Evil: 1",
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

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

  test("policy states tool forwards query options to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResults));
    const server = createMcpServer(new PolicyStatesClient({ fetch }));
    const result = await server.callTool("policy_states_list_query_results_for_subscription", {
      subscriptionId: SUBSCRIPTION,
      policyStatesResource: "latest",
      top: 5,
      filter: "IsCompliant eq false",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("IsCompliant eq false");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleResults);
  });

  test("metadata tool returns the XML document and invalid input is rejected", async () => {
    const xml = "<edmx:Edmx />";
    const { fetch } = mockFetch(() => new Response(xml, { status: 200 }));
    const server = createMcpServer(new PolicyStatesClient({ fetch }));
    const ok = await server.callTool("policy_states_get_metadata", { scope: `subscriptions/${SUBSCRIPTION}` });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(xml);

    const invalid = await server.callTool("policy_states_get_metadata", { scope: "" });
    expect(invalid.isError).toBe(true);
  });

  test("HTTP failures surface as tool errors and unknown tools fail", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new PolicyStatesClient({ fetch }));
    const failure = await server.callTool("policy_states_list_query_results_for_resource", {
      resourceId: RESOURCE_ID,
      policyStatesResource: "default",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
