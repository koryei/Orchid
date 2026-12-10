import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourcesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ResourceGroup,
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
const RESOURCE_GROUP = "rg-orchid";
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;
const POLICY_ASSIGNMENT_ID = `${SCOPE}/providers/Microsoft.Authorization/policyAssignments/pa-1`;

describe("SDK endpoint manifest", () => {
  test("covers all 47 OpenAPI operations exactly once with operation ids", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(47);
    expect(new Set(keys).size).toBe(47);
    expect(keys).toContain("POST /providers/Microsoft.Resources/calculateTemplateHash");
    expect(keys).toContain("HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}");
    expect(keys).toContain("PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/"
    );
    expect(keys).toContain(
      "PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ResourcesClient", () => {
  test("listResourceGroups targets the management host with api-version and decodes JSON", async () => {
    const payload = { nextLink: "next", value: [{ location: "westus", name: RESOURCE_GROUP }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ResourcesClient({ fetch, token: "secret-token" });
    const result = await client.listResourceGroups(SUBSCRIPTION, { filter: "tagName eq 'env'", top: 5 });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/resourcegroups`);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(url.searchParams.get("$filter")).toBe("tagName eq 'env'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateResourceGroup sends a JSON body and returns the resource group", async () => {
    const body: ResourceGroup = { location: "westus", name: RESOURCE_GROUP };
    const created = { ...body, id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}` };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    await expect(client.createOrUpdateResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, body)).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}`
    );
  });

  test("getResource keeps multi-segment parentResourcePath and resourceType", async () => {
    const payload = { id: "res-1", location: "westus" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getResource(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      "Microsoft.Compute",
      "virtualMachines/vm1",
      "extensions",
      "ext1"
    );
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1/extensions/ext1`
    );
  });

  test("checkResourceGroupExistence maps HEAD 204 to true", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.checkResourceGroupExistence(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toBe(true);
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("calculateTemplateHash posts the template and returns the hash result", async () => {
    const template = { $schema: "https://schema.management.azure.com/schemas/deploymentTemplate.json#" };
    const payload = { minifiedTemplate: "{}", templateHash: "695440707931307747" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.calculateTemplateHash(template)).resolves.toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(template);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const groups = { nextLink: "n", value: [{ location: "westus" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(groups)
    );
    const client = new ResourcesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listResourceGroups(SUBSCRIPTION)).resolves.toEqual(groups);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ResourcesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listProviders(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ResourcesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicyAssignmentById("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ResourcesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listTags(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ResourcesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("policy assignment create by id preserves the fully qualified id path", async () => {
    const body = { properties: { displayName: "deny-public-ip", scope: SCOPE } };
    const { fetch, calls } = mockFetch(() => json({ name: "pa-1" }, 201));
    const client = createClient({ fetch });
    await expect(client.createPolicyAssignmentById(POLICY_ASSIGNMENT_ID, body)).resolves.toEqual({ name: "pa-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POLICY_ASSIGNMENT_ID);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tags_list handler executes the SDK call and serialises the result", async () => {
    const payload = { nextLink: "n", value: [{ tagName: "env" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ResourcesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tags_list");
    if (!tool) {
      throw new Error("tags_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("resource_groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ResourcesClient({ fetch }));
    const invalid = await server.callTool("resource_groups_get", { subscriptionId: "", resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("resource_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("resource_groups_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus" }, 201));
    const server = createMcpServer(new ResourcesClient({ fetch }));
    const result = await server.callTool("resource_groups_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      body: { location: "westus", name: RESOURCE_GROUP },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", name: RESOURCE_GROUP });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(47);
  });
});
