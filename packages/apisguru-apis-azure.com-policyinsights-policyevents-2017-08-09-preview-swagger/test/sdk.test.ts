import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyEventsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyEventsQueryResults,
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
const MANAGEMENT_GROUP = "myManagementGroup";
const RESOURCE_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts/sa1`;

const SAMPLE: PolicyEventsQueryResults = {
  value: [
    {
      columns: { Timestamp: { dataType: "DateTime", name: "Timestamp", ordinal: 1 } },
      metadata: { generatedQuery: "" },
      rows: [["2018-02-05T22:54:39.8128521Z"]],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
  });
});

describe("PolicyEventsClient", () => {
  test("management group query targets the management host with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new PolicyEventsClient({ fetch, token: "secret-token" });
    const result = await client.listQueryResultsForManagementGroup(MANAGEMENT_GROUP, {
      top: 5,
      filter: "PolicyDefinitionAction eq 'deny'",
    });
    expect(result).toEqual(SAMPLE);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Management/managementGroups/${MANAGEMENT_GROUP}/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-08-09-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("PolicyDefinitionAction eq 'deny'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("subscription query forwards every OData option", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listQueryResultsForSubscription(SUBSCRIPTION, {
      top: 2,
      orderBy: "Timestamp desc",
      select: "Timestamp, ResourceId",
      from: "2018-02-05T18:00:00Z",
      to: "2018-02-06T18:00:00Z",
      filter: "PolicyDefinitionAction eq 'audit'",
      apply: "groupby((PolicyAssignmentId), aggregate($count as NumEvents))",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults`
    );
    expect(url.searchParams.get("$orderby")).toBe("Timestamp desc");
    expect(url.searchParams.get("$select")).toBe("Timestamp, ResourceId");
    expect(url.searchParams.get("$from")).toBe("2018-02-05T18:00:00Z");
    expect(url.searchParams.get("$to")).toBe("2018-02-06T18:00:00Z");
    expect(url.searchParams.get("$apply")).toBe(
      "groupby((PolicyAssignmentId), aggregate($count as NumEvents))"
    );
  });

  test("resource group query encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new PolicyEventsClient({ fetch });
    const result = await client.listQueryResultsForResourceGroup(SUBSCRIPTION, "rg with space");
    expect(result).toEqual(SAMPLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults`
    );
  });

  test("resource query keeps resourceId as a multi-segment path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch });
    await client.listQueryResultsForResource(RESOURCE_ID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${RESOURCE_ID}/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new PolicyEventsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQueryResultsForSubscription(SUBSCRIPTION)).resolves.toEqual(SAMPLE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Failed", message: "down" } }, 503));
    const failing = new PolicyEventsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listQueryResultsForSubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Failed", message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PolicyEventsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listQueryResultsForResource("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyEventsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listQueryResultsForSubscription(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new PolicyEventsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const client = new PolicyEventsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listQueryResultsForSubscription("")).rejects.toThrow(
      "Missing path parameter: subscriptionId"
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

  test("subscription tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new PolicyEventsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_events_query_subscription");
    if (!tool) {
      throw new Error("policy_events_query_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("resource tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new PolicyEventsClient({ fetch }));
    const invalid = await server.callTool("policy_events_query_resource", { resourceId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_events_query_resource", { resourceId: RESOURCE_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("management group and resource group tools route correctly and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const server = createMcpServer(new PolicyEventsClient({ fetch }));

    const mg = await server.callTool("policy_events_query_management_group", {
      managementGroupName: MANAGEMENT_GROUP,
    });
    expect(mg.isError).toBeUndefined();
    expect(
      new URL(calls[0]?.url ?? "").pathname.startsWith("/providers/Microsoft.Management/managementGroups/")
    ).toBe(true);

    const rg = await server.callTool("policy_events_query_resource_group", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(rg.isError).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.PolicyInsights/policyEvents/default/queryResults`
    );

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
