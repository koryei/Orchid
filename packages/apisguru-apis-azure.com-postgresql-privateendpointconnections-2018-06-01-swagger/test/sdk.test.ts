import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionListResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const CONNECTION: PrivateEndpointConnection = {
  id: "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.DBforPostgreSQL/servers/test-svr/privateEndpointConnections/pec-name",
  name: "pec-name",
  type: "Microsoft.DBforPostgreSQL/servers/privateEndpointConnections",
  properties: {
    privateEndpoint: { id: "/subscriptions/sub2/resourceGroups/net/providers/Microsoft.Network/privateEndpoints/pe" },
    privateLinkServiceConnectionState: { actionsRequired: "None", description: "Auto-approved", status: "Approved" },
    provisioningState: "Ready",
  },
};

const LIST_RESULT: PrivateEndpointConnectionListResult = { value: [CONNECTION] };

const BASE_PARAMS = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "Default",
  serverName: "test-svr",
};

const CONNECTION_NAME = "private-endpoint-connection-name";

const COLLECTION_PATH =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default" +
  "/providers/Microsoft.DBforPostgreSQL/servers/test-svr/privateEndpointConnections";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    const collection =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
      "/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections";
    const connection = `${collection}/{privateEndpointConnectionName}`;
    expect(keys).toEqual([
      `GET ${collection}`,
      `DELETE ${connection}`,
      `GET ${connection}`,
      `PATCH ${connection}`,
      `PUT ${connection}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByServer hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointConnectionsListByServer(BASE_PARAMS);
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = createClient({ fetch });
    const result = await client.privateEndpointConnectionsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg name",
      serverName: "srv/name",
      privateEndpointConnectionName: "pec name",
    });
    expect(result).toEqual(CONNECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20name" +
        "/providers/Microsoft.DBforPostgreSQL/servers/srv%2Fname" +
        "/privateEndpointConnections/pec%20name"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("get sends the bearer token and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-value", headers: { "x-ms-client": "orchid" } });
    await client.privateEndpointConnectionsGet({ ...BASE_PARAMS, privateEndpointConnectionName: CONNECTION_NAME });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("x-ms-client")).toBe("orchid");
  });

  test("createOrUpdate issues PUT with the connection body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointConnectionsCreateOrUpdate({
      ...BASE_PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
      connection: CONNECTION,
    });
    expect(result).toEqual(CONNECTION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION);
  });

  test("updateTags issues PATCH with the tags object", async () => {
    const tagged: PrivateEndpointConnection = { ...CONNECTION, name: "tagged" };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointConnectionsUpdateTags({
      ...BASE_PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
      tags: { env: "test" },
    });
    expect(result.name).toBe("tagged");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("delete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.privateEndpointConnectionsDelete({
      ...BASE_PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONNECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.privateEndpointConnectionsGet({ ...BASE_PARAMS, privateEndpointConnectionName: CONNECTION_NAME })
    ).resolves.toEqual(CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.privateEndpointConnectionsListByServer(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.privateEndpointConnectionsListByServer(BASE_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.privateEndpointConnectionsListByServer(BASE_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/privateEndpointConnections")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.privateEndpointConnectionsListByServer({ ...BASE_PARAMS, serverName: "" })
    ).toThrow("Missing required path parameter");
    expect(client.buildUrl("/x", { "api-version": "2018-06-01" }).searchParams.get("api-version")).toBe(
      "2018-06-01"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, headers: { "x-trace": "value\r\nx-evil: 1" }, maxRetries: 0 });
    await expect(client.privateEndpointConnectionsListByServer(BASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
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
    await expect(
      client.privateEndpointConnectionsListByServer(BASE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
        "/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
        "/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/privateEndpointConnections" +
        "/{privateEndpointConnectionName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoint_connections_list_by_server");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(BASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("get tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_endpoint_connections_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("private_endpoint_connections_get", {
      ...BASE_PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update and update_tags handlers forward payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("private_endpoint_connections_create_or_update", {
      ...BASE_PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
      connection: CONNECTION,
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const patched = await server.callTool("private_endpoint_connections_update_tags", {
      ...BASE_PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
      tags: { team: "db" },
    });
    expect(patched.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { team: "db" } });
  });

  test("delete handler deletes and serializes the empty result; unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("private_endpoint_connections_delete", {
      ...BASE_PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
