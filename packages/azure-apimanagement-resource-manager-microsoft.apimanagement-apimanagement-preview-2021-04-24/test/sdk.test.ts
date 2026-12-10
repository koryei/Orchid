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

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const CONNECTIONS = `${SERVICE}/privateEndpointConnections`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/privateEndpointConnections`,
      `GET ${SERVICE_TEMPLATE}/privateEndpointConnections/{privateEndpointConnectionName}`,
      `PUT ${SERVICE_TEMPLATE}/privateEndpointConnections/{privateEndpointConnectionName}`,
      `DELETE ${SERVICE_TEMPLATE}/privateEndpointConnections/{privateEndpointConnectionName}`,
      `GET ${SERVICE_TEMPLATE}/privateLinkResources`,
      `GET ${SERVICE_TEMPLATE}/privateLinkResources/{privateLinkSubResourceName}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPrivateEndpointConnections sends api-version and bearer auth", async () => {
    const payload = { value: [{ id: "c1", name: "c1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "tok" });
    await expect(client.listPrivateEndpointConnections(SCOPE)).resolves.toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONNECTIONS);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPrivateEndpointConnection encodes the connection name in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "c1" }));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    await client.getPrivateEndpointConnection({
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      privateEndpointConnectionName: "conn 1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONNECTIONS}/conn%201`);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
  });

  test("createOrUpdatePrivateEndpointConnection PUTs the JSON body", async () => {
    const body = {
      properties: { privateLinkServiceConnectionState: { status: "Approved", description: "ok" } },
    };
    const { fetch, calls } = mockFetch(() => json({ id: "c1", properties: body.properties }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePrivateEndpointConnection({
      ...SCOPE,
      privateEndpointConnectionName: "c1",
      body,
    });
    expect(result.id).toBe("c1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deletePrivateEndpointConnection resolves on 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deletePrivateEndpointConnection({ ...SCOPE, privateEndpointConnectionName: "c1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("private link resource helpers hit both link resource paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/privateLinkResources")
        ? json({ value: [{ name: "sqlServer" }] })
        : json({ name: "sqlServer", properties: { groupId: "sqlServer" } })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listPrivateLinkResources(SCOPE);
    expect(list.value?.[0]?.name).toBe("sqlServer");
    const one = await client.getPrivateLinkResource({ ...SCOPE, privateLinkSubResourceName: "sqlServer" });
    expect(one.properties?.groupId).toBe("sqlServer");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE}/privateLinkResources/sqlServer`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPrivateEndpointConnections(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPrivateEndpointConnections(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPrivateEndpointConnections(SCOPE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPrivateEndpointConnections(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects traversal segments and missing subscription ids", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getPrivateEndpointConnection({
        ...SCOPE,
        privateEndpointConnectionName: "../escape",
      })
    ).rejects.toThrow("Invalid path parameter");
    await expect(
      client.listPrivateEndpointConnections({ resourceGroupName: "rg-1", serviceName: "apim-1" })
    ).rejects.toThrow("subscriptionId is required");
  });

  test("rejects non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(CONNECTIONS)).toThrow("Unsupported protocol");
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
      client.listPrivateEndpointConnections(SCOPE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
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
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "c1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoint_connection_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"c1\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("create_or_update tool forwards the body and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_endpoint_connection_create_or_update", {
      ...SCOPE,
      privateEndpointConnectionName: "c1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_endpoint_connection_create_or_update", {
      ...SCOPE,
      privateEndpointConnectionName: "c1",
      body: { properties: { privateLinkServiceConnectionState: { status: "Approved" } } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("delete and get link resource tools run end to end", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("privateLinkResources/sqlServer")
        ? json({ name: "sqlServer" })
        : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const removed = await server.callTool("private_endpoint_connection_delete", {
      ...SCOPE,
      privateEndpointConnectionName: "c1",
    });
    expect(removed.isError).toBeUndefined();
    const link = await server.callTool("private_endpoint_connection_get_private_link_resource", {
      ...SCOPE,
      privateLinkSubResourceName: "sqlServer",
    });
    expect(link.content[0]?.text).toBe("{\"name\":\"sqlServer\"}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
