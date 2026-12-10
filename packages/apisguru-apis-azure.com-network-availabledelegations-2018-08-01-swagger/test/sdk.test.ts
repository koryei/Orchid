import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { NetworkApiError, NetworkClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): NetworkClient {
  return new NetworkClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUBSCRIPTION_PATH = "/subscriptions/subId/providers/Microsoft.Network/locations/regionName/availableDelegations";
const RESOURCE_GROUP_PATH =
  "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/locations/regionName/availableDelegations";

const delegationPayload = {
  value: [
    {
      actions: ["Microsoft.Network/resource/action"],
      id: "/subscriptions/subId/providers/Microsoft.Network/availableDelegations/Microsoft.Provider.resourceType",
      name: "Microsoft.Provider.resourceType",
      serviceName: "Microsoft.Provider/resourceType",
      type: "Microsoft.Network/availableDelegations",
    },
  ],
};

describe("NetworkClient", () => {
  test("listAvailableDelegations issues a bearer-authenticated GET with api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, delegationPayload));
    const client = makeClient(fetch);
    const result = await client.listAvailableDelegations({ subscriptionId: "subId", location: "regionName" });
    expect(result.value?.[0]?.serviceName).toBe("Microsoft.Provider/resourceType");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://management.azure.com${SUBSCRIPTION_PATH}?api-version=2018-08-01`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listResourceGroupAvailableDelegations interpolates every path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await client.listResourceGroupAvailableDelegations({
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      location: "regionName",
      apiVersion: "2019-01-01",
    });
    expect(calls[0]?.url).toBe(`https://management.azure.com${RESOURCE_GROUP_PATH}?api-version=2019-01-01`);
  });

  test("surfaces a NetworkApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: "NotFound", message: "missing" } }));
    const client = makeClient(fetch);
    const err = await client
      .listAvailableDelegations({ subscriptionId: "subId", location: "regionName" })
      .catch((caught: unknown) => caught);
    expect(err instanceof NetworkApiError).toBe(true);
    const apiError = err as NetworkApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("missing");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, delegationPayload)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listAvailableDelegations({ subscriptionId: "subId", location: "regionName" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, delegationPayload)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listResourceGroupAvailableDelegations({
      subscriptionId: "subId",
      resourceGroupName: "rg1",
      location: "regionName",
    });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let counter = 0;
    const client = new NetworkClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listAvailableDelegations({ subscriptionId: "subId", location: "regionName" });
    await client.listAvailableDelegations({ subscriptionId: "subId", location: "regionName" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      { subscriptionId: "sub 1", location: "eastus" },
      { "api-version": "2018-08-01", extra: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/providers/Microsoft.Network/locations/eastus/availableDelegations?api-version=2018-08-01"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("available_delegations_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, delegationPayload));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "available_delegations_list",
      { subscriptionId: "subId", location: "regionName" },
      client
    );
    expect(result).toEqual(delegationPayload);
    expect(calls[0]?.url).toBe(`https://management.azure.com${SUBSCRIPTION_PATH}?api-version=2018-08-01`);
  });

  test("available_resource_group_delegations_list handler forwards apiVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await callMcpTool(
      "available_resource_group_delegations_list",
      { subscriptionId: "subId", resourceGroupName: "rg1", location: "regionName", apiVersion: "2018-06-01" },
      client
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://management.azure.com${RESOURCE_GROUP_PATH}?api-version=2018-06-01`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("available_delegations_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "s", location: "l", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "s", location: "l" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join("packages", "apisguru-apis-azure.com-network-availabledelegations-2018-08-01-swagger", "test")
      )
    ).toBe(true);
  });
});
