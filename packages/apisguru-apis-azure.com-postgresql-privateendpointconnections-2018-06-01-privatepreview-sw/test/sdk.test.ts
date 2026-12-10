import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SUB = "00000000-1111-2222-3333-444444444444";
const CONNECTION: PrivateEndpointConnection = {
  id: "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.DBforPostgreSQL/servers/test-svr/privateEndpointConnections/name",
  name: "private-endpoint-connection-name",
  type: "Microsoft.DBforPostgreSQL/servers/privateEndpointConnections",
  properties: {
    privateEndpoint: {
      id: "/subscriptions/peer/resourceGroups/Default-Network/providers/Microsoft.Network/privateEndpoints/pe",
    },
    privateLinkServiceConnectionState: {
      status: "Approved",
      description: "Auto-approved",
      actionsRequired: "None",
    },
    provisioningState: "Ready",
  },
};

const BASE_PATH = `/subscriptions/${SUB}/resourceGroups/Default/providers/Microsoft.DBforPostgreSQL/servers/test-svr/privateEndpointConnections`;

const connectionParams = {
  subscriptionId: SUB,
  resourceGroupName: "Default",
  serverName: "test-svr",
  privateEndpointConnectionName: "name",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path.split("/servers/")[1]}`)).toEqual([
      "GET {serverName}/privateEndpointConnections",
      "DELETE {serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "GET {serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "PATCH {serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "PUT {serverName}/privateEndpointConnections/{privateEndpointConnectionName}",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/subscriptions/{subscriptionId}/"))).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("PrivateEndpointConnections_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByServer hits the list path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONNECTION] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listByServer({
      subscriptionId: SUB,
      resourceGroupName: "Default",
      serverName: "test-svr",
    });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-privatepreview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes path segments and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.get({
      ...connectionParams,
      privateEndpointConnectionName: "pe name/1",
    });
    expect(result.name).toBe("private-endpoint-connection-name");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATH}/pe%20name%2F1`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdate(connectionParams, {
      properties: {
        privateLinkServiceConnectionState: { status: "Approved", description: "Approved by user" },
      },
    });
    expect(result.properties?.provisioningState).toBe("Ready");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: {
        privateLinkServiceConnectionState: { status: "Approved", description: "Approved by user" },
      },
    });
  });

  test("updateTags patches the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch });
    await client.updateTags(connectionParams, { tags: { env: "prod" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("delete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.delete(connectionParams);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(CONNECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(connectionParams)).resolves.toEqual(CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listByServer({ subscriptionId: SUB, resourceGroupName: "Default", serverName: "test-svr" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listByServer({ subscriptionId: SUB, resourceGroupName: "Default", serverName: "test-svr" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(connectionParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listByServer(
        { subscriptionId: SUB, resourceGroupName: "Default", serverName: "test-svr" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch"
    );
  });

  test("encodes path parameters and blocks traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildPath("/subscriptions/{id}", { id: "a/b" })).toBe("/subscriptions/a%2Fb");
    expect(() => client.buildPath("/subscriptions/{id}", { id: "." })).toThrow("Invalid path segment");
    expect(() => client.buildPath("/subscriptions/{id}", { id: ".." })).toThrow("Invalid path segment");
    expect(() => client.buildPath("/subscriptions/{id}", {})).toThrow("Missing path parameter");
  });

  test("blocks CRLF header injection and requires a subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.get(connectionParams)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
    const noSub = new OrchidClient({ fetch });
    await expect(noSub.get({ ...connectionParams, subscriptionId: "" })).rejects.toThrow(
      "Missing subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONNECTION] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_private_endpoint_connections_by_server");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: "Default",
      serverName: "test-svr",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_private_endpoint_connection", {
      subscriptionId: SUB,
      resourceGroupName: "Default",
      serverName: "test-svr",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_private_endpoint_connection", connectionParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("put and patch handlers forward structured payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const put = await server.callTool("create_or_update_private_endpoint_connection", {
      ...connectionParams,
      connection: {
        properties: {
          privateLinkServiceConnectionState: { status: "Rejected", description: "Not needed" },
        },
      },
    });
    expect(put.isError).toBeUndefined();
    const patch = await server.callTool("update_private_endpoint_connection_tags", {
      ...connectionParams,
      tags: { team: "data" },
    });
    expect(patch.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { team: "data" } });
  });

  test("delete handler and unknown tool results", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_private_endpoint_connection", connectionParams);
    expect(deleted.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
