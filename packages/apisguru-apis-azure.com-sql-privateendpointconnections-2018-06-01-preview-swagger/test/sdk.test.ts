import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const mockFetch = (
  responder: (request: RecordedRequest) => Response | Promise<Response>
): { fetch: typeof fetch; requests: RecordedRequest[] } => {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return responder(request);
  }) as typeof fetch;
  return { fetch: impl, requests };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const basePath = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "Default",
  serverName: "test-svr",
};

const connectionPath = {
  ...basePath,
  privateEndpointConnectionName: "private-endpoint-connection-name",
};

const connectionPayload = {
  id: `/subscriptions/${basePath.subscriptionId}/resourceGroups/Default/providers/Microsoft.Sql/servers/test-svr/privateEndpointConnections/private-endpoint-connection-name`,
  name: "private-endpoint-connection-name",
  type: "Microsoft.Sql/servers/privateEndpointConnections",
  properties: {
    privateEndpoint: {
      id: "/subscriptions/55555555-6666-7777-8888-999999999999/resourceGroups/Default-Network/providers/Microsoft.Network/privateEndpoints/private-endpoint-name",
    },
    privateLinkServiceConnectionState: {
      status: "Approved",
      description: "Auto-approved",
      actionsRequired: "None",
    },
    provisioningState: "Ready",
  },
};

const collectionPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/privateEndpointConnections";

const itemPath = `${collectionPath}/{privateEndpointConnectionName}`;

const expectedBase =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default/providers/Microsoft.Sql/servers/test-svr/privateEndpointConnections";

describe("SDK client", () => {
  it("exposes a complete endpoint manifest for the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(pairs).toContain(`GET ${collectionPath}`);
    expect(pairs).toContain(`GET ${itemPath}`);
    expect(pairs).toContain(`PUT ${itemPath}`);
    expect(pairs).toContain(`DELETE ${itemPath}`);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("lists private endpoint connections with api-version and bearer auth", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [connectionPayload], nextLink: null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.PrivateEndpointConnections_ListByServer({ path: basePath });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(expectedBase);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("gets a single connection using encoded path parameters", async () => {
    const { fetch, requests } = mockFetch(() => json(connectionPayload));
    const client = createClient({ fetch });
    const response = await client.PrivateEndpointConnections_Get({
      path: { ...basePath, privateEndpointConnectionName: "name with space/slash" },
    });
    expect((response.data as { name: string }).name).toBe("private-endpoint-connection-name");
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/privateEndpointConnections/name%20with%20space%2Fslash")).toBe(
      true
    );
    expect(requests[0]?.method).toBe("GET");
  });

  it("approves a connection by sending a JSON body on PUT", async () => {
    const { fetch, requests } = mockFetch(() => json(connectionPayload));
    const client = createClient({ fetch });
    const response = await client.PrivateEndpointConnections_CreateOrUpdate({
      path: connectionPath,
      body: {
        properties: {
          privateLinkServiceConnectionState: { status: "Approved", description: "Auto-approved" },
        },
      },
    });
    expect(response.status).toBe(200);
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({
      properties: {
        privateLinkServiceConnectionState: { status: "Approved", description: "Auto-approved" },
      },
    });
  });

  it("deletes a connection and tolerates an accepted response", async () => {
    const { fetch, requests } = mockFetch(
      () => new Response(null, { status: 202, headers: { "retry-after": "0" } })
    );
    const client = createClient({ fetch });
    const response = await client.PrivateEndpointConnections_Delete({ path: connectionPath });
    expect(response.status).toBe(202);
    expect(response.data).toBeUndefined();
    expect(requests[0]?.method).toBe("DELETE");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("PrivateEndpointConnections_Get", {
        path: { ...basePath, privateEndpointConnectionName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "privateEndpointConnectionName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json(connectionPayload);
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.PrivateEndpointConnections_Get({ path: connectionPath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("surfaces error status metadata after exhausting the retry budget", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ error: { code: "ResourceNotFound" } }, 503)
    );
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    const failure = client.PrivateEndpointConnections_ListByServer({ path: basePath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 503 });
    expect(requests).toHaveLength(2);
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5 });
    await expect(client.PrivateEndpointConnections_Get({ path: connectionPath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves an async token provider once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.PrivateEndpointConnections_ListByServer({ path: basePath }),
      client.PrivateEndpointConnections_ListByServer({ path: basePath }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
  });

  it("invokes the list tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response = await server.callTool("sql_private_endpoint_connections_list_by_server", {
      path: basePath,
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(expectedBase);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("forwards the connection name and body for create-or-update", async () => {
    const { fetch, requests } = mockFetch(() => json(connectionPayload));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("sql_private_endpoint_connections_create_or_update", {
      path: connectionPath,
      body: {
        properties: {
          privateLinkServiceConnectionState: { status: "Rejected", description: "Not needed" },
        },
      },
    });
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    const url = new URL(request?.url ?? "");
    expect(url.pathname.endsWith("/privateEndpointConnections/private-endpoint-connection-name")).toBe(
      true
    );
    expect(JSON.parse(request?.body ?? "{}")).toEqual({
      properties: {
        privateLinkServiceConnectionState: { status: "Rejected", description: "Not needed" },
      },
    });
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const deleteTool = MCP_TOOLS.find(
      (tool) => tool.operationId === "PrivateEndpointConnections_Delete"
    );
    expect(deleteTool).toBeDefined();
    await expect(deleteTool?.handler({ path: basePath })).rejects.toThrow();
    const listTool = MCP_TOOLS.find(
      (tool) => tool.operationId === "PrivateEndpointConnections_ListByServer"
    );
    await expect(listTool?.handler({ path: basePath, unexpected: true })).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.name.startsWith("sql_private_endpoint_connections_"))).toBe(
      true
    );
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
