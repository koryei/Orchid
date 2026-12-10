import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type InterfaceEndpoint,
  type InterfaceEndpointListResult,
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

const ENDPOINT: InterfaceEndpoint = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints/ie1",
  location: "eastus",
  name: "ie1",
  type: "Microsoft.Network/interfaceEndpoints",
  properties: {
    endpointService: { id: "/subscriptions/sub/providers/Microsoft.Provider/resourceType/resourceName" },
    fqdn: "uniqueIdentifier.fqdn.windows.net",
    owner: "User",
    provisioningState: "Succeeded",
    subnet: {
      id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet/subnets/snet",
    },
  },
};

const LIST_RESULT: InterfaceEndpointListResult = { value: [ENDPOINT] };

const ITEM_PATH =
  "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints/ie1";
const ITEM_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("interfaceEndpointsListBySubscription hits the subscription collection", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.interfaceEndpointsListBySubscription({ subscriptionId: "sub" });
    expect(result).toEqual(LIST_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/interfaceEndpoints");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("interfaceEndpointsList encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.interfaceEndpointsList({ subscriptionId: "sub", resourceGroupName: "rg 1" });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/interfaceEndpoints"
    );
  });

  test("interfaceEndpointsGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.interfaceEndpointsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "ie1",
      expand: "subnet",
    });
    expect(result).toEqual(ENDPOINT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(ITEM_PATH);
    expect(url.searchParams.get("$expand")).toBe("subnet");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("interfaceEndpointsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.interfaceEndpointsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "ie1",
      body: { location: "eastus" },
    });
    expect(result.name).toBe("ie1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("interfaceEndpointsDelete tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.interfaceEndpointsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "ie1",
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
      client.interfaceEndpointsGet({ subscriptionId: "sub", resourceGroupName: "rg1", interfaceEndpointName: "ie1" })
    ).resolves.toEqual(ENDPOINT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .interfaceEndpointsListBySubscription({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.interfaceEndpointsListBySubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.interfaceEndpointsListBySubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/interfaceEndpoints")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.interfaceEndpointsList({ subscriptionId: "sub", resourceGroupName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.interfaceEndpointsListBySubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence"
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
      client.interfaceEndpointsListBySubscription({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints");
    expect(keys).toContain(`PUT ${ITEM_TEMPLATE}`);
    expect(keys).toContain(`GET ${ITEM_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${ITEM_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("interface_endpoints_list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "interface_endpoints_list_by_subscription");
    if (!tool) {
      throw new Error("interface_endpoints_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("interface_endpoints_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("interface_endpoints_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("interface_endpoints_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "ie1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("interface_endpoints_create_or_update forwards the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("interface_endpoints_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "ie1",
      body: { location: "eastus", properties: { fqdn: "x.fqdn.windows.net" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ENDPOINT));
    expect(calls[0]?.method).toBe("PUT");
    expect(server.listTools()).toHaveLength(5);
  });

  test("interface_endpoints_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("interface_endpoints_delete", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "ie1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
