import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyStatesClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ResourceQueryInput,
  SubscriptionQueryInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const POLICY_STATE = {
  "@odata.context":
    "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyStates/$metadata#latest/$entity",
  isCompliant: false,
  policyAssignmentId: "/subscriptions/sub-1/providers/Microsoft.Authorization/policyAssignments/a1",
  policyDefinitionAction: "audit",
  policyDefinitionId: "/subscriptions/sub-1/providers/Microsoft.Authorization/policyDefinitions/d1",
  resourceGroup: "myrg",
  resourceId: "/subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.Network/publicIPAddresses/ip1",
  resourceType: "/Microsoft.Network/publicIPAddresses",
  subscriptionId: "sub-1",
  timestamp: "2018-02-09T17:48:05Z",
};

const SUMMARY_RESULTS = {
  "@odata.context":
    "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyStates/$metadata#summary",
  "@odata.count": 1,
  value: [
    {
      results: {
        nonCompliantPolicies: 40,
        nonCompliantResources: 619,
        queryResultsUri: "https://management.azure.com/subscriptions/sub-1/queryResults",
      },
      policyAssignments: [],
    },
  ],
};

const METADATA_XML =
  '<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx"><edmx:DataServices /></edmx:Edmx>';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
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
  test("SDK_ENDPOINTS covers all 18 policyStates operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(18);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.PolicyInsights/operations")).toBe(true);
    expect(
      keys.has(
        "GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize"
      )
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
    expect(findTool("policy_states_resource_query_results")?.method).toBe("POST");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyStates");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, encoded dots and CRLF", () => {
    expect(sanitizePathParam("subscriptions/abc/resourceGroups/rg")).toBe("subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("PolicyStatesClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.PolicyInsights/policyStates/queryResults/action" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.PolicyInsights/policyStates/queryResults/action");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.PolicyInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-04-04");
  });

  test("listQueryResultsForSubscription POSTs with OData query options", async () => {
    const mock = makeFetch([jsonResponse({ "@odata.count": 1, value: [POLICY_STATE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listQueryResultsForSubscription({
      subscriptionId: "sub-1",
      policyStatesResource: "latest",
      top: 2,
      filter: "IsCompliant eq false",
      orderBy: "Timestamp desc",
      select: "Timestamp, ResourceId",
      from: "2018-02-05T18:00:00Z",
      to: "2018-02-06T18:00:00Z",
      apply: "groupby((PolicyAssignmentId))",
    });

    expect(result?.value?.[0]?.resourceGroup).toBe("myrg");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults"
    );
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("IsCompliant eq false");
    expect(url.searchParams.get("$orderby")).toBe("Timestamp desc");
    expect(url.searchParams.get("$select")).toBe("Timestamp, ResourceId");
    expect(url.searchParams.get("$from")).toBe("2018-02-05T18:00:00Z");
    expect(url.searchParams.get("$to")).toBe("2018-02-06T18:00:00Z");
    expect(url.searchParams.get("$apply")).toBe("groupby((PolicyAssignmentId))");
  });

  test("summarizeForSubscription defaults to the latest summary resource", async () => {
    const mock = makeFetch([jsonResponse(SUMMARY_RESULTS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.summarizeForSubscription({ subscriptionId: "sub-1", top: 5 });

    expect(result?.value?.[0]?.results?.nonCompliantResources).toBe(619);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyStates/latest/summarize");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("management group query uses the default management namespace", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listQueryResultsForManagementGroup({
      managementGroupName: "myManagementGroup",
      policyStatesResource: "default",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyStates/default/queryResults"
    );
  });

  test("subscription level policy assignment summarize resolves the assignment path", async () => {
    const mock = makeFetch([jsonResponse(SUMMARY_RESULTS)]);
    const client = createClient({ fetch: mock.fetch });
    await client.summarizeForSubscriptionLevelPolicyAssignment({
      subscriptionId: "sub-1",
      policyAssignmentName: "ec8f9645",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyAssignments/ec8f9645/providers/Microsoft.PolicyInsights/policyStates/latest/summarize"
    );
  });

  test("policy definition and policy set definition queries build their scopes", async () => {
    const mock = makeFetch([jsonResponse({ value: [] }), jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listQueryResultsForPolicyDefinition({
      subscriptionId: "sub-1",
      policyDefinitionName: "24813039",
      policyStatesResource: "latest",
    });
    await client.listQueryResultsForPolicySetDefinition({
      subscriptionId: "sub-1",
      authorizationNamespace: "Microsoft.Authorization",
      policySetDefinitionName: "3e3807c1",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyDefinitions/24813039/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults"
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policySetDefinitions/3e3807c1/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults"
    );
  });

  test("resource group level policy assignment uses the lowercase resourcegroups segment", async () => {
    const mock = makeFetch([jsonResponse(SUMMARY_RESULTS)]);
    const client = createClient({ fetch: mock.fetch });
    await client.summarizeForResourceGroupLevelPolicyAssignment({
      subscriptionId: "sub-1",
      resourceGroupName: "myResourceGroup",
      policyAssignmentName: "myPolicyAssignment",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/myResourceGroup/providers/Microsoft.Authorization/policyAssignments/myPolicyAssignment/providers/Microsoft.PolicyInsights/policyStates/latest/summarize"
    );
  });

  test("listQueryResultsForResource encodes the resource id", async () => {
    const mock = makeFetch([jsonResponse({ value: [POLICY_STATE] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listQueryResultsForResource({
      resourceId: "subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.ClassicCompute/domainNames/dn",
      policyStatesResource: "default",
    });

    expect(result?.value?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.ClassicCompute/domainNames/dn/providers/Microsoft.PolicyInsights/policyStates/default/queryResults"
    );
  });

  test("getMetadata returns the raw XML document", async () => {
    const mock = makeFetch([rawResponse(METADATA_XML)]);
    const client = createClient({ fetch: mock.fetch });
    const document = await client.getMetadata({ scope: "subscriptions/sub-1" });

    expect(document).toBe(METADATA_XML);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyStates/$metadata"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [POLICY_STATE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listQueryResultsForSubscription({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listQueryResultsForSubscription({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "BadRequest", message: "invalid" } }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listQueryResultsForSubscription({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });

  test("PolicyStatesClient accepts an explicit apiVersion override", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new PolicyStatesClient({ fetch: mock.fetch, apiVersion: "2018-04-04-preview" });
    await client.listOperations();

    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-04-04-preview");
  });
});

describe("MCP tool handlers", () => {
  test("policy_states_subscription_query_results validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [POLICY_STATE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policy_states_subscription_query_results");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", top: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("policy_states_resource_summarize handler posts to the resource scope", async () => {
    const mock = makeFetch([jsonResponse(SUMMARY_RESULTS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policy_states_resource_summarize");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ resourceId: "subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.KeyVault/vaults/v" });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.KeyVault/vaults/v/providers/Microsoft.PolicyInsights/policyStates/latest/summarize"
    );
  });

  test("policy_states_metadata_get handler returns the metadata document", async () => {
    const mock = makeFetch([rawResponse(METADATA_XML)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policy_states_metadata_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "subscriptions/sub-1" });
    expect(result).toEqual({ metadata: METADATA_XML });
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("policyinsights_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policyinsights_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(await entry.handler({})).toEqual({ value: [{ name: "op" }] });
  });

  test("handlers reject invalid input before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policy_states_resource_query_results");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ resourceId: "" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("SubscriptionQueryInput rejects unknown properties", () => {
    expect(SubscriptionQueryInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("SubscriptionQueryInput rejects an empty subscription id", () => {
    expect(SubscriptionQueryInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("ResourceQueryInput constrains the policyStatesResource enum", () => {
    expect(ResourceQueryInput.safeParse({ resourceId: "r", policyStatesResource: "bogus" }).success).toBe(false);
    expect(ResourceQueryInput.safeParse({ resourceId: "r", policyStatesResource: "latest" }).success).toBe(true);
  });
});
