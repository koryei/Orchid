import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MySqlPrivateEndpointConnectionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PrivateEndpointConnection,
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
const RESOURCE_GROUP = "Default";
const SERVER = "test-svr";
const CONNECTION = "private-endpoint-connection-name";

const connection: PrivateEndpointConnection = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforMySQL/servers/${SERVER}/privateEndpointConnections/${CONNECTION}`,
  name: CONNECTION,
  type: "Microsoft.DBforMySQL/servers/privateEndpointConnections",
  properties: {
    privateEndpoint: {
      id: "/subscriptions/55555555-6666-7777-8888-999999999999/resourceGroups/Default-Network/providers/Microsoft.Network/privateEndpoints/private-endpoint-name",
    },
    privateLinkServiceConnectionState: {
      actionsRequired: "None",
      description: "Auto-approved",
      status: "Approved",
    },
    provisioningState: "Ready",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateEndpointConnections",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MySqlPrivateEndpointConnectionsClient", () => {
  test("listByServer targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [connection], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MySqlPrivateEndpointConnectionsClient({ fetch, token: "secret-token" });
    const result = await client.listByServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforMySQL/servers/${SERVER}/privateEndpointConnections`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get encodes the connection name and resolves a single resource", async () => {
    const { fetch, calls } = mockFetch(() => json(connection));
    const client = createClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, CONNECTION);
    expect(result).toEqual(connection);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/privateEndpointConnections/${CONNECTION}`)).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(connection, 200));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      SERVER,
      CONNECTION,
      connection
    );
    expect(result).toEqual(connection);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(connection);
  });

  test("updateTags patches with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(connection));
    const client = createClient({ fetch });
    const result = await client.updateTags(SUBSCRIPTION, RESOURCE_GROUP, SERVER, CONNECTION, {
      tags: { env: "prod" },
    });
    expect(result).toEqual(connection);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("delete resolves on 204 and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(
      client.delete(SUBSCRIPTION, RESOURCE_GROUP, SERVER, CONNECTION)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [connection] })
    );
    const client = new MySqlPrivateEndpointConnectionsClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = await client.listByServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    expect(result.value).toHaveLength(1);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new MySqlPrivateEndpointConnectionsClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const failure = await failing
      .get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, CONNECTION)
      .then(() => null, (err: unknown) => err);
    expect(failure instanceof ApiError).toBe(true);
    if (failure instanceof ApiError) {
      expect(failure.status).toBe(503);
      expect(failure.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new MySqlPrivateEndpointConnectionsClient({
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(traversal.get(SUBSCRIPTION, "..", SERVER, CONNECTION)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new MySqlPrivateEndpointConnectionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() =>
      new MySqlPrivateEndpointConnectionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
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

  test("list_by_server handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [connection] }));
    const tools = createMcpTools(new MySqlPrivateEndpointConnectionsClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "private_endpoint_connections_list_by_server"
    );
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [connection] });
    expect(calls[0]?.method).toBe("GET");
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new MySqlPrivateEndpointConnectionsClient({ fetch }));
    const invalid = await server.callTool("private_endpoint_connections_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      privateEndpointConnectionName: CONNECTION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_endpoint_connections_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      privateEndpointConnectionName: CONNECTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(connection));
    const server = createMcpServer(new MySqlPrivateEndpointConnectionsClient({ fetch }));
    const result = await server.callTool("private_endpoint_connections_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      privateEndpointConnectionName: CONNECTION,
      body: {
        properties: {
          privateLinkServiceConnectionState: { status: "Approved", description: "ok" },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: {
        privateLinkServiceConnectionState: { status: "Approved", description: "ok" },
      },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
