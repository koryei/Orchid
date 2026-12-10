import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PropertyCollection,
  type PropertyContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SAMPLE_PROPERTY: PropertyContract = {
  id: "/properties/prop1",
  name: "prop1",
  secret: false,
  tags: ["prod"],
  value: "value1",
};

const SAMPLE_COLLECTION: PropertyCollection = {
  count: 1,
  nextLink: "https://management.azure.com/next",
  value: [SAMPLE_PROPERTY],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/properties`,
      `DELETE ${SERVICE_TEMPLATE}/properties/{propId}`,
      `GET ${SERVICE_TEMPLATE}/properties/{propId}`,
      `PATCH ${SERVICE_TEMPLATE}/properties/{propId}`,
      `PUT ${SERVICE_TEMPLATE}/properties/{propId}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Properties_ListByService",
      "Property_Delete",
      "Property_Get",
      "Property_Update",
      "Property_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("propertiesListByService decodes the page and forwards OData query options", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const result = await client.propertiesListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'prop1'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/properties`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'prop1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("propertyGet encodes path segments and honours an explicit apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROPERTY));
    const client = createClient({ fetch, subscriptionId: "sub 1" });
    const property = await client.propertyGet({
      resourceGroupName: "rg one",
      serviceName: "svc-1",
      propId: "prop 1",
      apiVersion: "2016-10-10",
    });
    expect(property).toEqual(SAMPLE_PROPERTY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%201/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/service/svc-1/properties/prop%201")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2016-10-10");
  });

  test("propertyCreateOrUpdate sends the JSON body and reports creation", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.propertyCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
      body: { name: "PROP1", value: "value1", secret: true, tags: ["prod"] },
    });
    expect(created).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "PROP1",
      value: "value1",
      secret: true,
      tags: ["prod"],
    });
  });

  test("propertyCreateOrUpdate reports an update for 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.propertyCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
      body: { name: "PROP1", value: "value2" },
    });
    expect(created).toBe(false);
  });

  test("propertyUpdate and propertyDelete send the If-Match precondition", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.propertyUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
      ifMatch: "etag-1",
      body: { value: "value2" },
    });
    await client.propertyDelete({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
      ifMatch: "*",
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ value: "value2" });
    expect(calls[1]?.body).toBeNull();
  });

  test("propertyDelete surfaces the documented 405 conflict as ApiError", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: "Conflict", message: "property is in use" }, 405)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 2 });
    const error = await client
      .propertyDelete({
        resourceGroupName: "rg1",
        serviceName: "apimService1",
        propId: "prop1",
        ifMatch: "etag-1",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(405);
      expect(error.body).toEqual({ code: "Conflict", message: "property is in use" });
    }
  });

  test("rejects empty and traversal path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() =>
      client.propertyGet({ resourceGroupName: "", serviceName: "svc", propId: "p" })
    ).toThrow("Path parameter must not be empty");
    expect(() =>
      client.propertyGet({ resourceGroupName: "rg1", serviceName: "svc", propId: "../secrets" })
    ).toThrow("Unsafe path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
        : json(SAMPLE_PROPERTY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.propertyGet({
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "prop1",
    });
    expect(result).toEqual(SAMPLE_PROPERTY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "ServiceUnavailable", message: "try later" }, 503)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .propertiesListByService({ resourceGroupName: "rg1", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "try later" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.propertiesListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.propertyGet({ resourceGroupName: "rg1", serviceName: "svc", propId: "prop1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, origin mismatches and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/properties")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(SAMPLE_PROPERTY));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.propertyGet({ resourceGroupName: "rg1", serviceName: "svc", propId: "prop1" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/properties`,
      `GET ${SERVICE_TEMPLATE}/properties/{propId}`,
      `PUT ${SERVICE_TEMPLATE}/properties/{propId}`,
      `PATCH ${SERVICE_TEMPLATE}/properties/{propId}`,
      `DELETE ${SERVICE_TEMPLATE}/properties/{propId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("properties_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "properties_list_by_service");
    if (!tool) {
      throw new Error("properties_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(1);
  });

  test("property_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROPERTY));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "property_get");
    if (!tool) {
      throw new Error("property_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PROPERTY);
    expect(calls[0]?.method).toBe("GET");
  });

  test("property_create_or_update handler reports creation", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "property_create_or_update");
    if (!tool) {
      throw new Error("property_create_or_update tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
      body: { name: "PROP1", value: "value1" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ created: true });
    expect(calls[0]?.method).toBe("PUT");
  });

  test("property_update and property_delete handlers require If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const update = tools.find((entry) => entry.name === "property_update");
    const remove = tools.find((entry) => entry.name === "property_delete");
    if (!update || !remove) {
      throw new Error("property mutation tools missing");
    }
    const missingEtag = await update.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
      body: { value: "v2" },
    });
    expect(missingEtag.isError).toBe(true);

    const updated = await update.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
      ifMatch: "etag-1",
      body: { value: "v2" },
    });
    expect(updated.isError).toBeUndefined();
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ updated: true });

    const deleted = await remove.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "prop1",
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("server callTool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("property_get", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("property_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "prop1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(SAMPLE_PROPERTY)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
