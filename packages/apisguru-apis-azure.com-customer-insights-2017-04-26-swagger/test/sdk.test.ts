import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Hub,
  type OperationListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const OPERATION_COUNT = 66;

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

const HUB: Hub = {
  id: "/subscriptions/sub/resourceGroups/TestHubRG/providers/Microsoft.CustomerInsights/hubs/sdkTestHub",
  location: "East US",
  name: "sdkTestHub",
  properties: {
    apiEndpoint: "https://sdkTestHub.dfd.projectuic-int.net",
    hubBillingInfo: { maxUnits: 5, minUnits: 1, skuName: "B0" },
    provisioningState: "Succeeded",
    tenantFeatures: 0,
    webEndpoint: "https://sdkTestHub.dfdapps.projectuic-int.net",
  },
  tags: {},
  type: "Microsoft.CustomerInsights/hubs",
};

const OPERATIONS: OperationListResult = {
  value: [
    {
      display: { operation: "Read", provider: "Microsoft Azure Customer Insights" },
      name: "Microsoft.CustomerInsights/hubs/read",
    },
  ],
};

const BASE_PARAMS = { subscriptionId: "sub", resourceGroupName: "TestHubRG", hubName: "sdkTestHub" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(OPERATION_COUNT);
    expect(new Set(keys).size).toBe(OPERATION_COUNT);
    expect(keys).toContain("GET /providers/Microsoft.CustomerInsights/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}/regeneratePrimaryKey"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.request<OperationListResult>("Operations_List");
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CustomerInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-04-26");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("hubsGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = createClient({ fetch });
    const result = await client.request<Hub>("Hubs_Get", {
      pathParams: { subscriptionId: "sub id", resourceGroupName: "rg/one", hubName: "hub one" },
    });
    expect(result).toEqual(HUB);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.CustomerInsights/hubs/hub%20one"
    );
  });

  test("hubsCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.request<Hub>("Hubs_CreateOrUpdate", {
      pathParams: BASE_PARAMS,
      body: HUB,
    });
    expect(result.name).toBe("sdkTestHub");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(HUB);
  });

  test("hubsUpdate issues PATCH on the hub path", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = new OrchidClient({ fetch });
    await client.request("Hubs_Update", { pathParams: BASE_PARAMS, body: HUB });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/TestHubRG/providers/Microsoft.CustomerInsights/hubs/sdkTestHub"
    );
  });

  test("interactionsListByHub forwards the locale-code query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.request("Interactions_ListByHub", {
      pathParams: BASE_PARAMS,
      query: { "locale-code": "fr-fr" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("locale-code")).toBe("fr-fr");
    expect(url.searchParams.get("api-version")).toBe("2017-04-26");
  });

  test("hubsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.request("Hubs_Delete", { pathParams: BASE_PARAMS });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(HUB)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("Hubs_Get", { pathParams: BASE_PARAMS })).resolves.toEqual(HUB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("Operations_List").catch((err: unknown) => err);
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
    await expect(client.request("Operations_List")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("Operations_List")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unknown operations and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.CustomerInsights/operations")).toThrow(
      "Unsupported protocol"
    );
    const ok = new OrchidClient();
    expect(() => ok.resolvePath("Hubs_Get", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => ok.resolvePath("Not_An_Operation")).toThrow("Unknown operation");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.request("Operations_List", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATION_COUNT);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(OPERATION_COUNT);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toContain("Views_ListByHub");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "operations_list"
    );
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("hubs_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("hubs_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("hubs_get", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("views_list_by_hub passes userId and returns serialized data", async () => {
    const payload = { value: [{ name: "sdkTestHub/testView" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("views_list_by_hub", { ...BASE_PARAMS, userId: "*" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("userId")).toBe("*");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATION_COUNT);
  });

  test("connectors_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "connectors_delete"
    );
    if (!tool) {
      throw new Error("connectors_delete tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, connectorName: "testConnector" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
