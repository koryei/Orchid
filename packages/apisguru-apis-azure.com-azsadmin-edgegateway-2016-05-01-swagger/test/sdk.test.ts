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
  "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/edgeGateways";
const ITEM_PATH = `${COLLECTION_PATH}/AzS-Gwy01`;
const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/edgeGateways";

const GATEWAY = {
  id: `/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/edgeGateways/AzS-Gwy01`,
  location: "local",
  name: "local/AzS-Gwy01",
  properties: {
    availableCapacity: 100000000,
    numberOfConnections: 0,
    state: "Active",
    totalCapacity: 100000000,
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/edgeGateways",
};

const GATEWAY_LIST = {
  value: [GATEWAY],
  nextLink: `https://adminmanagement.local.azurestack.external${COLLECTION_PATH}?page=2`,
};

function client(fetch: FetchLike, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    accessToken: "token-value",
    subscriptionId: "sub-1",
    resourceGroupName: "System.local",
    location: "local",
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${COLLECTION_TEMPLATE}/{edgeGateway}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("edgeGatewaysList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const result = await client(fetch).edgeGatewaysList();
    expect(result).toEqual(GATEWAY_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("edgeGatewaysList forwards the OData filter and per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await client(fetch).edgeGatewaysList({ filter: "state eq 'Active'", apiVersion: "2019-08-08" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Active'");
    expect(url.searchParams.get("api-version")).toBe("2019-08-08");
  });

  test("edgeGatewaysGet appends the encoded edgeGateway segment", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const result = await client(fetch).edgeGatewaysGet({ edgeGateway: "AzS Gwy/01" });
    expect(result).toEqual(GATEWAY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/AzS%20Gwy%2F01`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("per-call path parameters override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    await client(fetch, { subscriptionId: undefined }).edgeGatewaysGet({
      subscriptionId: "sub-2",
      resourceGroupName: "Other.rg",
      location: "other",
      edgeGateway: "Gwy02",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-2/resourceGroups/Other.rg/providers/Microsoft.Fabric.Admin/fabricLocations/other/edgeGateways/Gwy02"
    );
  });

  test("missing required path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(client(fetch, { subscriptionId: undefined }).edgeGatewaysList()).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("supports a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await client(fetch, {
      baseUrl: "https://example.test/",
      accessToken: undefined,
      headers: { "x-ms-client-request-id": "abc" },
    }).edgeGatewaysList();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY_LIST)
    );
    await expect(client(fetch, { baseDelayMs: 1, maxRetries: 2 }).edgeGatewaysList()).resolves.toEqual(
      GATEWAY_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const error = await client(fetch, { baseDelayMs: 1, maxRetries: 1 })
      .edgeGatewaysGet({ edgeGateway: "AzS-Gwy01" })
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
    await expect(
      client(fetch, { maxRetries: 3 }).edgeGatewaysList()
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch, { maxRetries: 0 }).edgeGatewaysList()).rejects.toThrow(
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
      client(fetchImpl, { maxRetries: 0 }).edgeGatewaysList({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const instance = createClient({ baseUrl: "ftp://example.test" });
    expect(() => instance.buildUrl(COLLECTION_TEMPLATE)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await expect(
      client(fetch, { headers: { "x-bad": "a\r\nb" } }).edgeGatewaysList()
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${COLLECTION_TEMPLATE}/{edgeGateway}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("edge_gateways_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "edge_gateways_list");
    if (!tool) {
      throw new Error("edge_gateways_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
    expect(calls).toHaveLength(1);
  });

  test("edge_gateways_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("edge_gateways_get", { edgeGateway: "AzS-Gwy01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("edge_gateways_list", { apiVersion: "not-a-date" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("edge_gateways_get", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("edge_gateways_list", {});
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
