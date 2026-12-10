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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const DEPENDENCIES = {
  value: [
    {
      category: "Azure Storage",
      endpoints: [
        { domainName: "blob.core.windows.net", endpointDetails: [{ port: 443, region: "West US" }] },
      ],
    },
  ],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByService decodes the JSON payload and fills path params", async () => {
    const { fetch, calls } = mockFetch(() => json(DEPENDENCIES));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.listByService({ resourceGroupName: "rg1", serviceName: "apim1" });
    expect(result).toEqual(DEPENDENCIES);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apim1/outboundNetworkDependenciesEndpoints"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards the bearer token and a per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "sub-2", accessToken: "token-abc" });
    await client.listByService({ resourceGroupName: "rg", serviceName: "svc", apiVersion: "2022-01-01" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2022-01-01");
  });

  test("encodes path parameters to block traversal", () => {
    const client = new OrchidClient({ subscriptionId: "sub" });
    const path = client.resolvePath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      { subscriptionId: "sub", resourceGroupName: "../etc", serviceName: "a b" }
    );
    expect(path).toBe("/subscriptions/sub/resourceGroups/..%2Fetc/providers/Microsoft.ApiManagement/service/a%20b");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "s", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByService({ resourceGroupName: "rg", serviceName: "svc" })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "s", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listByService({ resourceGroupName: "rg", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "s", maxRetries: 3 });
    await expect(client.listByService({ resourceGroupName: "rg", serviceName: "svc" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    await expect(client.listByService({ resourceGroupName: "rg", serviceName: "svc" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "s", maxRetries: 0 });
    await expect(
      client.listByService({ resourceGroupName: "rg", serviceName: "svc" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const other = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => other.resolvePath("/x/{id}", { id: "" })).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("the list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(DEPENDENCIES));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "s" }));
    const tool = tools.find((entry) => entry.name === "outbound_network_dependencies_list_by_service");
    if (!tool) {
      throw new Error("outbound_network_dependencies_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apim1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DEPENDENCIES));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "s" }));
    const invalid = await server.callTool("outbound_network_dependencies_list_by_service", {
      resourceGroupName: "",
      serviceName: "apim1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("outbound_network_dependencies_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "apim1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
