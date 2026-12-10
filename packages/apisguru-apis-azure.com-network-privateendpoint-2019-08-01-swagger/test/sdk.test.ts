import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AvailablePrivateEndpointTypesResult,
  type FetchLike,
  type PrivateEndpoint,
  type PrivateEndpointListResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const ENDPOINT: PrivateEndpoint = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateEndpoints/testPe",
  location: "eastus",
  name: "testPe",
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Network/privateEndpoints",
};

const ENDPOINT_LIST: PrivateEndpointListResult = { value: [ENDPOINT] };

const AVAILABLE_TYPES: AvailablePrivateEndpointTypesResult = {
  value: [
    {
      id: "/subscriptions/sub/providers/Microsoft.Network/availablePrivateEndpointTypes/Microsoft.Storage.storageAccounts",
      name: "Microsoft.Storage/storageAccounts",
      resourceName: "Microsoft.Storage/storageAccounts",
      type: "Microsoft.Network/availablePrivateEndpointTypes",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("availablePrivateEndpointTypesList hits the subscription location path", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_TYPES));
    const client = new OrchidClient({ fetch });
    const result = await client.availablePrivateEndpointTypesList({ subscriptionId: "sub", location: "eastus" });
    expect(result).toEqual(AVAILABLE_TYPES);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/locations/eastus/availablePrivateEndpointTypes"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("availablePrivateEndpointTypesListByResourceGroup encodes every path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_TYPES));
    const client = createClient({ fetch });
    await client.availablePrivateEndpointTypesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      location: "west/europe",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/locations/west%2Feurope/availablePrivateEndpointTypes"
    );
  });

  test("privateEndpointsListBySubscription and privateEndpointsList target their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT_LIST));
    const client = new OrchidClient({ fetch });
    await client.privateEndpointsListBySubscription({ subscriptionId: "sub" });
    await client.privateEndpointsList({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/privateEndpoints");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateEndpoints"
    );
  });

  test("privateEndpointsGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.privateEndpointsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      privateEndpointName: "testPe",
      expand: "networkInterfaces",
    });
    expect(result).toEqual(ENDPOINT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateEndpoints/testPe"
    );
    expect(url.searchParams.get("$expand")).toBe("networkInterfaces");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("privateEndpointsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      privateEndpointName: "testPe",
      body: { location: "eastus", properties: { subnet: { id: "subnet-id" } } },
    });
    expect(result.name).toBe("testPe");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { subnet: { id: "subnet-id" } },
    });
  });

  test("privateEndpointsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      privateEndpointName: "testPe",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ENDPOINT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.privateEndpointsGet({ subscriptionId: "s", resourceGroupName: "rg", privateEndpointName: "pe" })
    ).resolves.toEqual(ENDPOINT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.privateEndpointsList({ subscriptionId: "s", resourceGroupName: "rg" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.privateEndpointsListBySubscription({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.privateEndpointsListBySubscription({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/sub")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.privateEndpointsList({ subscriptionId: "", resourceGroupName: "rg" })).toThrow(
      "Missing required path parameter"
    );
    const crlfClient = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "bad\r\nInjected: 1" },
    });
    await expect(crlfClient.privateEndpointsListBySubscription({ subscriptionId: "s" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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
      client.privateEndpointsListBySubscription({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("private_endpoints_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoints_list");
    if (!tool) {
      throw new Error("private_endpoints_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ENDPOINT_LIST));
    expect(calls[0]?.method).toBe("GET");
  });

  test("available_private_endpoint_types_list_by_resource_group forwards every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_TYPES));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("available_private_endpoint_types_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      location: "eastus",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(AVAILABLE_TYPES));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/locations/eastus/availablePrivateEndpointTypes"
    );
  });

  test("private_endpoints_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_endpoints_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("private_endpoints_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      privateEndpointName: "pe",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("private_endpoints_create_or_update rejects an invalid body and succeeds with a valid one", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_endpoints_create_or_update", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      privateEndpointName: "pe",
      body: { properties: { bogus: true } },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("private_endpoints_create_or_update", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      privateEndpointName: "pe",
      body: { location: "eastus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("private_endpoints_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoints_delete");
    if (!tool) {
      throw new Error("private_endpoints_delete tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg1", privateEndpointName: "pe" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("server lists every tool and rejects unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(7);
    expect(server.tools).toHaveLength(7);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
