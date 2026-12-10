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

const LOCATIONS_PATH = "/providers/Microsoft.Network.Admin/locations";
const OPERATIONS_PATH = "/providers/Microsoft.Network.Admin/operations";
const LOCATION_OPERATIONS_PATH = "/providers/Microsoft.Network.Admin/locations/westus/operations";
const LOCATION_OPERATION_RESULTS_PATH = "/providers/Microsoft.Network.Admin/locations/westus/operationResults";
const OVERVIEW_PATH = "/subscriptions/sub-1/providers/Microsoft.Network.Admin/adminOverview";

const LOCATIONS_LIST = {
  value: [{ name: "westus" }],
  nextLink: `https://adminmanagement.local.azurestack.external${LOCATIONS_PATH}?page=2`,
};

const OPERATION_LIST = {
  value: [{ name: "Microsoft.Network.Admin/operations/read", display: { operation: "Read operations" } }],
  nextLink: "",
};

const OPERATION_RESULT_LIST = { value: [{ name: "operation-1" }], nextLink: "" };

const ADMIN_OVERVIEW = {
  id: "/subscriptions/sub-1/providers/Microsoft.Network.Admin/adminOverview/",
  name: "",
  type: "Microsoft.Network.Admin/adminOverview",
  properties: {
    backendIpUsage: { inUseResourceCount: 11, totalResourceCount: 411 },
    provisioningState: "Succeeded",
    publicIpAddressUsage: { inUseResourceCount: 31, totalResourceCount: 255 },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${LOCATIONS_PATH}`,
      `GET ${LOCATIONS_PATH}/{location}/operationResults`,
      `GET ${LOCATIONS_PATH}/{location}/operations`,
      `GET ${OPERATIONS_PATH}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminOverview`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("onPremLocationsList hits the locations path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATIONS_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.onPremLocationsList();
    expect(result).toEqual(LOCATIONS_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(LOCATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("locationsOperationsList interpolates the location and OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = createClient({ fetch });
    await client.locationsOperationsList({ location: "westus", top: "10", filter: "name eq 'a'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(LOCATION_OPERATIONS_PATH);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
  });

  test("locationsOperationResultsList returns operation results", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_RESULT_LIST));
    const client = createClient({ fetch });
    const result = await client.locationsOperationResultsList({ location: "westus", apiVersion: "2019-08-08" });
    expect(result).toEqual(OPERATION_RESULT_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(LOCATION_OPERATION_RESULTS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-08-08");
  });

  test("operationsList supports a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.operationsList();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("resourceProviderStateGet requires a subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(ADMIN_OVERVIEW));
    const client = createClient({ fetch });
    await expect(client.resourceProviderStateGet()).rejects.toThrow("subscriptionId is required");
    expect(calls).toHaveLength(0);
  });

  test("resourceProviderStateGet uses the client subscription default", async () => {
    const { fetch, calls } = mockFetch(() => json(ADMIN_OVERVIEW));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.resourceProviderStateGet();
    expect(result).toEqual(ADMIN_OVERVIEW);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(OVERVIEW_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATION_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATION_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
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
    await expect(client.onPremLocationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps every URL on the configured origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl(OPERATIONS_PATH).origin).toBe("https://example.test");
    expect(client.buildUrl("https://evil.test/x").origin).toBe("https://example.test");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal in location parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = createClient({ fetch });
    await expect(client.locationsOperationsList({ location: "../secrets" })).rejects.toThrow(
      "Invalid path parameter location"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${LOCATIONS_PATH}`,
      `GET ${LOCATIONS_PATH}/{location}/operationResults`,
      `GET ${LOCATIONS_PATH}/{location}/operations`,
      `GET ${OPERATIONS_PATH}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminOverview`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("on_prem_locations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATIONS_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "on_prem_locations_list");
    if (!tool) {
      throw new Error("on_prem_locations_list tool missing");
    }
    const result = await tool.handler({ top: "5" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOCATIONS_LIST));
    expect(calls).toHaveLength(1);
  });

  test("locations_operations_list requires a valid location", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("locations_operations_list", { location: "../etc" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("locations_operations_list", { location: "westus" });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("resource_provider_state_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("resource_provider_state_get", { apiVersion: "not-a-date" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("resource_provider_state_get", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("operations_list and locations_operation_results_list execute end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operationResults") ? json(OPERATION_RESULT_LIST) : json(OPERATION_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const operations = await server.callTool("operations_list", {});
    expect(operations.content[0]?.text).toBe(JSON.stringify(OPERATION_LIST));
    const results = await server.callTool("locations_operation_results_list", { location: "westus" });
    expect(results.content[0]?.text).toBe(JSON.stringify(OPERATION_RESULT_LIST));
    expect(calls).toHaveLength(2);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
