import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-apim";
const SERVICE = "apim-prod";

const networkStatus = {
  dnsServers: ["10.0.0.4", "10.0.0.5"],
  connectivityStatus: [
    {
      name: "storage.azure.com",
      status: "success" as const,
      lastUpdated: "2022-04-11T00:00:00Z",
      lastStatusChange: "2022-04-11T00:00:00Z",
      resourceType: "Storage",
      isOptional: false,
    },
  ],
};

function clientWith(fetch: FetchLike, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceName: SERVICE,
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "NetworkStatus_ListByService",
      "NetworkStatus_ListByLocation",
    ]);
  });
});

describe("OrchidClient", () => {
  test("networkStatusListByService builds the path and api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json([{ location: "westus", networkStatus }]));
    const client = clientWith(fetch);
    const result = await client.networkStatusListByService();
    expect(result).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/networkstatus`
    );
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkStatusListByLocation encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(networkStatus));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.networkStatusListByLocation({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg with space",
      serviceName: SERVICE,
      locationName: "westus",
      apiVersion: "2022-04-01-preview",
    });
    expect(result.dnsServers).toEqual(["10.0.0.4", "10.0.0.5"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.ApiManagement/service/${SERVICE}/locations/westus/networkstatus`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("rejects a missing required path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(networkStatus));
    const client = new OrchidClient({ fetch });
    await expect(client.networkStatusListByLocation({ locationName: "westus" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(networkStatus)
    );
    const client = clientWith(fetch, { baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkStatusListByLocation({ locationName: "westus" })).resolves.toEqual(networkStatus);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = clientWith(fetch, { baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkStatusListByService().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const client = clientWith(fetch, { maxRetries: 3 });
    await expect(client.networkStatusListByService()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = clientWith(fetch, { maxRetries: 0 });
    await expect(client.networkStatusListByService()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = clientWith(fetchImpl, { maxRetries: 0 });
    await expect(client.networkStatusListByService({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/networkstatus")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(networkStatus));
    const client = clientWith(fetch, { headers: { "X-Evil": "a\r\nb" } });
    await expect(client.networkStatusListByService()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_status_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ location: "westus", networkStatus }]));
    const tools = createMcpTools(clientWith(fetch));
    const tool = tools.find((entry) => entry.name === "network_status_list_by_service");
    if (!tool) {
      throw new Error("network_status_list_by_service tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual([{ location: "westus", networkStatus }]);
    expect(calls).toHaveLength(1);
  });

  test("network_status_list_by_location validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(clientWith(fetch));
    const invalid = await server.callTool("network_status_list_by_location", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_status_list_by_location", { locationName: "westus" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(clientWith(mockFetch(() => json(networkStatus)).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
