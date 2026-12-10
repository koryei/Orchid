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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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
  type: "Microsoft.Network/privateEndpoints",
  properties: {
    provisioningState: "Succeeded",
    subnet: { id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet/subnets/s1" },
    privateLinkServiceConnections: [
      {
        name: "connection1",
        properties: {
          groupIds: ["groupIdFromResource"],
          privateLinkServiceId:
            "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateLinkServices/pls",
          requestMessage: "Please approve my connection.",
        },
      },
    ],
  },
};

const ENDPOINT_LIST: PrivateEndpointListResult = { value: [ENDPOINT] };

const AVAILABLE_TYPES: AvailablePrivateEndpointTypesResult = {
  value: [
    {
      id: "/subscriptions/sub/providers/Microsoft.Network/availablePrivateEndpointTypes/Microsoft.Provider.resourceType",
      name: "Microsoft.Provider.resourceType",
      resourceName: "Microsoft.Provider/resourceType",
      type: "Microsoft.Network/availablePrivateEndpointTypes",
    },
  ],
};

const identity = { subscriptionId: "sub", resourceGroupName: "rg1", privateEndpointName: "testPe" };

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
  test("availablePrivateEndpointTypesList hits the subscription-scoped path", async () => {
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
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("privateEndpointsListBySubscription lists subscription endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT_LIST));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.privateEndpointsListBySubscription({ subscriptionId: "sub" });
    expect(result).toEqual(ENDPOINT_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/privateEndpoints");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("availablePrivateEndpointTypesListByResourceGroup encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_TYPES));
    const client = new OrchidClient({ fetch });
    await client.availablePrivateEndpointTypesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      location: "west/us",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/locations/west%2Fus/availablePrivateEndpointTypes"
    );
  });

  test("privateEndpointsList lists a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointsList({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateEndpoints"
    );
  });

  test("privateEndpointsGet sends $expand when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointsGet({
      ...identity,
      expand: "networkInterfaces",
      apiVersion: "2019-07-01",
    });
    expect(result).toEqual(ENDPOINT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.searchParams.get("$expand")).toBe("networkInterfaces");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateEndpoints/testPe"
    );
  });

  test("privateEndpointsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointsCreateOrUpdate({ ...identity, body: ENDPOINT });
    expect(result.name).toBe("testPe");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ENDPOINT);
  });

  test("privateEndpointsDelete tolerates a 202 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointsDelete(identity);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ENDPOINT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.privateEndpointsGet(identity)).resolves.toEqual(ENDPOINT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.privateEndpointsList({ subscriptionId: "sub", resourceGroupName: "rg1" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.privateEndpointsGet(identity)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.privateEndpointsGet(identity)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ fetch: mockFetch(() => json({})).fetch }).privateEndpointsGet({ ...identity, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlfClient = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    expect(() =>
      crlfClient.privateEndpointsList({ subscriptionId: "sub", resourceGroupName: "rg1" })
    ).toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.privateEndpointsGet(identity, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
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
    const { fetch } = mockFetch(() => json(ENDPOINT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoints_list");
    if (!tool) {
      throw new Error("private_endpoints_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ENDPOINT_LIST));
  });

  test("private_endpoints_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_endpoints_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("private_endpoints_get", identity);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler sends the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("private_endpoints_create_or_update", { ...identity, body: ENDPOINT });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ENDPOINT));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoints_delete");
    if (!tool) {
      throw new Error("private_endpoints_delete tool missing");
    }
    const result = await tool.handler(identity);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("available types handler interpolates subscription and location", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_TYPES));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("available_private_endpoint_types_list", {
      subscriptionId: "sub",
      location: "eastus",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/locations/eastus/availablePrivateEndpointTypes"
    );
  });
});
