import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  LOCATION,
  NAME_AVAILABILITY,
  OBJECT_ID,
  OPERATION_LIST,
  OPERATION_RESULT,
  OPERATION_RESULT_ID,
  RESOURCE_GROUP,
  RESOURCE_NAME,
  SERVICE,
  SERVICE_LIST,
  SERVICE_PATH,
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

const SERVICE_PARAMS = { resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME } as const;
const PROVIDER_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.HealthcareApis/operations",
      `POST ${PROVIDER_PATH}/checkNameAvailability`,
      `GET ${PROVIDER_PATH}/locations/{locationName}/operationresults/{operationResultId}`,
      `GET ${PROVIDER_PATH}/services`,
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services",
      `DELETE ${SERVICE_TEMPLATE}`,
      `GET ${SERVICE_TEMPLATE}`,
      `PATCH ${SERVICE_TEMPLATE}`,
      `PUT ${SERVICE_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(9);
  });
});

describe("OrchidClient", () => {
  test("listOperations targets the provider operations path without a subscription", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.HealthcareApis/services/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.HealthcareApis/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-08-20-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listServices hits the subscription services path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listServices();
    expect(result).toEqual(SERVICE_LIST);
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.HealthcareApis/services`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getService interpolates the resource group and resource name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getService(SERVICE_PARAMS);
    expect(result.kind).toBe("fhir");
    expect(result.properties?.cosmosDbConfiguration?.offerThroughput).toBe(1000);
    expect(calls[0]?.url.pathname).toBe(SERVICE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateService sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateService(SERVICE_PARAMS, SERVICE);
    expect(created.name).toBe(RESOURCE_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(JSON.parse(JSON.stringify(SERVICE)));
  });

  test("updateService uses PATCH and deleteService tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVICE, 202)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateService(SERVICE_PARAMS, { tags: { tag1: "value1" } });
    expect(updated.location).toBe(LOCATION);
    const deleted = await client.deleteService(SERVICE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("checkNameAvailability posts the request body to the provider path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_AVAILABILITY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability({
      name: RESOURCE_NAME,
      type: "Microsoft.HealthcareApis/services",
    });
    expect(result.nameAvailable).toBe(false);
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.HealthcareApis/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: RESOURCE_NAME,
      type: "Microsoft.HealthcareApis/services",
    });
  });

  test("getOperationResult reads the operationresults sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_RESULT));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getOperationResult({
      locationName: LOCATION,
      operationResultId: OPERATION_RESULT_ID,
    });
    expect(result.status).toBe("Succeeded");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.HealthcareApis/locations/${LOCATION}/operationresults/${OPERATION_RESULT_ID}`
    );
  });

  test("listByResourceGroup scopes the services listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HealthcareApis/services`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(SERVICE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getService(SERVICE_PARAMS)).resolves.toEqual(SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices().catch((err: unknown) => err);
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
    await expect(client.getService(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listServices()).rejects.toThrow("Malformed JSON response");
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
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/services")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listServices({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getService(SERVICE_PARAMS);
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
  });

  test("services_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(SERVICE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "services_list");
    if (!tool) {
      throw new Error("services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE_LIST));
  });

  test("services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: "AB",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("services_create_or_update, services_update and services_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVICE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME };
    const created = await server.callTool("services_create_or_update", {
      ...base,
      service: { location: LOCATION, kind: "fhir", properties: { accessPolicies: [{ objectId: OBJECT_ID }] } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(RESOURCE_NAME);
    const updated = await server.callTool("services_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("services_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("operations and operation result tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json(OPERATION_LIST) : json(OPERATION_RESULT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const operations = await server.callTool("operations_list", {});
    expect(operations.isError).toBeUndefined();
    const result = await server.callTool("operation_results_get", {
      subscriptionId: SUB_ID,
      locationName: LOCATION,
      operationResultId: OPERATION_RESULT_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.HealthcareApis/operations",
      `/subscriptions/${SUB_ID}/providers/Microsoft.HealthcareApis/locations/${LOCATION}/operationresults/${OPERATION_RESULT_ID}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
