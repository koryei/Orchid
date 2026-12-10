import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PrivateEndpointsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PrivateEndpoint,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const ENDPOINT_NAME = "testPe";
const ENDPOINT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/privateEndpoints`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PrivateEndpointsClient", () => {
  test("listAvailablePrivateEndpointTypes targets the management host with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Provider/resourceType" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PrivateEndpointsClient({ fetch, token: "secret-token" });
    const result = await client.listAvailablePrivateEndpointTypes(SUBSCRIPTION, "eastus");
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/eastus/availablePrivateEndpointTypes`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listPrivateEndpointsBySubscription and listPrivateEndpoints hit the documented paths", async () => {
    const list = { value: [{ name: ENDPOINT_NAME }] };
    const { fetch, calls } = mockFetch(() => json(list));
    const client = createClient({ fetch });
    expect(await client.listPrivateEndpointsBySubscription(SUBSCRIPTION)).toEqual(list);
    expect(await client.listPrivateEndpoints(SUBSCRIPTION, RESOURCE_GROUP)).toEqual(list);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/privateEndpoints`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(ENDPOINT_PATH);
  });

  test("listAvailablePrivateEndpointTypesByResourceGroup keeps both path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new PrivateEndpointsClient({ fetch });
    await client.listAvailablePrivateEndpointTypesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, "westus2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/locations/westus2/availablePrivateEndpointTypes`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("getPrivateEndpoint forwards $expand and decodes the resource", async () => {
    const endpoint: PrivateEndpoint = {
      id: `${ENDPOINT_PATH}/${ENDPOINT_NAME}`,
      location: "eastus",
      name: ENDPOINT_NAME,
      properties: { provisioningState: "Succeeded" },
    };
    const { fetch, calls } = mockFetch(() => json(endpoint));
    const client = createClient({ fetch });
    const result = await client.getPrivateEndpoint(SUBSCRIPTION, RESOURCE_GROUP, ENDPOINT_NAME, "subnets");
    expect(result).toEqual(endpoint);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ENDPOINT_PATH}/${ENDPOINT_NAME}`);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("createOrUpdatePrivateEndpoint sends a JSON body and deletePrivateEndpoint resolves on 202", async () => {
    const body: PrivateEndpoint = {
      location: "eastus",
      properties: {
        subnet: { id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet/subnets/sn" },
        privateLinkServiceConnections: [
          {
            properties: {
              groupIds: ["groupIdFromResource"],
              privateLinkServiceId:
                "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateLinkServices/pls",
              requestMessage: "Please approve my connection.",
            },
          },
        ],
      },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(body, 201) : new Response(null, { status: 202, headers: { Location: "https://poll" } })
    );
    const client = createClient({ fetch });
    expect(await client.createOrUpdatePrivateEndpoint(SUBSCRIPTION, RESOURCE_GROUP, ENDPOINT_NAME, body)).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    await expect(
      client.deletePrivateEndpoint(SUBSCRIPTION, RESOURCE_GROUP, ENDPOINT_NAME)
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const endpoints = { value: [{ name: ENDPOINT_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(endpoints)
    );
    const client = new PrivateEndpointsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPrivateEndpoints(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(endpoints);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PrivateEndpointsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listPrivateEndpoints(SUBSCRIPTION, RESOURCE_GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PrivateEndpointsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPrivateEndpoint(SUBSCRIPTION, "..", ENDPOINT_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PrivateEndpointsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listPrivateEndpointsBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new PrivateEndpointsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("private_endpoints_get handler executes the SDK call", async () => {
    const endpoint = { name: ENDPOINT_NAME, properties: { provisioningState: "Succeeded" } };
    const { fetch } = mockFetch(() => json(endpoint));
    const tools = createMcpTools(new PrivateEndpointsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoints_get");
    if (!tool) {
      throw new Error("private_endpoints_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      privateEndpointName: ENDPOINT_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(endpoint));
  });

  test("private_endpoints_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PrivateEndpointsClient({ fetch }));
    const invalid = await server.callTool("private_endpoints_get", { subscriptionId: "", resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_endpoints_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      privateEndpointName: ENDPOINT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("private_endpoints_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENDPOINT_NAME }));
    const server = createMcpServer(new PrivateEndpointsClient({ fetch }));
    const result = await server.callTool("private_endpoints_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      privateEndpointName: ENDPOINT_NAME,
      body: { location: "eastus", properties: { provisioningState: "Succeeded" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { provisioningState: "Succeeded" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
