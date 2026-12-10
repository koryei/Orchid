import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
const BY_LOCATION_TEMPLATE = `${SERVICE_TEMPLATE}/locations/{locationName}/networkstatus`;
const BY_SERVICE_TEMPLATE = `${SERVICE_TEMPLATE}/networkstatus`;

const SAMPLE_NETWORK_STATUS: NetworkStatusContract = {
  connectivityStatus: [
    {
      error: "",
      lastStatusChange: "2017-04-13T19:39:53.5543347Z",
      lastUpdated: "2017-06-01T23:13:07.9054516Z",
      name: "apimgmtstxaleb7.blob.core.windows.net",
      status: "success",
    },
    {
      error: "",
      lastStatusChange: "2017-04-13T19:39:53.7262408Z",
      lastUpdated: "2017-06-01T23:13:08.1242042Z",
      name: "apimgmtstxaleb7.file.core.windows.net",
      status: "success",
    },
  ],
  dnsServers: ["10.20.32.69", "10.20.237.143"],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${BY_LOCATION_TEMPLATE}`,
      `GET ${BY_SERVICE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "NetworkStatus_ListByLocation",
      "NetworkStatus_ListByService",
    ]);
  });
});

describe("OrchidClient", () => {
  test("networkStatusListByService decodes the payload and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const result = await client.networkStatusListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(result).toEqual(SAMPLE_NETWORK_STATUS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/networkstatus`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("networkStatusListByLocation encodes locationName into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.networkStatusListByLocation({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      locationName: "East Asia",
    });
    expect(result).toEqual(SAMPLE_NETWORK_STATUS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/locations/East%20Asia/networkstatus`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("encodes path segments and honours an explicit apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    const status = await client.networkStatusListByService({
      resourceGroupName: "rg one",
      serviceName: "svc-1",
      apiVersion: "2017-03-01",
    });
    expect(status).toEqual(SAMPLE_NETWORK_STATUS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/service/svc-1/networkstatus")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("rejects empty path parameters", async () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    await expect(
      client.networkStatusListByService({ resourceGroupName: "", serviceName: "svc" })
    ).rejects.toThrow("Path parameter must not be empty");
    await expect(
      client.networkStatusListByLocation({
        resourceGroupName: "rg1",
        serviceName: "svc",
        locationName: "",
      })
    ).rejects.toThrow("Path parameter must not be empty");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
        : json(SAMPLE_NETWORK_STATUS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.networkStatusListByService({
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(result).toEqual(SAMPLE_NETWORK_STATUS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "ServiceUnavailable", message: "try later" }, 503)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkStatusListByService({ resourceGroupName: "rg1", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "try later" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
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
      client.networkStatusListByLocation({
        resourceGroupName: "rg1",
        serviceName: "svc",
        locationName: "East Asia",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/networkstatus")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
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
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${BY_LOCATION_TEMPLATE}`,
      `GET ${BY_SERVICE_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_status_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "network_status_list_by_service");
    if (!tool) {
      throw new Error("network_status_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_NETWORK_STATUS);
    expect(calls).toHaveLength(1);
  });

  test("network_status_list_by_location handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "network_status_list_by_location");
    if (!tool) {
      throw new Error("network_status_list_by_location tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      locationName: "East Asia",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_NETWORK_STATUS);
    expect(calls[0]?.url).toContain("/locations/East%20Asia/networkstatus");
  });

  test("server callTool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("network_status_list_by_service", {
      resourceGroupName: "rg1",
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
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(SAMPLE_NETWORK_STATUS)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
