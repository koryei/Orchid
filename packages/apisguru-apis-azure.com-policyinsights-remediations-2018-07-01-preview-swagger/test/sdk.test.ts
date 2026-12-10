import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RemediationsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Remediation,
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
const RESOURCE_ID = `subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts/stor1`;
const MANAGEMENT_GROUP = "financeMg";
const REMEDIATION = "storageRemediation";

const remediationPayload: Remediation = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/microsoft.policyinsights/remediations/${REMEDIATION}`,
  name: REMEDIATION,
  type: "Microsoft.PolicyInsights/remediations",
  properties: {
    policyAssignmentId: "/providers/microsoft.authorization/policyassignments/abc",
    provisioningState: "Succeeded",
    createdOn: "2018-09-13T21:51:09.075918Z",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations",
      "DELETE /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "GET /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "PUT /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
      "GET /{resourceId}/providers/Microsoft.PolicyInsights/remediations",
      "DELETE /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "GET /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "PUT /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
      "POST /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RemediationsClient", () => {
  test("listForSubscription targets the management host with api-version and query options", async () => {
    const payload = { value: [remediationPayload], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RemediationsClient({ fetch, token: "secret-token" });
    const result = await client.listForSubscription(SUBSCRIPTION, { top: 1, filter: "PolicyAssignmentId eq 'a'" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/remediations`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01-preview");
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("$filter")).toBe("PolicyAssignmentId eq 'a'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("management group list uses the Microsoft.Management namespace segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listForManagementGroup(MANAGEMENT_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Management/managementGroups/${MANAGEMENT_GROUP}/providers/Microsoft.PolicyInsights/remediations`
    );
  });

  test("createOrUpdateAtSubscription sends a JSON body and getAtSubscription decodes it", async () => {
    const { fetch, calls } = mockFetch(() => json(remediationPayload));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateAtSubscription(SUBSCRIPTION, REMEDIATION, {
      properties: { policyAssignmentId: "/providers/x" },
    });
    expect(created).toEqual(remediationPayload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { policyAssignmentId: "/providers/x" } });

    await client.getAtSubscription(SUBSCRIPTION, REMEDIATION);
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/remediations/${REMEDIATION}`
    );
  });

  test("resource group and resource scoped paths are filled correctly", async () => {
    const { fetch, calls } = mockFetch(() => json(remediationPayload));
    const client = createClient({ fetch });

    await client.getAtResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, REMEDIATION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.PolicyInsights/remediations/${REMEDIATION}`
    );

    await client.getAtResource(RESOURCE_ID, REMEDIATION);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/${RESOURCE_ID}/providers/Microsoft.PolicyInsights/remediations/${REMEDIATION}`
    );
  });

  test("cancel and listDeployments use POST with the documented paths", async () => {
    const deployments = { value: [{ deploymentId: "d1", status: "Succeeded" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(remediationPayload) : json(deployments)
    );
    const client = createClient({ fetch });

    const canceled = await client.cancelAtSubscription(SUBSCRIPTION, REMEDIATION);
    expect(canceled).toEqual(remediationPayload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.PolicyInsights/remediations/${REMEDIATION}/cancel`
    );

    const list = await client.listDeploymentsAtResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, REMEDIATION, { top: 2 });
    expect(list).toEqual(deployments);
    expect(calls[1]?.method).toBe("POST");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.PolicyInsights/remediations/${REMEDIATION}/listDeployments`
    );
    expect(url.searchParams.get("$top")).toBe("2");
  });

  test("delete operations resolve to undefined on 204 and to the payload on 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json(remediationPayload)
    );
    const client = createClient({ fetch });
    await expect(client.deleteAtSubscription(SUBSCRIPTION, REMEDIATION)).resolves.toBeUndefined();
    await expect(client.deleteAtManagementGroup(MANAGEMENT_GROUP, REMEDIATION)).resolves.toEqual(remediationPayload);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Management/managementGroups/${MANAGEMENT_GROUP}/providers/Microsoft.PolicyInsights/remediations/${REMEDIATION}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new RemediationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listForResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { message: "down" } }, 503));
    const failing = new RemediationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listForResource(RESOURCE_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported protocols", async () => {
    const traversal = new RemediationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAtResource("subscriptions/../secrets", REMEDIATION)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getAtResourceGroup(SUBSCRIPTION, "..", REMEDIATION)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getAtSubscription(SUBSCRIPTION, "")).rejects.toThrow("Missing path parameter");

    const malformed = new RemediationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getAtSubscription(SUBSCRIPTION, REMEDIATION)).rejects.toThrow("Malformed JSON response");

    expect(() => new RemediationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("remediations_list_for_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [remediationPayload] }));
    const tools = createMcpTools(new RemediationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "remediations_list_for_subscription");
    if (!tool) {
      throw new Error("remediations_list_for_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ value: [remediationPayload] });
  });

  test("remediations_get_at_resource validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new RemediationsClient({ fetch }));
    const invalid = await server.callTool("remediations_get_at_resource", { resourceId: "", remediationName: "r" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("remediations_get_at_resource", {
      resourceId: RESOURCE_ID,
      remediationName: REMEDIATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("remediations_create_or_update_at_resource forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(remediationPayload));
    const server = createMcpServer(new RemediationsClient({ fetch }));
    const result = await server.callTool("remediations_create_or_update_at_resource", {
      resourceId: RESOURCE_ID,
      remediationName: REMEDIATION,
      body: { properties: { policyAssignmentId: "/providers/x", filters: { locations: ["eastus"] } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { policyAssignmentId: "/providers/x", filters: { locations: ["eastus"] } },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });
});
