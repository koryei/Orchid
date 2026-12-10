import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const sample: Record<string, unknown> = {
  id: "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints/testIe",
  location: "eastus",
  name: "testIe",
  type: "Microsoft.Network/interfaceEndpoints",
  properties: { provisioningState: "Succeeded", fqdn: "uniqueIdentifier.fqdn.windows.net" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("InterfaceEndpoints_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBySubscription hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sample] }));
    const client = new OrchidClient({ fetch, authToken: "token-123" });
    const page = await client.listBySubscription("subId");
    expect(page.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subId/providers/Microsoft.Network/interfaceEndpoints"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list("subId", "rg1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/interfaceEndpoints"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
  });

  test("get encodes path parameters and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(sample));
    const client = new OrchidClient({ fetch });
    const result = await client.get({
      subscriptionId: "sub/Id",
      resourceGroupName: "rg 1",
      interfaceEndpointName: "testIe",
      expand: "subnet",
    });
    expect(result.name).toBe("testIe");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%2FId/resourceGroups/rg%201/providers/Microsoft.Network/interfaceEndpoints/testIe"
    );
    expect(url.searchParams.get("$expand")).toBe("subnet");
  });

  test("createOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(sample, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate(
      { subscriptionId: "subId", resourceGroupName: "rg1", interfaceEndpointName: "testIe" },
      { location: "eastus" }
    );
    expect(created.name).toBe("testIe");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("delete resolves for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ subscriptionId: "subId", resourceGroupName: "rg1", interfaceEndpointName: "testIe" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list("subId", "rg1")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list("subId", "rg1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listBySubscription("subId")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list("subId", "rg1")).rejects.toThrow("Malformed JSON response");
  });

  test("awaits an async token provider and rejects CRLF injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, authToken: async () => "async-token" });
    await client.list("subId", "rg1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
    const hostile = new OrchidClient({ fetch, authToken: "bad\r\nX-Injected: 1" });
    await expect(hostile.list("subId", "rg1")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("requires every path parameter", async () => {
    const { fetch } = mockFetch(() => json(sample));
    const client = new OrchidClient({ fetch });
    await expect(
      client.get({ subscriptionId: "", resourceGroupName: "rg1", interfaceEndpointName: "testIe" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(toolKeys).toHaveLength(sdkKeys.length);
    for (const key of sdkKeys) {
      expect(toolKeys).toContain(key);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool executes the SDK call against the mock server", async () => {
    const { fetch } = mockFetch(() => json(sample));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "interface_endpoints_get");
    if (!tool) {
      throw new Error("interface_endpoints_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("testIe");
  });

  test("create_or_update handler sends the payload and delete handler confirms", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(sample, 200)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("interface_endpoints_create_or_update", {
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
      body: { location: "eastus" },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("interface_endpoints_delete", {
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toContain("Deleted interface endpoint testIe");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("list handlers return collection payloads", async () => {
    const { fetch } = mockFetch(() => json({ value: [sample], nextLink: "https://next" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bySubscription = await server.callTool("interface_endpoints_list_by_subscription", {
      subscriptionId: "subId",
    });
    const byGroup = await server.callTool("interface_endpoints_list", {
      subscriptionId: "subId",
      resourceGroupName: "rg1",
    });
    expect(JSON.parse(bySubscription.content[0]?.text ?? "{}").nextLink).toBe("https://next");
    expect(JSON.parse(byGroup.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("invalid input and HTTP failures surface as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("interface_endpoints_get", { subscriptionId: "subId" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("interface_endpoints_get", {
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      interfaceEndpointName: "testIe",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
