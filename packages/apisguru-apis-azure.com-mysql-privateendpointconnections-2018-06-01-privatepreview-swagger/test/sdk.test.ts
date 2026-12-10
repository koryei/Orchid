import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "Default";
const SERVER = "test-svr";
const CONNECTION = "private-endpoint-connection-name";

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateEndpointConnections";
const TEMPLATE_ITEM = `${TEMPLATE_PATH}/{privateEndpointConnectionName}`;
const BASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforMySQL/servers/${SERVER}/privateEndpointConnections`;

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

function clientWith(fetch: FetchLike, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serverName: SERVER,
    ...extra,
  });
}

const sampleConnection = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforMySQL/servers/${SERVER}/privateEndpointConnections/${CONNECTION}`,
  name: CONNECTION,
  type: "Microsoft.DBforMySQL/servers/privateEndpointConnections",
  properties: {
    privateEndpoint: {
      id: "/subscriptions/x/resourceGroups/Default-Network/providers/Microsoft.Network/privateEndpoints/pe",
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `DELETE ${TEMPLATE_ITEM}`,
      `GET ${TEMPLATE_ITEM}`,
      `PATCH ${TEMPLATE_ITEM}`,
      `PUT ${TEMPLATE_ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByServer hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleConnection] }));
    const page = await clientWith(fetch).listByServer();
    expect(page.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-privatepreview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes the connection name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleConnection));
    const result = await clientWith(fetch, { accessToken: "token-value" }).get({
      privateEndpointConnectionName: "name with space",
    });
    expect(result.name).toBe(CONNECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATH}/name%20with%20space`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdate sends the PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleConnection, 201));
    const body = {
      properties: { privateLinkServiceConnectionState: { status: "Approved", description: "ok" } },
    };
    const result = await clientWith(fetch).createOrUpdate({
      privateEndpointConnectionName: CONNECTION,
      body,
    });
    expect(result?.name).toBe(CONNECTION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateTags sends a PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleConnection));
    await clientWith(fetch).updateTags({
      privateEndpointConnectionName: CONNECTION,
      body: { tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/${CONNECTION}`);
  });

  test("delete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    await expect(
      clientWith(fetch).delete({ privateEndpointConnectionName: CONNECTION })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const page = await clientWith(fetch, { baseDelayMs: 1, maxRetries: 2 }).listByServer();
    expect(page.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const error = await clientWith(fetch, { baseDelayMs: 1, maxRetries: 1 })
      .listByServer()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    await expect(clientWith(fetch, { maxRetries: 3 }).listByServer()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(clientWith(fetch, { maxRetries: 0 }).listByServer()).rejects.toThrow(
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
      clientWith(fetchImpl, { maxRetries: 0 }).listByServer({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("builds URLs from path parameters and rejects non-http protocols", () => {
    const client = createClient({ subscriptionId: SUBSCRIPTION });
    const url = client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUBSCRIPTION });
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}`);
    expect(() => client.buildUrl("/x/{subscriptionId}", {})).toThrow(
      "Missing required parameter: subscriptionId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x", {})).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_ITEM}`,
      `PUT ${TEMPLATE_ITEM}`,
      `PATCH ${TEMPLATE_ITEM}`,
      `DELETE ${TEMPLATE_ITEM}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleConnection] }));
    const tools = createMcpTools(clientWith(fetch));
    const tool = tools.find((entry) => entry.name === "private_endpoint_connections_list_by_server");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(clientWith(fetch));
    const invalid = await server.callTool("private_endpoint_connections_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_endpoint_connections_get", {
      privateEndpointConnectionName: CONNECTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, patch and delete tools reach the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(sampleConnection)
    );
    const server = createMcpServer(clientWith(fetch));
    const created = await server.callTool("private_endpoint_connections_create_or_update", {
      privateEndpointConnectionName: CONNECTION,
      body: {
        properties: { privateLinkServiceConnectionState: { status: "Approved", description: "ok" } },
      },
    });
    expect(created.isError).toBeUndefined();
    const patched = await server.callTool("private_endpoint_connections_update_tags", {
      privateEndpointConnectionName: CONNECTION,
      tags: { env: "test" },
    });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("private_endpoint_connections_delete", {
      privateEndpointConnectionName: CONNECTION,
    });
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
