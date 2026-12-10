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

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties";
const ITEM_PATH = `${COLLECTION_PATH}/{propId}`;
const SERVICE_PREFIX =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/properties";

const SAMPLE_PROPERTY: PropertyContract = {
  id: `${SERVICE_PREFIX}/testarmTemplateproperties2`,
  name: "testarmTemplateproperties2",
  type: "Microsoft.ApiManagement/service/properties",
  properties: { displayName: "propName", secret: false, tags: ["foo", "bar"], value: "propValue" },
};

const SAMPLE_COLLECTION: PropertyCollection = {
  nextLink: "",
  value: [SAMPLE_PROPERTY],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_PATH}`,
      `DELETE ${ITEM_PATH}`,
      `GET ${ITEM_PATH}`,
      `HEAD ${ITEM_PATH}`,
      `PATCH ${ITEM_PATH}`,
      `PUT ${ITEM_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Property_ListByService",
      "Property_Delete",
      "Property_Get",
      "Property_GetEntityTag",
      "Property_Update",
      "Property_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("propertyListByService sends OData query params and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.propertyListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "tags eq 'foo'",
      top: 10,
      skip: 5,
    });
    expect(page).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SERVICE_PREFIX);
    expect(url.searchParams.get("$filter")).toBe("tags eq 'foo'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("propertyGet encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROPERTY));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    const property = await client.propertyGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      propId: "prop-2",
      apiVersion: "2018-01-01",
    });
    expect(property).toEqual(SAMPLE_PROPERTY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/properties/prop-2")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("propertyGetEntityTag returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const etag = await client.propertyGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "prop-1",
    });
    expect(etag).toBe("\"abc123\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("propertyDelete sends If-Match and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.propertyDelete({
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "prop-1",
      ifMatch: "*",
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBeNull();
  });

  test("propertyUpdate PATCHes the JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.propertyUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "prop-1",
      ifMatch: "\"etag\"",
      body: { properties: { displayName: "prop3name", value: "propValue" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "prop3name", value: "propValue" },
    });
  });

  test("propertyCreateOrUpdate PUTs the body and decodes the entity", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PROPERTY, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.propertyCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "testprop2",
      body: SAMPLE_PROPERTY,
    });
    expect(created).toEqual(SAMPLE_PROPERTY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SAMPLE_PROPERTY);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(SAMPLE_COLLECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.propertyListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .propertyGet({ resourceGroupName: "rg1", serviceName: "svc", propId: "prop-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({
      fetch: unauthorized.fetch,
      subscriptionId: "subid",
      maxRetries: 3,
    });
    await expect(
      client.propertyListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const lenient = new OrchidClient({ fetch: broken.fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      lenient.propertyGet({ resourceGroupName: "rg1", serviceName: "svc", propId: "prop-1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => insecure.buildUrl("/properties")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(SAMPLE_COLLECTION));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.propertyListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${COLLECTION_PATH}`,
      `GET ${ITEM_PATH}`,
      `HEAD ${ITEM_PATH}`,
      `DELETE ${ITEM_PATH}`,
      `PATCH ${ITEM_PATH}`,
      `PUT ${ITEM_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("property_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_PROPERTY));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "property_get");
    if (!tool) {
      throw new Error("property_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testarmTemplateproperties2",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PROPERTY);
  });

  test("list, create_or_update and delete handlers run through the server", async () => {
    let status = 200;
    let payload: unknown = SAMPLE_COLLECTION;
    const { fetch, calls } = mockFetch(() => {
      if (status === 204) {
        return new Response(null, { status: 204 });
      }
      return json(payload, status);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));

    const listed = await server.callTool("property_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      top: 1,
    });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual(SAMPLE_COLLECTION);

    status = 201;
    payload = SAMPLE_PROPERTY;
    const created = await server.callTool("property_create_or_update", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "testprop2",
      body: SAMPLE_PROPERTY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual(SAMPLE_PROPERTY);

    status = 204;
    const deleted = await server.callTool("property_delete", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "testprop2",
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("update and entity-tag handlers execute their SDK calls", async () => {
    let etag = "\"v1\"";
    const { fetch, calls } = mockFetch(() =>
      etag === "none"
        ? new Response(null, { status: 204 })
        : new Response(null, { status: 200, headers: { ETag: etag } })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));

    const tag = await server.callTool("property_get_entity_tag", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "prop-1",
    });
    expect(JSON.parse(tag.content[0]?.text ?? "{}")).toEqual({ etag: "\"v1\"" });

    etag = "none";
    const updated = await server.callTool("property_update", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      propId: "prop-1",
      ifMatch: "\"v1\"",
      body: { properties: { value: "next" } },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ updated: true });
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "PATCH"]);
    expect(calls[1]?.headers.get("If-Match")).toBe("\"v1\"");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("property_get", { resourceGroupName: "rg1", serviceName: "svc" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("property_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
