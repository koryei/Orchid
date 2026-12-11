import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, expandPath } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  authorization: string | null;
  contentType: string | null;
  body: string | null;
}

const recorded: Recorded[] = [];
let throttle = 0;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const server = Bun.serve({
  port: 0,
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const body = request.method === "GET" || request.method === "DELETE" ? null : await request.text();
    recorded.push({
      method: request.method,
      pathname: url.pathname,
      search: url.searchParams,
      authorization: request.headers.get("authorization"),
      contentType: request.headers.get("content-type"),
      body,
    });

    if (throttle > 0) {
      throttle -= 1;
      return json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, {
        "Retry-After": "0",
      });
    }

    const pathname = url.pathname;
    if (pathname.endsWith("/privateEndpointConnections")) {
      return json({ value: [{ id: "pec1", name: "pec1" }], nextLink: "https://next.test/1" });
    }
    if (pathname.endsWith("/privateLinkResources")) {
      return json({ value: [{ id: "link1", name: "link1" }] });
    }
    if (pathname.includes("/privateLinkResources/")) {
      return json({ id: "link1", name: "link1", properties: { groupId: "apim" } });
    }
    if (request.method === "DELETE") {
      return new Response(null, { status: 204 });
    }
    if (request.method === "PUT") {
      return json({ id: "pec1", name: "pec1", properties: { provisioningState: "Succeeded" } });
    }
    return json({
      id: "pec1",
      name: "pec1",
      properties: { privateLinkServiceConnectionState: { status: "Approved" } },
    });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

afterAll(() => {
  server.stop(true);
});

function client(extra: { maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    accessToken: "token-value",
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const serviceParams = { subscriptionId: "sub1", resourceGroupName: "rg1", serviceName: "apim1" };
const connectionParams = { ...serviceParams, privateEndpointConnectionName: "pec1" };
const linkParams = { ...serviceParams, privateLinkSubResourceName: "link1" };
const SERVICE_PREFIX =
  "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apim1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONNECTION_TEMPLATE = `${SERVICE_TEMPLATE}/privateEndpointConnections/{privateEndpointConnectionName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/privateEndpointConnections`,
      `GET ${CONNECTION_TEMPLATE}`,
      `PUT ${CONNECTION_TEMPLATE}`,
      `DELETE ${CONNECTION_TEMPLATE}`,
      `GET ${SERVICE_TEMPLATE}/privateLinkResources`,
      `GET ${SERVICE_TEMPLATE}/privateLinkResources/{privateLinkSubResourceName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("expandPath rejects missing and empty parameters", () => {
    expect(expandPath("/a/{b}", { b: "x y" })).toBe("/a/x%20y");
    expect(() => expandPath("/a/{b}", {})).toThrow("Missing required path parameter: b");
    expect(() => expandPath("/a/{b}", { b: "" })).toThrow("Missing required path parameter: b");
  });
});

describe("OrchidClient", () => {
  test("listByService issues a GET with api-version and bearer token", async () => {
    recorded.length = 0;
    const result = await client().listByService(serviceParams);
    expect(result.value?.[0]?.name).toBe("pec1");
    expect(result.nextLink).toBe("https://next.test/1");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.pathname).toBe(`${SERVICE_PREFIX}/privateEndpointConnections`);
    expect(recorded[0]?.search.get("api-version")).toBe("2023-05-01-preview");
    expect(recorded[0]?.authorization).toBe("Bearer token-value");
  });

  test("getByName decodes one private endpoint connection", async () => {
    recorded.length = 0;
    const connection = await client().getByName(connectionParams);
    expect(connection.properties?.privateLinkServiceConnectionState?.status).toBe("Approved");
    expect(recorded[0]?.pathname).toBe(`${SERVICE_PREFIX}/privateEndpointConnections/pec1`);
  });

  test("createOrUpdate sends a PUT with a JSON body", async () => {
    recorded.length = 0;
    const body = {
      properties: { privateLinkServiceConnectionState: { status: "Approved", description: "ok" } },
    };
    const result = await client().createOrUpdate(connectionParams, body);
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.contentType).toContain("application/json");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteConnection issues a DELETE and resolves", async () => {
    recorded.length = 0;
    await expect(client().deleteConnection(connectionParams)).resolves.toBeUndefined();
    expect(recorded[0]?.method).toBe("DELETE");
    expect(recorded[0]?.pathname).toBe(`${SERVICE_PREFIX}/privateEndpointConnections/pec1`);
  });

  test("private link resources list and get", async () => {
    recorded.length = 0;
    const listed = await client().listPrivateLinkResources(serviceParams);
    expect(listed.value?.[0]?.id).toBe("link1");
    const single = await client().getPrivateLinkResource(linkParams);
    expect(single.properties?.groupId).toBe("apim");
    expect(recorded[0]?.pathname).toBe(`${SERVICE_PREFIX}/privateLinkResources`);
    expect(recorded[1]?.pathname).toBe(`${SERVICE_PREFIX}/privateLinkResources/link1`);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    recorded.length = 0;
    throttle = 1;
    const result = await client({ maxRetries: 2 }).listByService(serviceParams);
    expect(result.value).toHaveLength(1);
    expect(recorded).toHaveLength(2);
  });

  test("surfaces ApiError once retries are exhausted", async () => {
    recorded.length = 0;
    throttle = 5;
    const error = await client({ maxRetries: 1 })
      .listByService(serviceParams)
      .catch((err: unknown) => err);
    throttle = 0;
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(recorded).toHaveLength(2);
  });

  test("rejects unsupported protocols before fetching", () => {
    const offline = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => offline.buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("encodes path segments so traversal cannot escape the resource path", async () => {
    recorded.length = 0;
    await client().getByName({ ...connectionParams, privateEndpointConnectionName: "../secret" });
    expect(recorded[0]?.pathname).toBe(`${SERVICE_PREFIX}/privateEndpointConnections/..%2Fsecret`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK call against the mock server", async () => {
    recorded.length = 0;
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("private_endpoint_connection_list_by_service", serviceParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("pec1");
    expect(recorded[0]?.pathname).toBe(`${SERVICE_PREFIX}/privateEndpointConnections`);
  });

  test("create_or_update tool forwards the request body", async () => {
    recorded.length = 0;
    const result = await createMcpServer(client()).callTool(
      "private_endpoint_connection_create_or_update",
      {
        ...connectionParams,
        body: { properties: { privateLinkServiceConnectionState: { status: "Rejected" } } },
      }
    );
    expect(result.isError).toBeUndefined();
    expect(recorded[0]?.method).toBe("PUT");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      properties: { privateLinkServiceConnectionState: { status: "Rejected" } },
    });
  });

  test("invalid input and unknown tools return error results", async () => {
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("private_endpoint_connection_get_by_name", {});
    expect(invalid.isError).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
