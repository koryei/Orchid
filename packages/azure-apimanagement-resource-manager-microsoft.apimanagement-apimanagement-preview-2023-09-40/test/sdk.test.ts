import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionListResult,
  type PrivateLinkResource,
  type PrivateLinkResourceListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

type Responder = (recorded: Recorded, call: number) => Response | Promise<Response>;

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

const running: MockServer[] = [];

function startServer(responder: Responder): MockServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const body = await request.text();
      const recorded: Recorded = {
        url: new URL(request.url),
        method: request.method,
        headers: new Headers(request.headers),
        body: body.length > 0 ? body : null,
      };
      calls.push(recorded);
      return responder(recorded, calls.length);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SERVICE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const CONNECTION = { ...SERVICE, privateEndpointConnectionName: "conn-1" };
const LINK = { ...SERVICE, privateLinkSubResourceName: "link-1" };
const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONNECTIONS_TEMPLATE = `${SERVICE_TEMPLATE}/privateEndpointConnections`;
const CONNECTION_TEMPLATE = `${CONNECTIONS_TEMPLATE}/{privateEndpointConnectionName}`;
const LINKS_TEMPLATE = `${SERVICE_TEMPLATE}/privateLinkResources`;
const LINK_TEMPLATE = `${LINKS_TEMPLATE}/{privateLinkSubResourceName}`;

const CONNECTION_BODY: PrivateEndpointConnection = {
  id: "/subscriptions/sub-1/privateEndpointConnections/conn-1",
  properties: {
    privateEndpoint: { id: "/subscriptions/sub-1/privateEndpoints/pe-1" },
    privateLinkServiceConnectionState: { status: "Approved", description: "ok" },
  },
};

const CONNECTION_LIST: PrivateEndpointConnectionListResult = {
  value: [CONNECTION_BODY],
  nextLink: "https://example.test/next",
};

const LINK_RESOURCE: PrivateLinkResource = {
  id: "/subscriptions/sub-1/privateLinkResources/link-1",
  name: "link-1",
  properties: { groupId: "Gateway", requiredMembers: ["Gateway"] },
};

const LINK_LIST: PrivateLinkResourceListResult = { value: [LINK_RESOURCE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${CONNECTIONS_TEMPLATE}`,
      `GET ${CONNECTION_TEMPLATE}`,
      `PUT ${CONNECTION_TEMPLATE}`,
      `DELETE ${CONNECTION_TEMPLATE}`,
      `GET ${LINKS_TEMPLATE}`,
      `GET ${LINK_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient against a local mock server", () => {
  test("listByService sends api-version and bearer auth to the right path", async () => {
    const mock = startServer(() => json(CONNECTION_LIST));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, accessToken: "token-123" });
    const result = await client.privateEndpointConnectionsListByService(SERVICE);
    expect(result).toEqual(CONNECTION_LIST);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/privateEndpointConnections`);
    expect(mock.calls[0]?.url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(mock.calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getByName interpolates and encodes the connection name", async () => {
    const mock = startServer(() => json(CONNECTION_BODY));
    const client = createClient({ baseUrl: mock.baseUrl });
    const result = await client.privateEndpointConnectionsGetByName({
      ...SERVICE,
      privateEndpointConnectionName: "conn 1",
    });
    expect(result).toEqual(CONNECTION_BODY);
    expect(mock.calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/privateEndpointConnections/conn%201`);
    expect(mock.calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const mock = startServer(() => json(CONNECTION_BODY, 201));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const result = await client.privateEndpointConnectionsCreateOrUpdate(CONNECTION, {
      properties: { privateLinkServiceConnectionState: { status: "Approved" } },
    });
    expect(result).toEqual(CONNECTION_BODY);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      properties: { privateLinkServiceConnectionState: { status: "Approved" } },
    });
  });

  test("delete resolves undefined for 204 No Content", async () => {
    const mock = startServer(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    await expect(client.privateEndpointConnectionsDelete(CONNECTION)).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/privateEndpointConnections/conn-1`);
  });

  test("private link resource list and get hit their nested paths", async () => {
    const mock = startServer((recorded) =>
      recorded.url.pathname.endsWith("/privateLinkResources") ? json(LINK_LIST) : json(LINK_RESOURCE)
    );
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const list = await client.privateLinkResourcesList(SERVICE);
    const single = await client.privateLinkResourcesGet(LINK);
    expect(list).toEqual(LINK_LIST);
    expect(single).toEqual(LINK_RESOURCE);
    expect(mock.calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/privateLinkResources`);
    expect(mock.calls[1]?.url.pathname).toBe(`${SERVICE_PATH}/privateLinkResources/link-1`);
  });

  test("honours an api-version override passed per call", async () => {
    const mock = startServer(() => json(CONNECTION_LIST));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    await client.privateEndpointConnectionsListByService(SERVICE, { apiVersion: "2024-01-01" });
    expect(mock.calls[0]?.url.searchParams.get("api-version")).toBe("2024-01-01");
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const mock = startServer((_recorded, call) =>
      call === 1
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
        : json(CONNECTION_BODY)
    );
    const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.privateEndpointConnectionsGetByName(CONNECTION)).resolves.toEqual(CONNECTION_BODY);
    expect(mock.calls).toHaveLength(2);
  });

  test("retries network failures and surfaces ApiError when 503 retries are exhausted", async () => {
    const mock = startServer(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.privateLinkResourcesGet(LINK).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const mock = startServer(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 3 });
    await expect(client.privateEndpointConnectionsDelete(CONNECTION)).rejects.toThrow("HTTP 404");
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = startServer(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    await expect(client.privateLinkResourcesList(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = startServer(() => json(CONNECTION_LIST));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.privateEndpointConnectionsListByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const mock = startServer(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return json(CONNECTION_LIST);
    });
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const pending = client.privateEndpointConnectionsListByService(SERVICE, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toBeDefined();
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and serialises the result", async () => {
    const mock = startServer(() => json(CONNECTION_LIST));
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl }));
    const tool = tools.find((entry) => entry.name === "private_endpoint_connections_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(SERVICE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONNECTION_LIST));
  });

  test("create_or_update forwards the validated body", async () => {
    const mock = startServer(() => json(CONNECTION_BODY, 201));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const result = await server.callTool("private_endpoint_connections_create_or_update", {
      ...CONNECTION,
      body: { properties: { privateLinkServiceConnectionState: { status: "Approved" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      properties: { privateLinkServiceConnectionState: { status: "Approved" } },
    });
  });

  test("validates input and reports HTTP failures as error results", async () => {
    const mock = startServer(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const invalid = await server.callTool("private_endpoint_connections_get_by_name", {
      ...CONNECTION,
      serviceName: "1invalid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_endpoint_connections_get_by_name", CONNECTION);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete tool returns a summary and the link tool reaches the nested path", async () => {
    const mock = startServer((recorded) =>
      recorded.method === "DELETE" ? new Response(null, { status: 200 }) : json(LINK_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const deleted = await server.callTool("private_endpoint_connections_delete", CONNECTION);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("Private endpoint connection deleted");
    const link = await server.callTool("private_endpoint_connections_get_private_link_resource", LINK);
    expect(link.isError).toBeUndefined();
    expect(mock.calls[1]?.url.pathname).toBe(`${SERVICE_PATH}/privateLinkResources/link-1`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const mock = startServer(() => json(CONNECTION_LIST));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
