import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  APPLICATION,
  APPLICATION_LIST,
  APPLICATION_NAME,
  APPLICATION_PATH,
  APPLICATION_TYPE,
  APPLICATION_TYPE_LIST,
  APPLICATION_TYPE_VERSION,
  APPLICATION_TYPE_VERSION_LIST,
  APP_TYPE_NAME,
  APP_TYPE_VERSION,
  CLUSTER_NAME,
  CLUSTER_PATH,
  OPERATION_LIST,
  RESOURCE_GROUP,
  SERVICE,
  SERVICE_LIST,
  SERVICE_NAME,
  SERVICE_PATH,
  SUB_ID,
  TYPE_PATH,
  VERSION_PATH,
} from "./fixtures";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

function empty(status = 202): Response {
  return new Response(null, { status });
}

const CLUSTER_PARAMS = { resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER_NAME } as const;
const APPLICATION_PARAMS = { ...CLUSTER_PARAMS, applicationName: APPLICATION_NAME } as const;
const SERVICE_PARAMS = { ...APPLICATION_PARAMS, serviceName: SERVICE_NAME } as const;
const API_VERSION = "2019-03-01-preview";

const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const TYPE_TEMPLATE = `${CLUSTER_TEMPLATE}/applicationTypes/{applicationTypeName}`;
const VERSION_TEMPLATE = `${TYPE_TEMPLATE}/versions/{version}`;
const APPLICATION_TEMPLATE = `${CLUSTER_TEMPLATE}/applications/{applicationName}`;
const SERVICE_TEMPLATE = `${APPLICATION_TEMPLATE}/services/{serviceName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.ServiceFabric/operations",
      `GET ${CLUSTER_TEMPLATE}/applicationTypes`,
      `DELETE ${TYPE_TEMPLATE}`,
      `GET ${TYPE_TEMPLATE}`,
      `PUT ${TYPE_TEMPLATE}`,
      `GET ${TYPE_TEMPLATE}/versions`,
      `DELETE ${VERSION_TEMPLATE}`,
      `GET ${VERSION_TEMPLATE}`,
      `PUT ${VERSION_TEMPLATE}`,
      `GET ${CLUSTER_TEMPLATE}/applications`,
      `DELETE ${APPLICATION_TEMPLATE}`,
      `GET ${APPLICATION_TEMPLATE}`,
      `PATCH ${APPLICATION_TEMPLATE}`,
      `PUT ${APPLICATION_TEMPLATE}`,
      `GET ${APPLICATION_TEMPLATE}/services`,
      `DELETE ${SERVICE_TEMPLATE}`,
      `GET ${SERVICE_TEMPLATE}`,
      `PATCH ${SERVICE_TEMPLATE}`,
      `PUT ${SERVICE_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(19);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("application type CRUD interpolates the cluster and type into the path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return empty(204);
      }
      if (init?.method === "PUT") {
        return json(APPLICATION_TYPE);
      }
      return url.pathname.endsWith("/applicationTypes") ? json(APPLICATION_TYPE_LIST) : json(APPLICATION_TYPE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listApplicationTypes(CLUSTER_PARAMS);
    expect(listed.value).toHaveLength(1);
    const got = await client.getApplicationType({ ...CLUSTER_PARAMS, applicationTypeName: APP_TYPE_NAME });
    expect(got.properties?.provisioningState).toBe("Succeeded");
    await client.createApplicationType({ ...CLUSTER_PARAMS, applicationTypeName: APP_TYPE_NAME }, APPLICATION_TYPE);
    await client.deleteApplicationType({ ...CLUSTER_PARAMS, applicationTypeName: APP_TYPE_NAME });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CLUSTER_PATH}/applicationTypes`,
      `GET ${TYPE_PATH}`,
      `PUT ${TYPE_PATH}`,
      `DELETE ${TYPE_PATH}`,
    ]);
  });

  test("application type versions list, get, create and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return empty();
      }
      if (init?.method === "PUT") {
        return json(APPLICATION_TYPE_VERSION, 202);
      }
      return url.pathname.endsWith("/versions") ? json(APPLICATION_TYPE_VERSION_LIST) : json(APPLICATION_TYPE_VERSION);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { ...CLUSTER_PARAMS, applicationTypeName: APP_TYPE_NAME, version: APP_TYPE_VERSION };
    const listed = await client.listApplicationTypeVersions({ ...CLUSTER_PARAMS, applicationTypeName: APP_TYPE_NAME });
    expect(listed).toEqual(APPLICATION_TYPE_VERSION_LIST);
    const got = await client.getApplicationTypeVersion(params);
    expect(got.properties?.appPackageUrl).toBe("http://fakelink.test.com/MyAppType");
    await client.createApplicationTypeVersion(params, APPLICATION_TYPE_VERSION);
    await client.deleteApplicationTypeVersion(params);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CLUSTER_PATH}/applicationTypes/${APP_TYPE_NAME}/versions`,
      `GET ${VERSION_PATH}`,
      `PUT ${VERSION_PATH}`,
      `DELETE ${VERSION_PATH}`,
    ]);
  });

  test("application CRUD sends JSON bodies and tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return empty(204);
      }
      if (init?.method === "PUT" || init?.method === "PATCH") {
        return json(APPLICATION, 202);
      }
      return url.pathname.endsWith("/applications") ? json(APPLICATION_LIST) : json(APPLICATION);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listApplications(CLUSTER_PARAMS);
    expect(listed.value?.[0]?.name).toBe(APPLICATION_NAME);
    const got = await client.getApplication(APPLICATION_PARAMS);
    expect(got.id).toBe(APPLICATION_PATH);
    const created = await client.createApplication(APPLICATION_PARAMS, { properties: { typeName: APP_TYPE_NAME } });
    expect(created.properties?.typeName).toBe(APP_TYPE_NAME);
    const updated = await client.updateApplication(APPLICATION_PARAMS, { properties: { minimumNodes: 2 } });
    expect(updated.name).toBe(APPLICATION_NAME);
    const deleted = await client.deleteApplication(APPLICATION_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { typeName: APP_TYPE_NAME } });
  });

  test("service CRUD covers list, get, create, update and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return empty(204);
      }
      if (init?.method === "GET") {
        return url.pathname.endsWith("/services") ? json(SERVICE_LIST) : json(SERVICE);
      }
      return json(SERVICE, 202);
    });
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listServices(APPLICATION_PARAMS);
    expect(listed.value?.[0]?.properties?.serviceKind).toBe("Stateless");
    const got = await client.getService(SERVICE_PARAMS);
    expect(got.properties?.serviceTypeName).toBe("myServiceType");
    await client.createService(SERVICE_PARAMS, { properties: { serviceKind: "Stateless" } });
    await client.updateService(SERVICE_PARAMS, { properties: { serviceKind: "Stateless" } });
    await client.deleteService(SERVICE_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${APPLICATION_PATH}/services`,
      `GET ${SERVICE_PATH}`,
      `PUT ${SERVICE_PATH}`,
      `PATCH ${SERVICE_PATH}`,
      `DELETE ${SERVICE_PATH}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(APPLICATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplication(APPLICATION_PARAMS)).resolves.toEqual(APPLICATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApplications(CLUSTER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getApplication(APPLICATION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(broken.listApplications(CLUSTER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd", subscriptionId: SUB_ID });
    expect(() => fileClient.buildUrl("/applications")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection and aborts via the caller signal", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB_ID });
    await expect(client.listOperations({ signal: undefined })).resolves.toEqual({});
    const injecting = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(injecting.listOperations()).rejects.toThrow("Invalid CRLF sequence");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const aborting = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(aborting.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getApplication(APPLICATION_PARAMS);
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
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.operationId))).toEqual(
      new Set(SDK_ENDPOINTS.map((entry) => entry.operationId))
    );
  });

  test("applications_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "applications_list");
    if (!tool) {
      throw new Error("applications_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(APPLICATION_LIST));
    expect(calls[0]?.url.pathname).toBe(`${CLUSTER_PATH}/applications`);
  });

  test("applications_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("applications_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
      applicationName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("applications_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
      applicationName: APPLICATION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("application type and version tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? empty(204) : json(APPLICATION_TYPE_VERSION)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, clusterName: CLUSTER_NAME };
    const createdType = await server.callTool("application_types_create", {
      ...base,
      applicationTypeName: APP_TYPE_NAME,
      body: { location: "eastus" },
    });
    expect(createdType.isError).toBeUndefined();
    const versions = await server.callTool("application_type_versions_list", {
      ...base,
      applicationTypeName: APP_TYPE_NAME,
    });
    expect(versions.isError).toBeUndefined();
    const createdVersion = await server.callTool("application_type_versions_create", {
      ...base,
      applicationTypeName: APP_TYPE_NAME,
      version: APP_TYPE_VERSION,
      body: { properties: { appPackageUrl: "http://fakelink.test.com/MyAppType" } },
    });
    expect(createdVersion.isError).toBeUndefined();
    const deleted = await server.callTool("application_type_versions_delete", {
      ...base,
      applicationTypeName: APP_TYPE_NAME,
      version: APP_TYPE_VERSION,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "PUT", "DELETE"]);
  });

  test("application and service tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/services") ? json(SERVICE_LIST) : json(APPLICATION, 202)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
      applicationName: APPLICATION_NAME,
    };
    await server.callTool("applications_create", { ...base, body: { properties: { typeName: APP_TYPE_NAME } } });
    await server.callTool("applications_update", { ...base, body: { properties: { minimumNodes: 2 } } });
    const services = await server.callTool("services_list", base);
    expect(services.isError).toBeUndefined();
    await server.callTool("services_update", {
      ...base,
      serviceName: SERVICE_NAME,
      body: { properties: { serviceKind: "Stateless" } },
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      APPLICATION_PATH,
      APPLICATION_PATH,
      `${APPLICATION_PATH}/services`,
      SERVICE_PATH,
    ]);
  });

  test("operations and cluster tools work, unknown tools error and listTools enumerates every endpoint", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json(OPERATION_LIST) : json(APPLICATION_TYPE_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const ops = await server.callTool("operations_list", {});
    expect(ops.isError).toBeUndefined();
    const types = await server.callTool("application_types_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER_NAME,
    });
    expect(types.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.ServiceFabric/operations",
      `${CLUSTER_PATH}/applicationTypes`,
    ]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
