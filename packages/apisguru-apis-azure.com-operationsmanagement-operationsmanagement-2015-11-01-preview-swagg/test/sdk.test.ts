import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OperationsManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagementConfiguration,
  type Solution,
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

const SOLUTION: Solution = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.OperationsManagement/solutions/solution1",
  location: "East US",
  name: "solution1",
  plan: { name: "name1", product: "product1", promotionCode: "promocode1", publisher: "publisher1" },
  properties: {
    containedResources: ["/subscriptions/sub2/resourceGroups/rg2/providers/provider1/resources/resource1"],
    provisioningState: "Succeeded",
    referencedResources: ["/subscriptions/sub2/resourceGroups/rg2/providers/provider1/resources/resource2"],
    workspaceResourceId:
      "/subscriptions/sub2/resourceGroups/rg2/providers/Microsoft.OperationalInsights/workspaces/ws1",
  },
  type: "Microsoft.OperationsManagement/solutions",
};

const CONFIGURATION: ManagementConfiguration = {
  id: "subscriptions/subid/resourcegroups/rg1/providers/Microsoft.OperationsManagement/ManagementConfigurations/managementConfiguration1",
  location: "East US",
  name: "managementConfiguration1",
  type: "Microsoft.OperationsManagement/ManagementConfigurations",
};

const CONFIGURATION_BODY: ManagementConfiguration = {
  location: "East US",
  properties: {
    parameters: [{ name: "workspaceName", value: "ws1" }],
    parentResourceType: "Microsoft.OperationalInsights/workspaces",
    template: { $schema: "https://schema.management.azure.com/schemas/2015-01-01/deploymentTemplate.json#" },
  },
};

const ASSOCIATION = {
  id: "/subscriptions/subid/resourcegroups/rg1/providers/Microsoft.OperationalInsights/workspaces/ws1/Microsoft.OperationsManagement/ManagementAssociations/managementAssociation1",
  location: "East US",
  name: "managementAssociation1",
  properties: {
    applicationId: "/subscriptions/sub1/resourcegroups/rg1/providers/Microsoft.Appliance/Appliances/appliance1",
  },
  type: "Microsoft.OperationsManagement/ManagementAssociations",
};

const RG = "rg1";
const SUB = "subid";

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("GET /providers/Microsoft.OperationsManagement/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}"
    );
    expect(
      SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0 && endpoint.method === endpoint.method.toUpperCase())
    ).toBe(true);
  });
});

describe("OperationsManagementClient", () => {
  test("operationsList hits the operations path with the preview api-version", async () => {
    const payload = { value: [{ name: "Microsoft.OperationsManagement/solutions/write" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OperationsManagementClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.OperationsManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-11-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscription list operations encode the subscription and scope correctly", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/solutions") ? { value: [SOLUTION] } : { value: [] })
    );
    const client = createClient({ fetch });
    const solutions = await client.solutionsListBySubscription({ subscriptionId: "sub id" });
    expect(solutions.value).toEqual([SOLUTION]);
    await client.managementAssociationsListBySubscription({ subscriptionId: SUB });
    await client.managementConfigurationsListBySubscription({ subscriptionId: SUB });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.OperationsManagement/solutions"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.OperationsManagement/ManagementAssociations"
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.OperationsManagement/ManagementConfigurations"
    );
  });

  test("solutionsListByResourceGroup targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SOLUTION] }));
    const client = new OperationsManagementClient({ fetch });
    const result = await client.solutionsListByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value).toEqual([SOLUTION]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourcegroups/rg1/providers/Microsoft.OperationsManagement/solutions"
    );
  });

  test("managementConfigurationsGet sends the bearer token and returns the configuration", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION));
    const client = new OperationsManagementClient({ fetch, accessToken: "token-value" });
    const result = await client.managementConfigurationsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      managementConfigurationName: "managementConfiguration1",
    });
    expect(result).toEqual(CONFIGURATION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourcegroups/rg1/providers/Microsoft.OperationsManagement/ManagementConfigurations/managementConfiguration1"
    );
  });

  test("managementConfigurationsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION, 200));
    const client = new OperationsManagementClient({ fetch });
    const result = await client.managementConfigurationsCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      managementConfigurationName: "managementConfiguration1",
      body: CONFIGURATION_BODY,
    });
    expect(result).toEqual(CONFIGURATION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONFIGURATION_BODY);
  });

  test("managementConfigurationsDelete issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OperationsManagementClient({ fetch });
    const result = await client.managementConfigurationsDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      managementConfigurationName: "managementConfiguration1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("solutionsGet, solutionsUpdate and solutionsCreateOrUpdate use the solution path", async () => {
    const patched: Solution = { ...SOLUTION, tags: { Dept: "IT" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 2 ? patched : SOLUTION, 200));
    const client = new OperationsManagementClient({ fetch });
    await client.solutionsGet({ subscriptionId: SUB, resourceGroupName: RG, solutionName: "solution1" });
    const updated = await client.solutionsUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      solutionName: "solution1",
      body: { tags: { Dept: "IT" } },
    });
    await client.solutionsCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      solutionName: "solution1",
      body: SOLUTION,
    });
    expect(updated.tags).toEqual({ Dept: "IT" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(
        "/subscriptions/subid/resourcegroups/rg1/providers/Microsoft.OperationsManagement/solutions/solution1"
      );
    }
  });

  test("solutionsDelete returns undefined for an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OperationsManagementClient({ fetch });
    await expect(
      client.solutionsDelete({ subscriptionId: SUB, resourceGroupName: RG, solutionName: "solution1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("managementAssociations operations build the nested parent path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ASSOCIATION) : call === 2 ? json(ASSOCIATION) : new Response(null, { status: 200 })
    );
    const client = new OperationsManagementClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      providerName: "Microsoft.OperationalInsights",
      resourceType: "workspaces",
      resourceName: "ws1",
      managementAssociationName: "managementAssociation1",
    };
    const got = await client.managementAssociationsGet(params);
    const put = await client.managementAssociationsCreateOrUpdate({
      ...params,
      body: { properties: { applicationId: ASSOCIATION.properties.applicationId } },
    });
    await client.managementAssociationsDelete(params);
    expect(got.name).toBe("managementAssociation1");
    expect(put.type).toBe("Microsoft.OperationsManagement/ManagementAssociations");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourcegroups/rg1/providers/Microsoft.OperationalInsights/workspaces/ws1/providers/Microsoft.OperationsManagement/ManagementAssociations/managementAssociation1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SOLUTION)
    );
    const client = new OperationsManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.solutionsGet({ subscriptionId: SUB, resourceGroupName: RG, solutionName: "solution1" })
    ).resolves.toEqual(SOLUTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OperationsManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest", message: "bad" } }, 400));
    const client = new OperationsManagementClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OperationsManagementClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, missing path parameters and CRLF headers", async () => {
    const client = new OperationsManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.OperationsManagement/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.solutionsGet({ subscriptionId: "", resourceGroupName: RG, solutionName: "solution1" })
    ).toThrow("Missing required path parameter");
    const { fetch } = mockFetch(() => json({}));
    const crlf = new OperationsManagementClient({ fetch, accessToken: "bad\r\ntoken" });
    await expect(crlf.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OperationsManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("GET /providers/Microsoft.OperationsManagement/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/ManagementConfigurations/{managementConfigurationName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.OperationsManagement/register/action" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OperationsManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("solutions_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OperationsManagementClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("solutions_create_or_update", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("solutions_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      solutionName: "solution1",
      body: SOLUTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("management_associations_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OperationsManagementClient({ fetch: mockFetch(() => json(ASSOCIATION)).fetch }));
    const ok = await server.callTool("management_associations_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      providerName: "Microsoft.OperationalInsights",
      resourceType: "workspaces",
      resourceName: "ws1",
      managementAssociationName: "managementAssociation1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ASSOCIATION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });

  test("solutions_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OperationsManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "solutions_delete");
    if (!tool) {
      throw new Error("solutions_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      solutionName: "solution1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("management_configurations_create_or_update forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION));
    const tools = createMcpTools(new OperationsManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "management_configurations_create_or_update");
    if (!tool) {
      throw new Error("management_configurations_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      managementConfigurationName: "managementConfiguration1",
      body: CONFIGURATION_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONFIGURATION_BODY);
    const rejected = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: "bad group!",
      managementConfigurationName: "managementConfiguration1",
      body: CONFIGURATION_BODY,
    });
    expect(rejected.isError).toBe(true);
  });
});
