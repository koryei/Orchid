import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  ENDPOINT,
  ENDPOINT_LIST,
  ENDPOINT_NAME,
  ENDPOINT_PATH,
  INSTANCE,
  INSTANCE_LIST,
  INSTANCE_PATH,
  INTEGRATION,
  INTEGRATION_LIST,
  INTEGRATION_NAME,
  INTEGRATION_PATH,
  LOCATION,
  NAME_CHECK,
  OPERATIONS,
  RESOURCE_GROUP,
  RESOURCE_NAME,
  SCOPE,
  SUB_ID,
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

const INSTANCE_PARAMS = { resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME } as const;
const ENDPOINT_PARAMS = { ...INSTANCE_PARAMS, endpointName: ENDPOINT_NAME } as const;
const INTEGRATION_PARAMS = { scope: SCOPE, integrationResourceName: INTEGRATION_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.DigitalTwins/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DigitalTwins/digitalTwinsInstances",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DigitalTwins/locations/{location}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/endpoints",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/endpoints/{endpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/endpoints/{endpointName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/endpoints/{endpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/{resourceName}/integrationResources",
      "DELETE /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}",
      "GET /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}",
      "PUT /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(16);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.DigitalTwins/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listDigitalTwinsInstances and listByResourceGroup scope the collection correctly", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listDigitalTwinsInstances();
    expect(all.value?.[0]?.sku.name).toBe("F1");
    const scoped = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(scoped.nextLink).toBe("https://management.azure.com/next");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.DigitalTwins/digitalTwinsInstances`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DigitalTwins/digitalTwinsInstances`,
    ]);
  });

  test("checkNameAvailability posts the request body to the location path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability(LOCATION, {
      name: "myadtinstance",
      type: "Microsoft.DigitalTwins/digitalTwinsInstances",
    });
    expect(result.nameAvailable).toBe(false);
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.DigitalTwins/locations/${LOCATION}/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "myadtinstance",
      type: "Microsoft.DigitalTwins/digitalTwinsInstances",
    });
  });

  test("getDigitalTwinsInstance interpolates resource group and name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getDigitalTwinsInstance(INSTANCE_PARAMS);
    expect(result.properties?.hostName).toContain(RESOURCE_NAME);
    expect(calls[0]?.url.pathname).toBe(INSTANCE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateDigitalTwinsInstance sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateDigitalTwinsInstance(INSTANCE_PARAMS, {
      location: LOCATION,
      sku: { name: "F1" },
      tags: { purpose: "test" },
    });
    expect(created.name).toBe(RESOURCE_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: LOCATION,
      sku: { name: "F1" },
      tags: { purpose: "test" },
    });
  });

  test("updateDigitalTwinsInstance uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(INSTANCE, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateDigitalTwinsInstance(INSTANCE_PARAMS, { tags: { purpose: "dev" } });
    expect(updated.location).toBe(LOCATION);
    const deleted = await client.deleteDigitalTwinsInstance(INSTANCE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { purpose: "dev" } });
  });

  test("endpoint operations use the nested endpoints paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return json(ENDPOINT, 202);
      }
      if (init?.method === "PUT") {
        return json(ENDPOINT, 201);
      }
      return json(ENDPOINT_LIST);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listEndpoints(INSTANCE_PARAMS);
    expect(list.value?.[0]?.properties?.endpointType).toBe("ServiceBus");
    await client.getEndpoint(ENDPOINT_PARAMS);
    await client.createOrUpdateEndpoint(ENDPOINT_PARAMS, { properties: { endpointType: "EventHub" } });
    const removed = await client.deleteEndpoint(ENDPOINT_PARAMS);
    expect(removed?.name).toBe(ENDPOINT_NAME);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${INSTANCE_PATH}/endpoints`,
      `GET ${ENDPOINT_PATH}`,
      `PUT ${ENDPOINT_PATH}`,
      `DELETE ${ENDPOINT_PATH}`,
    ]);
  });

  test("integration resource operations keep the multi-segment scope path intact", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(INTEGRATION, 201);
      }
      if (calls.length === 1) {
        return json(INTEGRATION_LIST);
      }
      return json(INTEGRATION);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listIntegrationResources(INSTANCE_PARAMS);
    expect(listed.value?.[0]?.name).toBe(INTEGRATION_NAME);
    const got = await client.getIntegrationResource(INTEGRATION_PARAMS);
    expect(got.properties?.provisioningState).toBe("Succeeded");
    await client.createOrUpdateIntegrationResource(INTEGRATION_PARAMS, { properties: { resourceId: "id" } });
    const deleted = await client.deleteIntegrationResource(INTEGRATION_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.slice(1).map((call) => call.url.pathname)).toEqual([
      INTEGRATION_PATH,
      INTEGRATION_PATH,
      INTEGRATION_PATH,
    ]);
    expect(calls[2]?.url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(INSTANCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDigitalTwinsInstance(INSTANCE_PARAMS)).resolves.toEqual(INSTANCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDigitalTwinsInstances().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getDigitalTwinsInstance(INSTANCE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listDigitalTwinsInstances()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters, CRLF injection and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: ".." })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a\r\nb" })).toThrow(
      "Invalid CRLF sequence in path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/digitalTwinsInstances")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listDigitalTwinsInstances({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getDigitalTwinsInstance(INSTANCE_PARAMS);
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
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`)
    );
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z][a-z0-9_]*$/.test(name)).toBe(true);
    }
  });

  test("digital_twins_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(INSTANCE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "digital_twins_list");
    if (!tool) {
      throw new Error("digital_twins_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(INSTANCE_LIST));
  });

  test("digital_twins_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("digital_twins_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: "-bad name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("digital_twins_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("instance create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(INSTANCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME };
    const created = await server.callTool("digital_twins_create_or_update", {
      ...base,
      instance: { location: LOCATION, sku: { name: "F1" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(RESOURCE_NAME);
    const updated = await server.callTool("digital_twins_update", { ...base, patch: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("digital_twins_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("endpoint and integration tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "PUT") {
        return json(url.pathname.includes("integrationResources") ? INTEGRATION : ENDPOINT, 201);
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json(url.pathname.endsWith("/endpoints") ? ENDPOINT_LIST : INTEGRATION_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME };
    await server.callTool("digital_twins_endpoint_list", base);
    const endpoint = await server.callTool("digital_twins_endpoint_create_or_update", {
      ...base,
      endpointName: ENDPOINT_NAME,
      endpoint: { properties: { endpointType: "EventHub" } },
    });
    expect(endpoint.isError).toBeUndefined();
    await server.callTool("digital_twins_io_t_hubs_list", base);
    const integration = await server.callTool("io_t_hub_get", {
      scope: SCOPE,
      integrationResourceName: INTEGRATION_NAME,
    });
    expect(integration.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${INSTANCE_PATH}/endpoints`,
      ENDPOINT_PATH,
      `${INSTANCE_PATH}/integrationResources`,
      INTEGRATION_PATH,
    ]);
  });

  test("operations, name availability and integration writes reach the documented paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("checkNameAvailability")) {
        return json(NAME_CHECK);
      }
      if (url.pathname === "/providers/Microsoft.DigitalTwins/operations") {
        return json(OPERATIONS);
      }
      return json(INTEGRATION, 201);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const ops = await server.callTool("operations_list", { subscriptionId: SUB_ID });
    expect(ops.isError).toBeUndefined();
    const availability = await server.callTool("digital_twins_check_name_availability", {
      subscriptionId: SUB_ID,
      location: LOCATION,
      name: "myadtinstance",
    });
    expect(JSON.parse(availability.content[0]?.text ?? "{}").reason).toBe("AlreadyExists");
    const integration = await server.callTool("io_t_hub_create_or_update", {
      scope: SCOPE,
      integrationResourceName: INTEGRATION_NAME,
      integration: { properties: { resourceId: "adt-id" } },
    });
    expect(integration.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.DigitalTwins/operations",
      `/subscriptions/${SUB_ID}/providers/Microsoft.DigitalTwins/locations/${LOCATION}/checkNameAvailability`,
      INTEGRATION_PATH,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-digitaltwins-2020-03-01-preview-swagger");
    expect(server.version).toBe("0.0.1");
  });
});
