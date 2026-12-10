import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  MariaDbPrivateEndpointConnectionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  COLLECTION_PATH,
  COLLECTION_PATH_TEMPLATE,
  CONNECTION_PARAMS,
  CONNECTION_PATH_TEMPLATE,
  OPENAPI_OPERATIONS,
  SERVER_PARAMS,
} from "./fixtures";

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

const connectionResource = {
  id: `/subscriptions/${SERVER_PARAMS.subscriptionId}/resourceGroups/Default/providers/Microsoft.DBforMariaDB/servers/test-svr/privateEndpointConnections/private-endpoint-connection-name`,
  name: "private-endpoint-connection-name",
  type: "Microsoft.DBforMariaDB/servers/privateEndpointConnections",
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(
      OPENAPI_OPERATIONS
    );
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("PrivateEndpointConnections_"))).toBe(
      true
    );
  });
});

describe("MariaDbPrivateEndpointConnectionsClient", () => {
  test("listByServer hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [connectionResource] }));
    const client = new MariaDbPrivateEndpointConnectionsClient({ fetch });
    const result = await client.listByServer(SERVER_PARAMS);
    expect(result.value?.[0]?.name).toBe("private-endpoint-connection-name");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get resolves the connection path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(connectionResource));
    const client = createClient({ fetch });
    const result = await client.get(CONNECTION_PARAMS);
    expect(result.properties?.provisioningState).toBe("Ready");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${COLLECTION_PATH}/private-endpoint-connection-name`
    );
  });

  test("createOrUpdate sends a PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(connectionResource, 202));
    const client = new MariaDbPrivateEndpointConnectionsClient({ fetch });
    const body = {
      properties: {
        privateLinkServiceConnectionState: {
          status: "Approved",
          description: "Approved by johndoe@contoso.com",
        },
      },
    };
    await client.createOrUpdate(CONNECTION_PARAMS, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateTags sends a PATCH with tags and deleteConnection sends a DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(connectionResource)
    );
    const client = new MariaDbPrivateEndpointConnectionsClient({ fetch });
    const tagged = await client.updateTags(CONNECTION_PARAMS, { tags: { env: "test" } });
    expect(tagged.name).toBe("private-endpoint-connection-name");
    await expect(client.deleteConnection(CONNECTION_PARAMS)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new MariaDbPrivateEndpointConnectionsClient({
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(
      client.get({ ...CONNECTION_PARAMS, privateEndpointConnectionName: "../secret" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/servers/{serverName}/privateEndpointConnections", {})
    ).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new MariaDbPrivateEndpointConnectionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
    const client = new MariaDbPrivateEndpointConnectionsClient({
      baseUrl: "https://example.test/base",
    });
    expect(client.buildUrl("/x").toString()).toBe(
      `https://example.test/base/x?api-version=${API_VERSION}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces 503 as ApiError", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ message: "down" }, 503)
    );
    const client = new MariaDbPrivateEndpointConnectionsClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listByServer(SERVER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const client = new MariaDbPrivateEndpointConnectionsClient({
      fetch: notFound.fetch,
      maxRetries: 3,
    });
    await expect(client.get(CONNECTION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new MariaDbPrivateEndpointConnectionsClient({
      fetch: malformed.fetch,
      maxRetries: 0,
    });
    await expect(client2.listByServer(SERVER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("forwards headers, aborts via caller signal and blocks CRLF injection", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new MariaDbPrivateEndpointConnectionsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listByServer(SERVER_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const bad = new MariaDbPrivateEndpointConnectionsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(bad.listByServer(SERVER_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("renders both documented path templates", () => {
    const client = new MariaDbPrivateEndpointConnectionsClient();
    const collection = client.buildUrl(COLLECTION_PATH_TEMPLATE, SERVER_PARAMS);
    const single = client.buildUrl(CONNECTION_PATH_TEMPLATE, CONNECTION_PARAMS);
    expect(collection.pathname).toBe(COLLECTION_PATH);
    expect(single.pathname).toBe(`${COLLECTION_PATH}/private-endpoint-connection-name`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      OPENAPI_OPERATIONS
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [connectionResource] }));
    const tools = createMcpTools(new MariaDbPrivateEndpointConnectionsClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "private_endpoint_connections_list_by_server"
    );
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(SERVER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  test("create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const mcp = createMcpServer(
      new MariaDbPrivateEndpointConnectionsClient({ fetch, maxRetries: 0 })
    );
    const invalid = await mcp.callTool("private_endpoint_connections_create_or_update", {
      ...CONNECTION_PARAMS,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const traversal = await mcp.callTool("private_endpoint_connections_get", {
      ...CONNECTION_PARAMS,
      privateEndpointConnectionName: "../secret",
    });
    expect(traversal.isError).toBe(true);
    const failure = await mcp.callTool("private_endpoint_connections_get", CONNECTION_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete and update_tags handlers call the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(connectionResource)
    );
    const mcp = createMcpServer(new MariaDbPrivateEndpointConnectionsClient({ fetch }));
    const deleted = await mcp.callTool("private_endpoint_connections_delete", CONNECTION_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    const tagged = await mcp.callTool("private_endpoint_connections_update_tags", {
      ...CONNECTION_PARAMS,
      body: { tags: { env: "test" } },
    });
    expect(tagged.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("unknown tools error and listTools covers every endpoint", async () => {
    const mcp = createMcpServer(
      new MariaDbPrivateEndpointConnectionsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(mcp.version).toBe(API_VERSION);
  });
});
