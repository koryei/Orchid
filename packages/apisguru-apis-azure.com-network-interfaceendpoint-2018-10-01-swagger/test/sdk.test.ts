import { describe, expect, test } from "bun:test";
import {
  ApiError,
  InterfaceEndpointClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  InterfaceEndpointsCreateOrUpdateInput,
  InterfaceEndpointsGetInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const INTERFACE_ENDPOINT = {
  id: "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints/testIe",
  location: "eastus",
  name: "testIe",
  type: "Microsoft.Network/interfaceEndpoints",
  etag: "W/\"etag-value\"",
  properties: {
    endpointService: {
      id: "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Provider/resourceType/resourceName",
    },
    fqdn: "uniqueIdentifier.fqdn.windows.net",
    networkInterfaces: [
      {
        id: "/subscriptions/subId/resourceGroups/rg1/provders/Microsoft.Network/networkInterfaces/testIe.nic.abcd1234",
      },
    ],
    owner: "User",
    provisioningState: "Succeeded",
    subnet: {
      id: "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/myVnet/subnets/mySubnet",
    },
  },
};

const LIST_RESULT = {
  value: [INTERFACE_ENDPOINT],
  nextLink: "https://management.azure.com/next-page",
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
  test("SDK_ENDPOINTS covers all 5 interface endpoint operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}"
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
    expect(findTool("network_interface_endpoints_get")?.operationId).toBe("InterfaceEndpoints_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints",
        { subscriptionId: "sub-1", resourceGroupName: "rg-1" }
      )
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/interfaceEndpoints");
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

describe("InterfaceEndpointClient", () => {
  test("listBySubscription calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBySubscription({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("testIe");
    expect(result?.nextLink).toBe("https://management.azure.com/next-page");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/interfaceEndpoints");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("list scopes the request to a resource group", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints"
    );
  });

  test("getInterfaceEndpoint forwards $expand and returns the resource", async () => {
    const mock = makeFetch([jsonResponse(INTERFACE_ENDPOINT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getInterfaceEndpoint({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
      expand: "subnet",
    });

    expect(result?.properties?.fqdn).toBe("uniqueIdentifier.fqdn.windows.net");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints/testIe"
    );
    expect(url.searchParams.get("$expand")).toBe("subnet");
  });

  test("createOrUpdate PUTs the JSON body and accepts 201", async () => {
    const mock = makeFetch([jsonResponse(INTERFACE_ENDPOINT, 201)]);
    const client = new InterfaceEndpointClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const body = { location: "eastus", properties: { subnet: { id: "/subscriptions/sub-1/subnets/s1" } } };
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
      body,
    });

    expect(result?.name).toBe("testIe");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(call?.url).toStartWith("https://example.test/subscriptions/sub-1/resourceGroups/rg1/");
  });

  test("deleteInterfaceEndpoint accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteInterfaceEndpoint({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints/testIe"
    );
  });

  test("deleteInterfaceEndpoint accepts 204 No Content", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteInterfaceEndpoint({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });

    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(LIST_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listBySubscription({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listBySubscription({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getInterfaceEndpoint({
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
        interfaceEndpointName: "missing",
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listBySubscription({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listBySubscription({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listBySubscription({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listBySubscription({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("network_interface_endpoints_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interface_endpoints_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints"
    );
  });

  test("network_interface_endpoints_create_or_update handler sends the resource body", async () => {
    const mock = makeFetch([jsonResponse(INTERFACE_ENDPOINT, 200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interface_endpoints_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
      body: { location: "eastus" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("network_interface_endpoints_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interface_endpoints_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("network_interface_endpoints_get handler returns the interface endpoint", async () => {
    const mock = makeFetch([jsonResponse(INTERFACE_ENDPOINT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interface_endpoints_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });
    expect(result).toEqual(INTERFACE_ENDPOINT);
  });

  test("network_interface_endpoints_list_by_subscription handler returns the list", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interface_endpoints_list_by_subscription");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1" });
    expect(result).toEqual(LIST_RESULT);
  });
});

describe("Zod schemas", () => {
  test("InterfaceEndpointsGetInput rejects unknown properties", () => {
    expect(
      InterfaceEndpointsGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        interfaceEndpointName: "ie",
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("InterfaceEndpointsCreateOrUpdateInput requires the body", () => {
    expect(
      InterfaceEndpointsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        interfaceEndpointName: "ie",
      }).success
    ).toBe(false);
    expect(
      InterfaceEndpointsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        interfaceEndpointName: "ie",
        body: { location: "eastus" },
      }).success
    ).toBe(true);
  });

  test("InterfaceEndpointsGetInput rejects an empty resource group name", () => {
    expect(
      InterfaceEndpointsGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "",
        interfaceEndpointName: "ie",
      }).success
    ).toBe(false);
  });
});
