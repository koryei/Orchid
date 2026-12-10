import { describe, expect, it, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties";
const PROPERTY_TEMPLATE = `${SERVICE_TEMPLATE}/{propId}`;

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/properties";
const PROPERTY = `${SERVICE}/testprop2`;

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | null;
}

interface MockOptions {
  failPatch?: boolean;
  failDelete?: boolean;
}

/** Stateful mock HTTP backend emulating the Azure API Management Property API. */
function createMockServer(options: MockOptions = {}): {
  fetch: FetchLike;
  calls: Recorded[];
  state: { displayName: string; value: string; etag: string; exists: boolean };
} {
  const calls: Recorded[] = [];
  const state = { displayName: "propName", value: "propValue", etag: '"etag-1"', exists: true };

  const fetch: FetchLike = async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request = new Request(url, init);
    const body = request.body === null ? null : await request.text();
    calls.push({ method: request.method, url, headers: request.headers, body });
    const parsed = new URL(url);
    const path = parsed.pathname;

    if (path !== SERVICE && path !== PROPERTY) {
      return new Response(JSON.stringify({ error: { code: "NotFound" } }), { status: 404 });
    }
    if (parsed.searchParams.get("api-version") === null) {
      return new Response(JSON.stringify({ error: { code: "MissingApiVersion" } }), { status: 400 });
    }
    if (!state.exists && path === PROPERTY) {
      return new Response("", { status: 404 });
    }

    if (path === SERVICE && request.method === "GET") {
      return Response.json({
        value: [
          {
            id: PROPERTY,
            name: "testprop2",
            type: "Microsoft.ApiManagement/service/properties",
            properties: { displayName: state.displayName, value: state.value, secret: false },
          },
        ],
        nextLink: "",
      });
    }
    if (path === PROPERTY && request.method === "GET") {
      return new Response(
        JSON.stringify({
          id: PROPERTY,
          name: "testprop2",
          properties: { displayName: state.displayName, value: state.value },
        }),
        { status: 200, headers: { ETag: state.etag, "Content-Type": "application/json" } }
      );
    }
    if (path === PROPERTY && request.method === "HEAD") {
      return new Response(null, { status: 200, headers: { ETag: state.etag } });
    }
    if (path === PROPERTY && request.method === "PUT") {
      const payload = JSON.parse(body ?? "{}") as {
        properties?: { displayName?: string; value?: string };
      };
      state.displayName = payload.properties?.displayName ?? state.displayName;
      state.value = payload.properties?.value ?? state.value;
      state.etag = '"etag-2"';
      state.exists = true;
      const status = request.headers.get("If-Match") === null ? 201 : 200;
      return new Response(
        JSON.stringify({ id: PROPERTY, name: "testprop2", properties: payload.properties }),
        { status, headers: { ETag: state.etag, "Content-Type": "application/json" } }
      );
    }
    if (path === PROPERTY && request.method === "PATCH") {
      if (options.failPatch) {
        return new Response(JSON.stringify({ error: { code: "InternalError" } }), { status: 500 });
      }
      const payload = JSON.parse(body ?? "{}") as { properties?: { value?: string } };
      state.value = payload.properties?.value ?? state.value;
      state.etag = '"etag-3"';
      return new Response(null, { status: 204 });
    }
    if (path === PROPERTY && request.method === "DELETE") {
      if (options.failDelete) {
        return new Response(JSON.stringify({ error: { code: "InternalError" } }), { status: 500 });
      }
      state.exists = false;
      return new Response(null, { status: 200 });
    }
    return new Response("", { status: 405 });
  };

  return { fetch, calls, state };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `HEAD ${PROPERTY_TEMPLATE}`,
      `GET ${PROPERTY_TEMPLATE}`,
      `PUT ${PROPERTY_TEMPLATE}`,
      `PATCH ${PROPERTY_TEMPLATE}`,
      `DELETE ${PROPERTY_TEMPLATE}`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toContain("Property_Update");
  });
});

describe("OrchidClient", () => {
  test("propertyListByService returns the collection and forwards OData query options", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch });
    const page = await client.propertyListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "tags ge 'foo'",
      top: 10,
      skip: 2,
    });
    expect(page.value?.length).toBe(1);
    expect(page.value?.[0]?.name).toBe("testprop2");
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    const query = new URL(call?.url ?? "").searchParams;
    expect(query.get("api-version")).toBe("2018-06-01-preview");
    expect(query.get("$filter")).toBe("tags ge 'foo'");
    expect(query.get("$top")).toBe("10");
    expect(query.get("$skip")).toBe("2");
  });

  test("propertyGet returns the property and its ETag header", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch });
    const result = await client.propertyGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
    });
    expect(result.etag).toBe('"etag-1"');
    expect(result.property?.properties?.value).toBe("propValue");
  });

  test("propertyGetEntityTag performs a HEAD request and exposes the ETag", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch });
    const result = await client.propertyGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
    });
    expect(result.etag).toBe('"etag-1"');
    expect(server.calls[0]?.method).toBe("HEAD");
  });

  test("propertyCreateOrUpdate sends a JSON body with If-Match and mutates state", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch });
    const result = await client.propertyCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
      ifMatch: "*",
      body: { properties: { displayName: "prop3name", value: "newValue", secret: true } },
    });
    expect(server.state.value).toBe("newValue");
    expect(result.etag).toBe('"etag-2"');
    const call = server.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(call?.headers.get("Content-Type")).toContain("application/json");
  });

  test("propertyUpdate patches with If-Match and surfaces server errors", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch, maxRetries: 0 });
    await client.propertyUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
      ifMatch: "*",
      body: { properties: { value: "patched" } },
    });
    expect(server.state.value).toBe("patched");
    expect(server.calls[0]?.method).toBe("PATCH");
    expect(server.calls[0]?.headers.get("If-Match")).toBe("*");

    const failing = createMockServer({ failPatch: true });
    const failingClient = new OrchidClient({
      subscriptionId: "subid",
      fetch: failing.fetch,
      maxRetries: 0,
    });
    await expect(
      failingClient.propertyUpdate({
        resourceGroupName: "rg1",
        serviceName: "apimService1",
        propId: "testprop2",
        ifMatch: "*",
        body: { properties: { value: "patched" } },
      })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("propertyDelete removes the property and propagates failures", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch, maxRetries: 0 });
    await client.propertyDelete({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
      ifMatch: "*",
    });
    expect(server.state.exists).toBe(false);
    expect(server.calls[0]?.headers.get("If-Match")).toBe("*");

    const failing = createMockServer({ failDelete: true });
    const failingClient = new OrchidClient({
      subscriptionId: "subid",
      fetch: failing.fetch,
      maxRetries: 0,
    });
    await expect(
      failingClient.propertyDelete({
        resourceGroupName: "rg1",
        serviceName: "apimService1",
        propId: "testprop2",
        ifMatch: "*",
      })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("retries retryable statuses honouring Retry-After then succeeds", async () => {
    let attempts = 0;
    const fetch: FetchLike = async () => {
      attempts += 1;
      if (attempts < 3) {
        return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
      }
      return Response.json({ value: [] });
    };
    const client = new OrchidClient({
      subscriptionId: "subid",
      fetch,
      baseDelayMs: 1,
      maxRetries: 3,
    });
    const page = await client.propertyListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(attempts).toBe(3);
    expect(page.value).toEqual([]);
  });

  it("rejects CRLF header injection and keeps requests on the configured origin", async () => {
    const server = createMockServer();
    const client = new OrchidClient({
      subscriptionId: "subid",
      fetch: server.fetch,
      headers: { "X-Trace": "ok" },
    });
    const url = client.buildUrl(SERVICE, { "api-version": "2018-06-01-preview" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SERVICE);

    const injected = new OrchidClient({
      subscriptionId: "subid",
      fetch: server.fetch,
      headers: { "X-Trace": "bad\r\nX-Evil: 1" },
    });
    await expect(
      injected.propertyListByService({ resourceGroupName: "rg1", serviceName: "apimService1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "Property_ListByService",
      "Property_GetEntityTag",
      "Property_Get",
      "Property_CreateOrUpdate",
      "Property_Update",
      "Property_Delete",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("handlers execute the SDK through the MCP server", async () => {
    const server = createMockServer();
    const mcp = createMcpServer(new OrchidClient({ subscriptionId: "subid", fetch: server.fetch }));

    const listResult = await mcp.callTool("property_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toContain("testprop2");

    const putResult = await mcp.callTool("property_create_or_update", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
      body: { properties: { displayName: "prop3name", value: "mcpValue" } },
    });
    expect(putResult.isError).toBeUndefined();
    expect(server.state.value).toBe("mcpValue");

    const patchResult = await mcp.callTool("property_update", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
      ifMatch: "*",
      body: { properties: { value: "patchedByMcp" } },
    });
    expect(patchResult.isError).toBeUndefined();
    expect(server.state.value).toBe("patchedByMcp");

    const headResult = await mcp.callTool("property_get_entity_tag", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
    });
    expect(headResult.isError).toBeUndefined();
    expect(headResult.content[0]?.text).toContain("etag-3");

    const getResult = await mcp.callTool("property_get", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
    });
    expect(getResult.isError).toBeUndefined();
    expect(getResult.content[0]?.text).toContain("patchedByMcp");

    const deleteResult = await mcp.callTool("property_delete", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      propId: "testprop2",
      ifMatch: "*",
    });
    expect(deleteResult.isError).toBeUndefined();
    expect(server.state.exists).toBe(false);
  });

  test("invalid input is rejected by the Zod schema without any request", async () => {
    const server = createMockServer();
    const mcp = createMcpServer(new OrchidClient({ subscriptionId: "subid", fetch: server.fetch }));
    const result = await mcp.callTool("property_get", { resourceGroupName: "rg1" });
    expect(result.isError).toBe(true);
    expect(server.calls.length).toBe(0);

    const unknownKey = await mcp.callTool("property_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      unexpected: true,
    });
    expect(unknownKey.isError).toBe(true);
  });

  test("unknown tool names return an error result", async () => {
    const mcp = createMcpServer(new OrchidClient());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });

  test("listTools reports every tool with a parseable schema", () => {
    const mcp = createMcpServer(new OrchidClient());
    const listed = mcp.listTools();
    expect(listed.length).toBe(6);
    for (const entry of listed) {
      expect(typeof entry.description).toBe("string");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });
});
