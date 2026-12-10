import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyTrackedResourcesQueryResults,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const QUERY_RESULTS: PolicyTrackedResourcesQueryResults = {
  value: [
    {
      createdBy: {
        deploymentId: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Resources/deployments/dep",
        deploymentTime: "2018-03-09T00:00:00Z",
        policyDetails: {
          policyAssignmentId:
            "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Authorization/policyAssignments/createdBy",
          policyAssignmentScope: "/subscriptions/sub/",
          policyDefinitionId:
            "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Authorization/policyDefinitions/definition",
        },
      },
      lastUpdateUtc: "2018-08-09T20:40:17.3585243Z",
      policyDetails: {
        policyAssignmentDisplayName: "My Policy Assignment 1 Display name",
        policyAssignmentId:
          "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Authorization/policyAssignments/assignment1",
        policyDefinitionReferenceId: "123ABC",
      },
      trackedResourceId:
        "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Example/exampleResourceType/example1",
    },
  ],
  nextLink: "https://management.azure.com/next?page=2",
};

const RESOURCE_ID =
  "subscriptions/fff8dfdb-fff3-fff0-fff4-fffdcbe6b2ef/resourceGroups/myResourceGroup/providers/Microsoft.Example/exampleResourceType/myResource";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults",
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listQueryResultsForManagementGroup posts to the management group path", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listQueryResultsForManagementGroup({
      managementGroupsNamespace: "Microsoft.Management",
      managementGroupName: "myManagementGroup",
      top: 1,
      filter: "PolicyAssignmentId eq 'abc'",
    });
    expect(result).toEqual(QUERY_RESULTS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/myManagementGroup/providers/Microsoft.PolicyInsights/policyTrackedResources/default/queryResults"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-01-preview");
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("$filter")).toBe("PolicyAssignmentId eq 'abc'");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listQueryResultsForSubscription encodes path params and omits empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const result = await client.listQueryResultsForSubscription({ subscriptionId: "sub id" });
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.PolicyInsights/policyTrackedResources/default/queryResults"
    );
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.searchParams.has("$filter")).toBe(false);
  });

  test("listQueryResultsForResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch });
    await client.listQueryResultsForResourceGroup({
      subscriptionId: "fffedd8f-ffff-fffd-fffd-fffed2f84852",
      resourceGroupName: "myResourceGroup",
      apiVersion: "2018-07-01-preview",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/fffedd8f-ffff-fffd-fffd-fffed2f84852/resourceGroups/myResourceGroup/providers/Microsoft.PolicyInsights/policyTrackedResources/default/queryResults"
    );
  });

  test("listQueryResultsForResource keeps the resource id unencoded", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch });
    await client.listQueryResultsForResource({ resourceId: RESOURCE_ID });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${RESOURCE_ID}/providers/Microsoft.PolicyInsights/policyTrackedResources/default/queryResults`
    );
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(QUERY_RESULTS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listQueryResultsForSubscription({ subscriptionId: "sub" })
    ).resolves.toEqual(QUERY_RESULTS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listQueryResultsForSubscription({ subscriptionId: "sub" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listQueryResultsForResource({ resourceId: RESOURCE_ID })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQueryResultsForSubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.PolicyInsights/operations")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() => safe.listQueryResultsForSubscription({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => safe.listQueryResultsForResource({ resourceId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listQueryResultsForSubscription({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults"
    );
    expect(keys).toContain(
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("management group handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(QUERY_RESULTS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "policy_tracked_resources_list_query_results_for_management_group"
    );
    if (!tool) {
      throw new Error("management group tool missing");
    }
    const result = await tool.handler({
      managementGroupsNamespace: "Microsoft.Management",
      managementGroupName: "mg",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(QUERY_RESULTS));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_tracked_resources_list_query_results_for_subscription", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("policy_tracked_resources_list_query_results_for_subscription", {
      subscriptionId: "sub",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rejects a management group namespace outside the enum", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULTS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool(
      "policy_tracked_resources_list_query_results_for_management_group",
      { managementGroupsNamespace: "Microsoft.Other", managementGroupName: "mg" }
    );
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("resource group handler returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(QUERY_RESULTS)).fetch }));
    const ok = await server.callTool(
      "policy_tracked_resources_list_query_results_for_resource_group",
      { subscriptionId: "sub", resourceGroupName: "rg", top: 5 }
    );
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(QUERY_RESULTS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("resource handler serializes an empty 204 result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "policy_tracked_resources_list_query_results_for_resource"
    );
    if (!tool) {
      throw new Error("resource tool missing");
    }
    const result = await tool.handler({ resourceId: RESOURCE_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
