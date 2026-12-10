import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyEventsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, MetadataInput, SubscriptionQueryInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const EVENT = {
  "@odata.context":
    "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyEvents/$metadata#default/$entity",
  isCompliant: false,
  policyAssignmentId: "/subscriptions/sub-1/providers/Microsoft.Authorization/policyAssignments/a1",
  policyDefinitionAction: "audit",
  policyDefinitionId: "/providers/Microsoft.Authorization/policyDefinitions/d1",
  resourceGroup: "myrg",
  resourceId: "/subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.Compute/virtualMachines/vm1",
  subscriptionId: "sub-1",
  timestamp: "2018-02-07T22:19:18.8896095Z",
};

const METADATA_XML =
  '<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx"></edmx:Edmx>';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function xmlResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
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
  test("SDK_ENDPOINTS covers all 9 policy events operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(
      keys.has(
        "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
      )
    ).toBe(true);
    expect(keys.has("GET /{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata")).toBe(true);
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
    expect(findTool("policy_events_subscription_query")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{r}/queryResults", {
        subscriptionId: "sub-1",
        r: "default",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("PolicyEventsClient", () => {
  test("management group query posts with api-version and OData options", async () => {
    const mock = makeFetch([jsonResponse({ "@odata.count": 1, value: [EVENT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listQueryResultsForManagementGroup({
      managementGroupName: "myManagementGroup",
      policyEventsResource: "default",
      top: 5,
      filter: "PolicyDefinitionAction eq 'deny'",
      apply: "aggregate($count as NumDenyEvents)",
    });

    expect(result?.value?.[0]?.policyDefinitionAction).toBe("audit");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-12-12-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("PolicyDefinitionAction eq 'deny'");
    expect(url.searchParams.get("$apply")).toBe("aggregate($count as NumDenyEvents)");
  });

  test("subscription query forwards orderBy, select, from and to", async () => {
    const mock = makeFetch([jsonResponse({ value: [EVENT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listQueryResultsForSubscription({
      subscriptionId: "sub-1",
      policyEventsResource: "default",
      orderBy: "Timestamp desc",
      select: "Timestamp, ResourceId",
      from: "2018-02-05T18:00:00Z",
      to: "2018-02-06T18:00:00Z",
    });

    expect(result?.value?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults");
    expect(url.searchParams.get("$orderby")).toBe("Timestamp desc");
    expect(url.searchParams.get("$select")).toBe("Timestamp, ResourceId");
    expect(url.searchParams.get("$from")).toBe("2018-02-05T18:00:00Z");
    expect(url.searchParams.get("$to")).toBe("2018-02-06T18:00:00Z");
  });

  test("subscription level policy assignment query uses the authorization namespace", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listQueryResultsForSubscriptionLevelPolicyAssignment({
      subscriptionId: "sub-1",
      policyAssignmentName: "assignment-1",
      policyEventsResource: "default",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyAssignments/assignment-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });

  test("policy definition query hits the policyDefinitions path", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listQueryResultsForPolicyDefinition({
      subscriptionId: "sub-1",
      policyDefinitionName: "definition-1",
      policyEventsResource: "default",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyDefinitions/definition-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });

  test("policy set definition query hits the policySetDefinitions path", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listQueryResultsForPolicySetDefinition({
      subscriptionId: "sub-1",
      policySetDefinitionName: "set-1",
      policyEventsResource: "default",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policySetDefinitions/set-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });

  test("resource group query keeps the camel-cased resourceGroups segment", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listQueryResultsForResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "myrg",
      policyEventsResource: "default",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });

  test("resource group level policy assignment query keeps the lowercase resourcegroups segment", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listQueryResultsForResourceGroupLevelPolicyAssignment({
      subscriptionId: "sub-1",
      resourceGroupName: "myrg",
      policyAssignmentName: "assignment-1",
      policyEventsResource: "default",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/myrg/providers/Microsoft.Authorization/policyAssignments/assignment-1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });

  test("resource query encodes the resourceId segments", async () => {
    const mock = makeFetch([jsonResponse({ value: [EVENT] })]);
    const client = new PolicyEventsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listQueryResultsForResource({
      resourceId: "/subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.Compute/virtualMachines/vm1",
      policyEventsResource: "default",
    });

    expect(result?.value?.[0]?.resourceGroup).toBe("myrg");
    const call = mock.calls[0];
    expect(call?.url).toStartWith("https://example.test/subscriptions/sub-1/");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.Compute/virtualMachines/vm1/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });

  test("metadata query returns the raw XML document", async () => {
    const mock = makeFetch([xmlResponse(METADATA_XML)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getMetadata({ scope: "subscriptions/sub-1" });

    expect(result).toBe(METADATA_XML);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.PolicyInsights/policyEvents/$metadata");
    expect(url.searchParams.get("api-version")).toBe("2017-12-12-preview");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listQueryResultsForSubscription({
      subscriptionId: "sub-1",
      policyEventsResource: "default",
    });

    expect(result?.value).toEqual([]);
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
      client.listQueryResultsForSubscription({ subscriptionId: "sub-1", policyEventsResource: "default" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("retries a 502 then returns the successful payload", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad gateway" }, 502), jsonResponse({ value: [EVENT] })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listQueryResultsForResource({
      resourceId: "subscriptions/sub-1",
      policyEventsResource: "default",
    });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listQueryResultsForSubscription({ subscriptionId: "sub-1", policyEventsResource: "default" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listQueryResultsForSubscription({ subscriptionId: "sub-1", policyEventsResource: "default" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listQueryResultsForSubscription({ subscriptionId: "", policyEventsResource: "default" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(
      client.listQueryResultsForSubscription({ subscriptionId: "sub-1", policyEventsResource: "default" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.listQueryResultsForSubscription({ subscriptionId: "sub-1", policyEventsResource: "default" })
    ).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("policy_events_subscription_query handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [EVENT] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policy_events_subscription_query");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      policyEventsResource: "default",
      top: 2,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("2");
  });

  test("policy_events_resource_group_query handler posts to the resource group path", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policy_events_resource_group_query");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "myrg", policyEventsResource: "default" });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain("/resourceGroups/myrg/");
  });

  test("policy_events_metadata handler returns the XML wrapper", async () => {
    const mock = makeFetch([xmlResponse(METADATA_XML)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policy_events_metadata");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "subscriptions/sub-1" });
    expect(result).toEqual({ metadata: METADATA_XML });
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("policy_events_resource_query handler forwards the resourceId", async () => {
    const mock = makeFetch([jsonResponse({ value: [EVENT] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "policy_events_resource_query");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      resourceId: "/subscriptions/sub-1/resourceGroups/myrg",
      policyEventsResource: "default",
    });
    expect(result).toBeDefined();
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/myrg/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults"
    );
  });
});

describe("Zod schemas", () => {
  test("SubscriptionQueryInput rejects unknown properties", () => {
    expect(
      SubscriptionQueryInput.safeParse({ subscriptionId: "s", policyEventsResource: "default", unexpected: true })
        .success
    ).toBe(false);
  });

  test("SubscriptionQueryInput rejects an empty subscription id and a non-default resource", () => {
    expect(SubscriptionQueryInput.safeParse({ subscriptionId: "", policyEventsResource: "default" }).success).toBe(
      false
    );
    expect(SubscriptionQueryInput.safeParse({ subscriptionId: "s", policyEventsResource: "other" }).success).toBe(
      false
    );
  });

  test("MetadataInput requires a scope", () => {
    expect(MetadataInput.safeParse({}).success).toBe(false);
    expect(MetadataInput.safeParse({ scope: "subscriptions/sub-1" }).success).toBe(true);
  });
});
