import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceManagementClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const RESOURCE_GROUP = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1",
  name: "rg-1",
  type: "Microsoft.Resources/resourceGroups",
  location: "westus",
  properties: { provisioningState: "Succeeded" },
  tags: { env: "test" },
};

const DEPLOYMENT = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Resources/deployments/dep-1",
  name: "dep-1",
  properties: { mode: "Incremental", provisioningState: "Accepted" },
};

const GENERIC_RESOURCE = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/virtualMachines/vm-1",
  name: "vm-1",
  type: "Microsoft.Compute/virtualMachines",
  location: "westus",
  properties: {},
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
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
  test("SDK_ENDPOINTS covers all 41 resource management operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(41);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(41);
    expect(keys.has("POST /providers/Microsoft.Resources/calculateTemplateHash")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/resourcegroups")).toBe(true);
    expect(keys.has("HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}")).toBe(true);
    expect(keys.has("PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/"
      )
    ).toBe(true);
    expect(keys.has("DELETE /{resourceId}")).toBe(true);
    expect(keys.has("PUT /{resourceId}")).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const entry of MCP_TOOLS) {
      expect(sdkKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("resource_groups_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
      })
    ).toBe("/subscriptions/sub-1/resourcegroups/rg-1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ResourceManagementClient", () => {
  test("listResourceGroups calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [RESOURCE_GROUP], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("rg-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourcegroups");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("createOrUpdateResourceGroup PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(RESOURCE_GROUP)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      body: { location: "westus", tags: { env: "test" } },
    });

    expect(result?.location).toBe("westus");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ location: "westus", tags: { env: "test" } }));
  });

  test("checkResourceGroupExistence returns false on 404 for HEAD", async () => {
    const mock = makeFetch([emptyResponse(404)]);
    const client = createClient({ fetch: mock.fetch });
    const exists = await client.checkResourceGroupExistence({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(exists).toBe(false);
    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(mock.calls.length).toBe(1);
  });

  test("checkResourceGroupExistence returns true on 204 for HEAD", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const exists = await client.checkResourceGroupExistence({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(exists).toBe(true);
  });

  test("deleteResourceGroup accepts a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-1/resourcegroups/rg-1");
  });

  test("listResources forwards $filter, $expand and $top", async () => {
    const mock = makeFetch([jsonResponse({ value: [GENERIC_RESOURCE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listResources({
      subscriptionId: "sub-1",
      filter: "location eq 'westus'",
      expand: "createdTime",
      top: 10,
    });

    expect(result?.value?.[0]?.name).toBe("vm-1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/resources");
    expect(url.searchParams.get("$filter")).toBe("location eq 'westus'");
    expect(url.searchParams.get("$expand")).toBe("createdTime");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("getResource encodes the resource path segments", async () => {
    const mock = makeFetch([jsonResponse(GENERIC_RESOURCE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getResource({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines",
      resourceType: "extensions",
      resourceName: "vm-1",
    });

    expect(result?.name).toBe("vm-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.Compute/virtualMachines/extensions/vm-1"
    );
  });

  test("getResourceById keeps the fully qualified resource id", async () => {
    const mock = makeFetch([jsonResponse(GENERIC_RESOURCE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getResourceById({ resourceId: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/virtualMachines/vm-1" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/virtualMachines/vm-1"
    );
  });

  test("createOrUpdateDeployment PUTs a deployment and returns the extended result", async () => {
    const mock = makeFetch([jsonResponse(DEPLOYMENT, 201)]);
    const client = new ResourceManagementClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.createOrUpdateDeployment({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      deploymentName: "dep-1",
      body: { properties: { mode: "Incremental" } },
    });

    expect(result?.name).toBe("dep-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.url).toStartWith("https://example.test/subscriptions/sub-1/");
    expect(call?.body).toBe(JSON.stringify({ properties: { mode: "Incremental" } }));
  });

  test("listDeploymentsByResourceGroup keeps the trailing slash of the spec path", async () => {
    const mock = makeFetch([jsonResponse({ value: [DEPLOYMENT] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listDeploymentsByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.Resources/deployments/"
    );
  });

  test("calculateTemplateHash POSTs the template payload", async () => {
    const mock = makeFetch([jsonResponse({ templateHash: "42", minifiedTemplate: "{}" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.calculateTemplateHash({ $schema: "https://schema.test" });

    expect(result?.templateHash).toBe("42");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ $schema: "https://schema.test" }));
  });

  test("listTags returns the tag list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ tagName: "env", count: { type: "Total", value: 1 } }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listTags({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.tagName).toBe("env");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [RESOURCE_GROUP] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listResourceGroups({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("resource_groups_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [RESOURCE_GROUP] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "resource_groups_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", top: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("resource_groups_create_or_update handler sends the resource group body", async () => {
    const mock = makeFetch([jsonResponse(RESOURCE_GROUP)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "resource_groups_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      body: { location: "westus" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "westus" }));
  });

  test("resource_groups_delete handler resolves a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "resource_groups_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("resource_groups_check_existence handler reports the HEAD result", async () => {
    const mock = makeFetch([emptyResponse(404)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "resource_groups_check_existence");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(result).toEqual({ exists: false });
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("deployments_create_or_update handler sends the deployment body", async () => {
    const mock = makeFetch([jsonResponse(DEPLOYMENT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "deployments_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      deploymentName: "dep-1",
      body: { properties: { mode: "Complete" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(DEPLOYMENT);
    expect(mock.calls[0]?.body).toContain("Complete");
  });

  test("deployments_cancel handler resolves on 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "deployments_cancel");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1", deploymentName: "dep-1" });
    expect(result).toEqual({ canceled: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("resources_get_by_id handler returns the generic resource", async () => {
    const mock = makeFetch([jsonResponse(GENERIC_RESOURCE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "resources_get_by_id");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ resourceId: "/subscriptions/sub-1/resourceGroups/rg-1" });
    expect(result).toEqual(GENERIC_RESOURCE);
  });

  test("tags_create_or_update handler returns tag details", async () => {
    const mock = makeFetch([jsonResponse({ tagName: "env", values: [{ tagValue: "prod" }] }, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "tags_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", tagName: "env" });
    expect(result).toEqual({ tagName: "env", values: [{ tagValue: "prod" }] });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-1/tagNames/env");
  });

  test("handler rejects invalid input via the strict Zod schema", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((item) => item.name === "resource_groups_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(entry.inputSchema.safeParse({ subscriptionId: "sub-1", unexpected: true }).success).toBe(false);
    await expect(entry.handler({ subscriptionId: "" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});
