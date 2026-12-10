import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  APPLICATION_LIST,
  APPLICATION_PATH,
  APPLICATION_RESOURCE,
  APP,
  APP_TYPE,
  APP_TYPE_LIST,
  APP_TYPE_PATH,
  APP_TYPE_RESOURCE,
  APP_TYPE_VERSION_LIST,
  APP_TYPE_VERSION_PATH,
  APP_TYPE_VERSION_RESOURCE,
  CLUSTER,
  CLUSTER_PATH,
  ERROR_BODY,
  OPERATIONS,
  RESOURCE_GROUP,
  SERVICE,
  SERVICE_LIST,
  SERVICE_PATH,
  SERVICE_RESOURCE,
  SUB_ID,
  VERSION,
} from "./fixtures";

const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const APP_TYPE_TEMPLATE = `${CLUSTER_TEMPLATE}/applicationTypes/{applicationTypeName}`;
const APP_TYPE_VERSION_TEMPLATE = `${APP_TYPE_TEMPLATE}/versions/{version}`;
const APPLICATION_TEMPLATE = `${CLUSTER_TEMPLATE}/applications/{applicationName}`;
const SERVICE_TEMPLATE = `${APPLICATION_TEMPLATE}/services/{serviceName}`;

interface Recorded {
  url: URL;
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
      url,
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

const CLUSTER_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER } as const;
const APP_TYPE_PARAMS = { ...CLUSTER_PARAMS, applicationTypeName: APP_TYPE } as const;
const APP_TYPE_VERSION_PARAMS = { ...APP_TYPE_PARAMS, version: VERSION } as const;
const APPLICATION_PARAMS = { ...CLUSTER_PARAMS, applicationName: APP } as const;
const SERVICE_PARAMS = { ...APPLICATION_PARAMS, serviceName: SERVICE } as const;

function camelOperationId(operationId: string): string {
  const joined = operationId.replace(/_/g, "");
  return joined.charAt(0).toLowerCase() + joined.slice(1);
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(19);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.ServiceFabric/operations");
    expect(keys).toContain(`GET ${APPLICATION_TEMPLATE}`);
    expect(keys).toContain(`PUT ${SERVICE_TEMPLATE}`);
    expect(keys).toContain(`GET ${APP_TYPE_VERSION_TEMPLATE}`);
  });

  test("every manifest entry is reachable through a client method", () => {
    const methodNames = new Set(
      Object.getOwnPropertyNames(OrchidClient.prototype).filter(
        (name) =>
          name !== "constructor" &&
          name !== "buildUrl" &&
          name !== "resolveToken" &&
          name !== "request" &&
          name !== "retryDelay"
      )
    );
    expect(methodNames.size).toBe(19);
    for (const entry of SDK_ENDPOINTS) {
      expect(methodNames.has(camelOperationId(entry.operationId))).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("applicationTypes CRUD shares the application type path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("/applicationTypes")) return json(APP_TYPE_LIST);
      return json(APP_TYPE_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.applicationTypesList(CLUSTER_PARAMS);
    expect(list.value).toHaveLength(1);
    await client.applicationTypesGet(APP_TYPE_PARAMS);
    await client.applicationTypesCreate(APP_TYPE_PARAMS, { location: "eastus", tags: { a: "b" } });
    await client.applicationTypesDelete(APP_TYPE_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${CLUSTER_PATH}/applicationTypes`);
    expect(calls[1]?.url.pathname).toBe(APP_TYPE_PATH);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ location: "eastus", tags: { a: "b" } });
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("applicationTypeVersions CRUD uses the versions sub-path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 202 });
      if (url.pathname.endsWith("/versions")) return json(APP_TYPE_VERSION_LIST);
      return json(APP_TYPE_VERSION_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    await client.applicationTypeVersionsList(APP_TYPE_PARAMS);
    await client.applicationTypeVersionsGet(APP_TYPE_VERSION_PARAMS);
    await client.applicationTypeVersionsCreate(APP_TYPE_VERSION_PARAMS, {
      properties: { appPackageUrl: "http://example.test/MyAppType" },
    });
    await client.applicationTypeVersionsDelete(APP_TYPE_VERSION_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${APP_TYPE_PATH}/versions`);
    expect(calls[1]?.url.pathname).toBe(APP_TYPE_VERSION_PATH);
    expect(calls[3]?.url.pathname).toBe(APP_TYPE_VERSION_PATH);
  });

  test("applications CRUD covers list, get, put, patch and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("/applications")) return json(APPLICATION_LIST);
      return json(APPLICATION_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.applicationsList(CLUSTER_PARAMS);
    expect(list.value).toHaveLength(1);
    await client.applicationsGet(APPLICATION_PARAMS);
    await client.applicationsCreate(APPLICATION_PARAMS, { properties: { typeName: APP_TYPE } });
    await client.applicationsUpdate(APPLICATION_PARAMS, { properties: { minimumNodes: 2 } });
    await client.applicationsDelete(APPLICATION_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${CLUSTER_PATH}/applications`);
    expect(calls.slice(1).every((call) => call.url.pathname === APPLICATION_PATH)).toBe(true);
  });

  test("services CRUD covers list, get, put, patch and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("/services")) return json(SERVICE_LIST);
      return json(SERVICE_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.servicesList(APPLICATION_PARAMS);
    expect(list.value).toHaveLength(1);
    await client.servicesGet(SERVICE_PARAMS);
    await client.servicesCreate(SERVICE_PARAMS, { properties: { serviceKind: "Stateless" } });
    await client.servicesUpdate(SERVICE_PARAMS, { properties: { serviceKind: "Stateless" } });
    await client.servicesDelete(SERVICE_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${APPLICATION_PATH}/services`);
    expect(calls.slice(1).every((call) => call.url.pathname === SERVICE_PATH)).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "null")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(APPLICATION_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.applicationsGet(APPLICATION_PARAMS)).resolves.toEqual(APPLICATION_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for 404 without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.servicesGet(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual(ERROR_BODY);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" }, maxRetries: 0 });
    await expect(client.servicesGet(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(APP_TYPE_RESOURCE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.applicationTypesGet(APP_TYPE_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
  });

  test("tool names are unique and snake_case", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z][a-z0-9_]*$/.test(name)).toBe(true);
    }
  });

  test("applications_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(APPLICATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applications_list");
    if (!tool) {
      throw new Error("applications_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(APPLICATION_LIST));
  });

  test("services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_BODY, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      applicationName: APP,
      serviceName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      applicationName: APP,
      serviceName: SERVICE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("application type and version tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("/versions") ? json(APP_TYPE_VERSION_LIST) : json(APP_TYPE_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER };
    const types = await server.callTool("application_types_list", base);
    expect(types.isError).toBeUndefined();
    const versions = await server.callTool("application_type_versions_list", {
      ...base,
      applicationTypeName: APP_TYPE,
    });
    expect(versions.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CLUSTER_PATH}/applicationTypes`,
      `${APP_TYPE_PATH}/versions`,
    ]);
  });

  test("service write tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVICE_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      applicationName: APP,
      serviceName: SERVICE,
    };
    const created = await server.callTool("services_create", {
      ...base,
      service: { properties: { serviceKind: "Stateless" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("services_update", {
      ...base,
      service: { properties: { serviceKind: "Stateless" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("services_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === SERVICE_PATH)).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(SERVICE_LIST.value).toHaveLength(1);
  });
});
