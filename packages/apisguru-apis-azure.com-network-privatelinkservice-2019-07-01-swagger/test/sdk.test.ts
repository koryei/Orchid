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
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const SUB = "0000-sub";
const RG = "rg1";
const SERVICE = "testPls";
const CONNECTION = "testPlePeConnection";
const PLS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices";
const PLS_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/privateLinkServices`;
const CONNECTION_PATH = `${PLS_PATH}/${SERVICE}/privateEndpointConnections/${CONNECTION}`;

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(`GET ${PLS_TEMPLATE}`);
    expect(keys).toContain(`PUT ${PLS_TEMPLATE}/{serviceName}`);
    expect(keys).toContain(`DELETE ${PLS_TEMPLATE}/{serviceName}/privateEndpointConnections/{peConnectionName}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("PrivateLinkServices_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list() expands path params, adds api-version and decodes JSON", async () => {
    const payload = { value: [{ id: `${PLS_PATH}/${SERVICE}`, name: SERVICE }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.list({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PLS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get() forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SERVICE, properties: { fqdns: ["a"] } }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const service = await client.get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      expand: "connections",
    });
    expect(service.name).toBe(SERVICE);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`${PLS_PATH}/${SERVICE}`);
    expect(url.searchParams.get("$expand")).toBe("connections");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdate() sends a PUT with a JSON body", async () => {
    const body = { location: "eastus", properties: { fqdns: ["fqdn1"] } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: SERVICE }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      body,
    });
    expect(created.name).toBe(SERVICE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("checkPrivateLinkServiceVisibility() posts the alias body", async () => {
    const { fetch, calls } = mockFetch(() => json({ visible: true }));
    const client = new OrchidClient({ fetch });
    const visibility = await client.checkPrivateLinkServiceVisibility({
      subscriptionId: SUB,
      location: "westus",
      body: { privateLinkServiceAlias: "alias.example" },
    });
    expect(visibility.visible).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/locations/westus/checkPrivateLinkServiceVisibility`
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ privateLinkServiceAlias: "alias.example" });
  });

  test("delete() resolves void for an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(`${PLS_PATH}/${SERVICE}`);
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .updatePrivateEndpointConnection({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        peConnectionName: CONNECTION,
        body: { properties: { privateLinkServiceConnectionState: { status: "Approved" } } },
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects a missing path parameter before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.list({ subscriptionId: "", resourceGroupName: RG })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects non-HTTP base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SERVICE, id: "id-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "PrivateLinkServices_Get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(String(result.content[0]?.text))).toEqual({ name: SERVICE, id: "id-1" });
    expect(calls[0]?.url.pathname).toBe(`${PLS_PATH}/${SERVICE}`);
  });

  test("rejects invalid input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("private_link_services_list", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_link_services_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete connection tool returns an empty success payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("private_link_services_delete_private_endpoint_connection", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      peConnectionName: CONNECTION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("");
    expect(calls[0]?.url.pathname).toBe(CONNECTION_PATH);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
