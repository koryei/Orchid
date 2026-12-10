import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkStatusContract,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus";
const LOCATION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus";

const networkStatus: NetworkStatusContract = {
  dnsServers: ["10.0.0.4", "10.0.0.5"],
  connectivityStatus: [
    {
      name: "storage.example.net",
      status: "success",
      error: "",
      lastUpdated: "2024-01-01T00:00:00Z",
      lastStatusChange: "2024-01-01T00:00:00Z",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_PATH}`,
      `GET ${LOCATION_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(2);
  });
});

describe("ApiManagementClient", () => {
  test("listNetworkStatusByService expands path parameters and the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json([{ location: "westeurope", networkStatus }]));
    const client = new ApiManagementClient({ fetch, subscriptionId: "sub-1", apiToken: "token-1" });
    const result = await client.listNetworkStatusByService({
      resourceGroupName: "rg one",
      serviceName: "apim-svc",
    });
    expect(result).toHaveLength(1);
    expect(result[0]?.networkStatus?.dnsServers).toEqual(["10.0.0.4", "10.0.0.5"]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/apim-svc/networkstatus"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkStatusByLocation uses a per-call subscription override", async () => {
    const { fetch, calls } = mockFetch(() => json(networkStatus));
    const client = createClient({ fetch, subscriptionId: "default-sub" });
    const status = await client.listNetworkStatusByLocation({
      subscriptionId: "override-sub",
      resourceGroupName: "rg",
      serviceName: "apim",
      locationName: "eastus",
    });
    expect(status.connectivityStatus[0]?.status).toBe("success");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/override-sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/locations/eastus/networkstatus"
    );
  });

  test("requires a subscription id before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new ApiManagementClient({ fetch });
    await expect(client.listNetworkStatusByService({ resourceGroupName: "rg", serviceName: "apim" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(networkStatus)
    );
    const client = new ApiManagementClient({ fetch, subscriptionId: "sub", baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listNetworkStatusByLocation({ resourceGroupName: "rg", serviceName: "apim", locationName: "westus" })
    ).resolves.toEqual(networkStatus);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ApiManagementClient({ fetch, subscriptionId: "sub", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listNetworkStatusByService({ resourceGroupName: "rg", serviceName: "apim" })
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
    const client = new ApiManagementClient({ fetch, subscriptionId: "sub", maxRetries: 3 });
    await expect(
      client.listNetworkStatusByService({ resourceGroupName: "rg", serviceName: "apim" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, subscriptionId: "sub", maxRetries: 0 });
    await expect(
      client.listNetworkStatusByService({ resourceGroupName: "rg", serviceName: "apim" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApiManagementClient({ fetch: fetchImpl, subscriptionId: "sub", maxRetries: 0 });
    await expect(
      client.listNetworkStatusByService(
        { resourceGroupName: "rg", serviceName: "apim" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe paths and unsupported protocols", () => {
    const client = new ApiManagementClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/networkstatus")).toThrow("Unsupported protocol");
    const httpsClient = new ApiManagementClient();
    expect(() => httpsClient.buildUrl("//evil.example.com/steal")).toThrow("Unsafe request path");
    expect(() => httpsClient.buildUrl(SERVICE_PATH, { subscriptionId: "s", resourceGroupName: "rg" })).toThrow(
      "Missing path parameter: serviceName"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_PATH}`,
      `GET ${LOCATION_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(20);
    }
  });

  test("network_status_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ location: "eastus", networkStatus }]));
    const tools = createMcpTools(new ApiManagementClient({ fetch, subscriptionId: "sub" }));
    const tool = tools.find((entry) => entry.name === "network_status_list_by_service");
    if (!tool) {
      throw new Error("network_status_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg", serviceName: "apim" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  test("network_status_list_by_location validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new ApiManagementClient({ fetch, subscriptionId: "sub" }));
    const invalid = await server.callTool("network_status_list_by_location", {
      resourceGroupName: "rg",
      serviceName: "apim",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_status_list_by_location", {
      resourceGroupName: "rg",
      serviceName: "apim",
      locationName: "eastus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new ApiManagementClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toContain("azure-apimanagement");
  });
});
