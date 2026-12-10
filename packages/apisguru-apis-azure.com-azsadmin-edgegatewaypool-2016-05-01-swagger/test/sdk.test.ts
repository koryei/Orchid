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

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/edgeGatewayPools";
const ITEM_PATH = `${COLLECTION_PATH}/{edgeGatewayPool}`;
const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const POOL = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/edgeGatewayPools/default`,
  location: "local",
  name: "default",
  properties: {
    edgeGateways: ["local/AzS-Gwy01"],
    gatewayCapacityKiloBitsPerSecond: 100000000,
    gatewayType: "S2sIPsec",
    numberOfGateways: 1,
    publicIpAddress: "00000000-5555-0000-0001-000000000000",
    redundantGatewayCount: 0,
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/edgeGatewayPools",
};

const POOL_LIST = {
  value: [POOL],
  nextLink: `https://adminmanagement.local.azurestack.external${COLLECTION_PATH}?page=2`,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${COLLECTION_PATH}`,
      `GET ${ITEM_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "EdgeGatewayPools_List",
      "EdgeGatewayPools_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listEdgeGatewayPools expands path parameters and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listEdgeGatewayPools({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
    });
    expect(result).toEqual(POOL_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/edgeGatewayPools`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listEdgeGatewayPools forwards the OData filter and api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listEdgeGatewayPools({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
      filter: "name eq 'default'",
      apiVersion: "2019-08-08",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'default'");
    expect(url.searchParams.get("api-version")).toBe("2019-08-08");
  });

  test("getEdgeGatewayPool hits the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch });
    const pool = await client.getEdgeGatewayPool({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
      edgeGatewayPool: "default",
    });
    expect(pool).toEqual(POOL);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/edgeGatewayPools/default")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("supports a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.listEdgeGatewayPools({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POOL_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listEdgeGatewayPools({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
    });
    expect(result).toEqual(POOL_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getEdgeGatewayPool({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "System.local",
        location: "local",
        edgeGatewayPool: "default",
      })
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
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    expect(
      client.listEdgeGatewayPools({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "System.local",
        location: "local",
      })
    ).rejects.toThrow("HTTP 401");
    await Bun.sleep(0);
    expect(calls).toHaveLength(1);
  });

  test("404 responses are reported as ApiError", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client
      .getEdgeGatewayPool({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "System.local",
        location: "local",
        edgeGatewayPool: "nope",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    expect(
      client.listEdgeGatewayPools({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "System.local",
        location: "local",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    expect(
      client.listEdgeGatewayPools(
        { subscriptionId: SUBSCRIPTION_ID, resourceGroupName: "System.local", location: "local" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/edgeGatewayPools")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    expect(
      client.listEdgeGatewayPools({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "System.local",
        location: "local",
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    await Bun.sleep(0);
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.listEdgeGatewayPools({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "../../etc/passwd",
        location: "local",
      })
    ).toThrow("Invalid path parameter");
    expect(() =>
      client.getEdgeGatewayPool({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "System.local",
        location: "local",
        edgeGatewayPool: "..",
      })
    ).toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${COLLECTION_PATH}`,
      `GET ${ITEM_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("edge_gateway_pools_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "edge_gateway_pools_list");
    if (!tool) {
      throw new Error("edge_gateway_pools_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POOL_LIST));
    expect(calls).toHaveLength(1);
  });

  test("edge_gateway_pools_get handler returns the pool payload", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("edge_gateway_pools_get", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
      edgeGatewayPool: "default",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POOL));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/edgeGatewayPools/default")).toBe(true);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("edge_gateway_pools_list", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
      apiVersion: "not-a-date",
    });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("edge_gateway_pools_list", { location: "local" });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("edge_gateway_pools_get", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "System.local",
      location: "local",
      edgeGatewayPool: "default",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-azsadmin-edgegatewaypool-2016-05-01-swagger"
    );
  });
});
