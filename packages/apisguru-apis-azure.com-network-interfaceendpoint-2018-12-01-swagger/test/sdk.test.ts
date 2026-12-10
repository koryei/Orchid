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

const IE: InterfaceEndpoint = {
  id: "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints/testIe",
  location: "eastus",
  name: "testIe",
  properties: {
    fqdn: "uniqueIdentifier.fqdn.windows.net",
    owner: "User",
    provisioningState: "Succeeded",
  },
  type: "Microsoft.Network/interfaceEndpoints",
};

const LIST: InterfaceEndpointListResult = { value: [IE], nextLink: "https://next" };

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
  test("interfaceEndpointsListBySubscription hits the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.interfaceEndpointsListBySubscription({ subscriptionId: "subId" });
    expect(result).toEqual(LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subId/providers/Microsoft.Network/interfaceEndpoints");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("interfaceEndpointsList encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = createClient({ fetch });
    await client.interfaceEndpointsList({ subscriptionId: "sub", resourceGroupName: "rg one" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Network/interfaceEndpoints"
    );
  });

  test("interfaceEndpointsGet passes $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(IE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.interfaceEndpointsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
      expand: "subnet",
    });
    expect(result).toEqual(IE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints/testIe"
    );
    expect(url.searchParams.get("$expand")).toBe("subnet");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("interfaceEndpointsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(IE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.interfaceEndpointsCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", interfaceEndpointName: "testIe" },
      IE
    );
    expect(result).toEqual(IE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(IE);
  });

  test("interfaceEndpointsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.interfaceEndpointsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(IE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.interfaceEndpointsGet({ subscriptionId: "s", resourceGroupName: "rg", interfaceEndpointName: "ie" })
    ).resolves.toEqual(IE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .interfaceEndpointsListBySubscription({ subscriptionId: "s" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.interfaceEndpointsListBySubscription({ subscriptionId: "s" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.interfaceEndpointsListBySubscription({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/interfaceEndpoints")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.interfaceEndpointsList({ subscriptionId: "", resourceGroupName: "rg" })
    ).toThrow("Missing required path parameter");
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
      client.interfaceEndpointsListBySubscription({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("interface_endpoints_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "interface_endpoints_list");
    if (!tool) {
      throw new Error("interface_endpoints_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST));
  });

  test("interface_endpoints_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("interface_endpoints_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("interface_endpoints_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      interfaceEndpointName: "ie",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("interface_endpoints_create_or_update returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(IE, 201)).fetch }));
    const ok = await server.callTool("interface_endpoints_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
      body: IE,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(IE));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("interface_endpoints_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "interface_endpoints_delete");
    if (!tool) {
      throw new Error("interface_endpoints_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
