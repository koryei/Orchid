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

const SERVICE_PREFIX =
  "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/local/serviceHealths/e56bc7b8-c8b5-4e25-b00c-4f951effb22c";
const COLLECTION_PATH = `${SERVICE_PREFIX}/resourceHealths`;
const RESOURCE_ID = "e388fe4c-63a0-4253-9b29-6dd4bf024501";
const ITEM_PATH = `${COLLECTION_PATH}/${RESOURCE_ID}`;
const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/serviceHealths/{serviceRegistrationId}/resourceHealths";

const HEALTH = {
  id: `/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/local/serviceHealths/e56bc7b8-c8b5-4e25-b00c-4f951effb22c/resourceHealths/${RESOURCE_ID}`,
  location: "local",
  name: RESOURCE_ID,
  properties: {
    alertSummary: { criticalAlertCount: 0, warningAlertCount: 0 },
    healthState: "Healthy",
    namespace: "Microsoft.Fabric.Admin",
    registrationId: RESOURCE_ID,
    resourceDisplayName: "Partition request broker (User)",
    resourceLocation: "local",
    resourceName: "NonPrivilegedApplicationGateway",
    resourceType: "infraRoles",
    resourceURI: "/subscriptions/sub-1/resourceGroups/system.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/infraRoles/NonPrivilegedApplicationGateway",
    routePrefix: "/subscriptions/sub-1/resourceGroups/system.local/providers/Microsoft.Fabric.Admin/fabricLocations/local",
    rpRegistrationId: "e56bc7b8-c8b5-4e25-b00c-4f951effb22c",
    usageMetrics: [
      {
        name: "cpu",
        metricsValue: [
          {
            maCounterName: "cpuUsage",
            name: "CPU",
            observedTimestamp: "2016-05-01T00:00:00Z",
            sourceName: "VirtualMachine",
            sourceType: "VirtualMachine",
            unit: "Percentage",
            value: 12.5,
          },
        ],
      },
    ],
  },
  tags: {},
  type: "Microsoft.InfrastructureInsights.Admin/regionHealths/serviceHealths/resourceHealths",
};

const HEALTH_LIST = {
  value: [HEALTH],
  nextLink: `https://adminmanagement.local.azurestack.external${COLLECTION_PATH}?page=2`,
};

function client(fetch: FetchLike, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    accessToken: "token-value",
    subscriptionId: "sub-1",
    resourceGroupName: "System.local",
    location: "local",
    serviceRegistrationId: "e56bc7b8-c8b5-4e25-b00c-4f951effb22c",
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${COLLECTION_TEMPLATE}/{resourceRegistrationId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("resourceHealthsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(HEALTH_LIST));
    const result = await client(fetch).resourceHealthsList();
    expect(result).toEqual(HEALTH_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("resourceHealthsList forwards the OData filter and per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await client(fetch).resourceHealthsList({
      filter: "healthState eq 'Healthy'",
      apiVersion: "2019-08-08",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("healthState eq 'Healthy'");
    expect(url.searchParams.get("api-version")).toBe("2019-08-08");
  });

  test("resourceHealthsGet appends the encoded resourceRegistrationId segment", async () => {
    const { fetch, calls } = mockFetch(() => json(HEALTH));
    const result = await client(fetch).resourceHealthsGet({
      resourceRegistrationId: "e388 fe/4c",
    });
    expect(result).toEqual(HEALTH);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/e388%20fe%2F4c`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("per-call path parameters override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(HEALTH));
    await client(fetch, { subscriptionId: undefined }).resourceHealthsGet({
      subscriptionId: "sub-2",
      resourceGroupName: "Other.rg",
      location: "other",
      serviceRegistrationId: "svc-2",
      resourceRegistrationId: "res-2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-2/resourceGroups/Other.rg/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/other/serviceHealths/svc-2/resourceHealths/res-2"
    );
  });

  test("missing required path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(
      client(fetch, { subscriptionId: undefined }).resourceHealthsList()
    ).rejects.toThrow("Missing required path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("missing serviceRegistrationId is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(
      client(fetch, { serviceRegistrationId: undefined }).resourceHealthsList()
    ).rejects.toThrow("Missing required path parameter: serviceRegistrationId");
    expect(calls).toHaveLength(0);
  });

  test("supports a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await client(fetch, {
      baseUrl: "https://example.test/",
      accessToken: undefined,
      headers: { "x-ms-client-request-id": "abc" },
    }).resourceHealthsList();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(HEALTH_LIST)
    );
    await expect(
      client(fetch, { baseDelayMs: 1, maxRetries: 2 }).resourceHealthsList()
    ).resolves.toEqual(HEALTH_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const error = await client(fetch, { baseDelayMs: 1, maxRetries: 1 })
      .resourceHealthsGet({ resourceRegistrationId: RESOURCE_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    await expect(client(fetch, { maxRetries: 3 }).resourceHealthsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch, { maxRetries: 0 }).resourceHealthsList()).rejects.toThrow(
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
    await expect(
      client(fetchImpl, { maxRetries: 0 }).resourceHealthsList({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const instance = createClient({ baseUrl: "ftp://example.test" });
    expect(() => instance.buildUrl(COLLECTION_TEMPLATE)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await expect(
      client(fetch, { headers: { "x-bad": "a\r\nb" } }).resourceHealthsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${COLLECTION_TEMPLATE}/{resourceRegistrationId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("resource_healths_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(HEALTH_LIST));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "resource_healths_list");
    if (!tool) {
      throw new Error("resource_healths_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HEALTH_LIST));
    expect(calls).toHaveLength(1);
  });

  test("resource_healths_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(HEALTH));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("resource_healths_get", {
      resourceRegistrationId: RESOURCE_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HEALTH));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("resource_healths_list", { apiVersion: "not-a-date" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("resource_healths_get", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("resource_healths_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(client(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
