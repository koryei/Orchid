import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkStatusContract,
  type NetworkStatusContractByLocation,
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

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SAMPLE_NETWORK_STATUS: NetworkStatusContract = {
  connectivityStatus: [
    {
      error: "",
      lastStatusChange: "2018-06-13T20:31:06.6590782Z",
      lastUpdated: "2018-06-13T22:41:07.3844516Z",
      name: "apimgmtst6mtxxxxxxxx.blob.core.windows.net",
      status: "success",
    },
    {
      error: "",
      lastStatusChange: "2018-06-13T20:31:07.0968711Z",
      lastUpdated: "2018-06-13T22:41:09.5094848Z",
      name: "n20fxxx.database.windows.net",
      status: "success",
    },
  ],
  dnsServers: ["100.78.90.70"],
};

const SAMPLE_BY_LOCATION: readonly NetworkStatusContractByLocation[] = [
  { location: "North Central US", networkStatus: SAMPLE_NETWORK_STATUS },
  {
    location: "South Central US",
    networkStatus: { ...SAMPLE_NETWORK_STATUS, dnsServers: ["100.92.34.14"] },
  },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/locations/{locationName}/networkstatus`,
      `GET ${SERVICE_TEMPLATE}/networkstatus`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "NetworkStatus_ListByLocation",
      "NetworkStatus_ListByService",
    ]);
  });
});

describe("OrchidClient", () => {
  test("networkStatusListByService decodes the list and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_BY_LOCATION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const result = await client.networkStatusListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(result).toEqual(SAMPLE_BY_LOCATION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/networkstatus`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("networkStatusListByLocation encodes path segments and honours apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    const status = await client.networkStatusListByLocation({
      resourceGroupName: "rg one",
      serviceName: "svc",
      locationName: "North Central US",
      apiVersion: "2019-01-01",
    });
    expect(status).toEqual(SAMPLE_NETWORK_STATUS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/locations/North%20Central%20US/networkstatus")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(SAMPLE_BY_LOCATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.networkStatusListByService({
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(result).toEqual(SAMPLE_BY_LOCATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkStatusListByLocation({
        resourceGroupName: "rg1",
        serviceName: "svc",
        locationName: "West US",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.networkStatusListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.networkStatusListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/networkstatus")).toThrow(
      "Unsupported protocol"
    );

    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.networkStatusListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects empty path parameters and keeps unknown placeholders intact", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() => client.resolvePath("/{serviceName}/networkstatus", { serviceName: "" })).toThrow(
      "Path parameter must not be empty"
    );
    expect(client.resolvePath("/{serviceName}/networkstatus", {})).toBe(
      "/{serviceName}/networkstatus"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/locations/{locationName}/networkstatus`,
      `GET ${SERVICE_TEMPLATE}/networkstatus`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_status_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_BY_LOCATION));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "network_status_list_by_service");
    if (!tool) {
      throw new Error("network_status_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_BY_LOCATION);
  });

  test("network_status_list_by_location handler runs through the server", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("network_status_list_by_location", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      locationName: "West US",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_NETWORK_STATUS);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/locations/West%20US/networkstatus")).toBe(
      true
    );
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("network_status_list_by_location", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_status_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-apimanagement-apimnetworkstatus-2019-01-01-swagger"
    );
  });
});
