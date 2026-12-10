import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlManagedInstancesClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ManagedInstancesCreateOrUpdateInput,
  ManagedInstancesListInput,
  ManagedInstancesUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const INSTANCE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Sql/managedInstances/mi-1",
  location: "japaneast",
  name: "mi-1",
  type: "Microsoft.Sql/managedInstances",
  properties: {
    administratorLogin: "dummylogin",
    collation: "SQL_Latin1_General_CP1_CI_AS",
    dnsZone: "1b4e2caff2530",
    fullyQualifiedDomainName: "mi-1.1b4e2caff2530.database.windows.net",
    licenseType: "LicenseIncluded",
    proxyOverride: "Default",
    publicDataEndpointEnabled: false,
    state: "Ready",
    storageSizeInGB: 1024,
    subnetId: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/virtualNetworks/vnet1/subnets/subnet1",
    vCores: 8,
  },
  sku: { capacity: 8, family: "Gen4", name: "GP_Gen4", tier: "GeneralPurpose" },
};

const LIST_RESULT = { value: [INSTANCE], nextLink: "https://management.azure.com/next" };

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
  test("SDK_ENDPOINTS covers all 6 managed instance operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}"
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
    expect(findTool("sql_managed_instances_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Sql/managedInstances");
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

describe("SqlManagedInstancesClient", () => {
  test("listManagedInstances calls the subscription collection endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listManagedInstances({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("mi-1");
    expect(result?.nextLink).toBe("https://management.azure.com/next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Sql/managedInstances");
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
  });

  test("listManagedInstancesByResourceGroup scopes the request to the resource group", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const client = new SqlManagedInstancesClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listManagedInstancesByResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
    });

    expect(result?.value?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Sql/managedInstances"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
  });

  test("getManagedInstance returns a single instance", async () => {
    const mock = makeFetch([jsonResponse(INSTANCE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getManagedInstance({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      managedInstanceName: "mi-1",
    });

    expect(result?.properties?.vCores).toBe(8);
    expect(result?.sku?.tier).toBe("GeneralPurpose");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Sql/managedInstances/mi-1"
    );
  });

  test("createOrUpdateManagedInstance PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(INSTANCE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { location: "japaneast", properties: { vCores: 8 }, sku: { name: "GP_Gen4" } };
    const result = await client.createOrUpdateManagedInstance({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      managedInstanceName: "mi-1",
      body,
    });

    expect(result?.name).toBe("mi-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("updateManagedInstance PATCHes the update body", async () => {
    const mock = makeFetch([jsonResponse(INSTANCE)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { tags: { tagKey1: "TagValue1" }, properties: { storageSizeInGB: 448 } };
    await client.updateManagedInstance({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      managedInstanceName: "mi-1",
      body,
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("deleteManagedInstance accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteManagedInstance({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      managedInstanceName: "mi-1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(LIST_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listManagedInstances({ subscriptionId: "sub-1" });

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

    await expect(client.listManagedInstances({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getManagedInstance({ subscriptionId: "sub-1", resourceGroupName: "rg", managedInstanceName: "mi-1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listManagedInstances({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listManagedInstances({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listManagedInstances({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listManagedInstances({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects a path traversal attempt in a path parameter", async () => {
    const mock = makeFetch([jsonResponse(INSTANCE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getManagedInstance({
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
        managedInstanceName: "../../etc/passwd",
      })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("sql_managed_instances_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instances_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(LIST_RESULT);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Sql/managedInstances"
    );
  });

  test("sql_managed_instances_get handler returns the managed instance", async () => {
    const mock = makeFetch([jsonResponse(INSTANCE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instances_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      managedInstanceName: "mi-1",
    });
    expect(result).toEqual(INSTANCE);
  });

  test("sql_managed_instances_create_or_update handler sends the instance body", async () => {
    const mock = makeFetch([jsonResponse(INSTANCE, 200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instances_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      managedInstanceName: "mi-1",
      body: { location: "japaneast", sku: { name: "GP_Gen4" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("japaneast");
  });

  test("sql_managed_instances_update handler PATCHes and returns the instance", async () => {
    const mock = makeFetch([jsonResponse(INSTANCE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instances_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      managedInstanceName: "mi-1",
      body: { tags: { env: "test" } },
    });
    expect(result).toEqual(INSTANCE);
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("sql_managed_instances_delete handler resolves on 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instances_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      managedInstanceName: "mi-1",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("sql_managed_instances_list_by_resource_group handler scopes to the group", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_managed_instances_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg" });
    expect(result).toEqual(LIST_RESULT);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Sql/managedInstances"
    );
  });
});

describe("Zod schemas", () => {
  test("ManagedInstancesListInput rejects unknown properties", () => {
    expect(ManagedInstancesListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("ManagedInstancesListInput rejects an empty subscription id", () => {
    expect(ManagedInstancesListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("ManagedInstancesCreateOrUpdateInput requires the body and location", () => {
    expect(
      ManagedInstancesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        managedInstanceName: "mi",
      }).success
    ).toBe(false);
    expect(
      ManagedInstancesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        managedInstanceName: "mi",
        body: { properties: { vCores: 8 } },
      }).success
    ).toBe(false);
    expect(
      ManagedInstancesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        managedInstanceName: "mi",
        body: { location: "japaneast" },
      }).success
    ).toBe(true);
  });

  test("ManagedInstancesUpdateInput accepts a partial update body", () => {
    expect(
      ManagedInstancesUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        managedInstanceName: "mi",
        body: { tags: { a: "b" } },
      }).success
    ).toBe(true);
  });
});
