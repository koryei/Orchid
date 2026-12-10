import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VirtualNetworksList,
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

const VIRTUAL_NETWORKS_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminVirtualNetworks";
const VIRTUAL_NETWORKS_PATH =
  "/subscriptions/sub-1/providers/Microsoft.Network.Admin/adminVirtualNetworks";

const VIRTUAL_NETWORK_LIST: VirtualNetworksList = {
  nextLink:
    "https://adminmanagement.local.azurestack.external/subscriptions/sub-1/providers/Microsoft.Network.Admin/adminVirtualNetworks?$skip=1",
  value: [
    {
      id: "/subscriptions/sub-1/providers/Microsoft.Network.Admin/adminVirtualNetworks/TestVirtualNetwork",
      location: "",
      name: "TestVirtualNetwork",
      properties: {
        configurationState: {
          hostErrors: [],
          lastUpdatedTime: "2017-10-12T15:24:47.4985673-07:00",
          status: "Success",
          virtualNetworkInterfaceErrors: [],
        },
        provisioningState: "Succeeded",
        subscriptionId: "sub-1",
        tenantResourceUri:
          "/subscriptions/sub-1/resourceGroups/GreatResource/providers/Microsoft.Network/virtualNetworks/TestVirtualNetwork",
      },
      tags: { env: "test" },
      type: "Microsoft.Network.Admin/adminVirtualNetworks",
    },
  ],
};

const LIST_PARAMS = { subscriptionId: "sub-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${VIRTUAL_NETWORKS_TEMPLATE}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("VirtualNetworks_List");
  });
});

describe("OrchidClient", () => {
  test("virtualNetworksList hits the admin virtual networks path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksList(LIST_PARAMS);
    expect(result).toEqual(VIRTUAL_NETWORK_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(VIRTUAL_NETWORKS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes the subscription segment and forwards every OData query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.virtualNetworksList({
      subscriptionId: "sub 1",
      apiVersion: "2016-05-01",
      filter: "provisioningState eq 'Succeeded'",
      orderBy: "name asc",
      top: "10",
      skip: "5",
      inlineCount: "allpages",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%201/providers/Microsoft.Network.Admin/adminVirtualNetworks");
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("provisioningState eq 'Succeeded'");
    expect(url.searchParams.get("$orderBy")).toBe("name asc");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$inlineCount")).toBe("allpages");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.virtualNetworksList(LIST_PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VIRTUAL_NETWORK_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworksList(LIST_PARAMS)).resolves.toEqual(VIRTUAL_NETWORK_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworksList(LIST_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "subscription not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.virtualNetworksList(LIST_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "subscription not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworksList(LIST_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/adminVirtualNetworks")).toThrow("Unsupported protocol");
    expect(() => client.virtualNetworksList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualNetworksList(LIST_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${VIRTUAL_NETWORKS_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list");
    if (!tool) {
      throw new Error("virtual_networks_list tool missing");
    }
    const result = await tool.handler({ ...LIST_PARAMS, filter: "provisioningState eq 'Succeeded'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VIRTUAL_NETWORK_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe(
      "provisioningState eq 'Succeeded'"
    );
  });

  test("virtual_networks_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_networks_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_networks_list", LIST_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(VIRTUAL_NETWORK_LIST)).fetch })
    );
    const ok = await server.callTool("virtual_networks_list", LIST_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(VIRTUAL_NETWORK_LIST));
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("virtual_networks_list");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
