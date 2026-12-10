import { describe, expect, test } from "bun:test";
import {
  ApiVersionSetError,
  ApiVersionSetsClient,
  SDK_ENDPOINTS,
  createApiVersionSetsClient,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  method: string;
  url: URL;
  headers: Headers;
  body: string | null;
  signal: AbortSignal | null | undefined;
}

interface MockResponse {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
}

type Handler = (call: RecordedCall) => MockResponse | Promise<MockResponse>;

function createMockFetch(handler: Handler): { impl: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      method: (init?.method ?? "GET").toUpperCase(),
      url: new URL(rawUrl),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal,
    };
    calls.push(call);
    const result = await handler(call);
    const status = result.status ?? 200;
    const headers = new Headers(result.headers ?? {});
    if (result.body !== undefined && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    if (call.method === "HEAD") {
      return new Response(null, { status, headers });
    }
    return new Response(result.body ?? null, { status, headers });
  };
  return { impl: impl as typeof fetch, calls };
}

const scope = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-demo",
  serviceName: "apim-demo",
};

function client(fetchImpl: typeof fetch): ApiVersionSetsClient {
  return createApiVersionSetsClient({
    ...scope,
    baseUrl: "https://management.azure.com",
    getToken: () => "token-abc",
    fetchImpl,
  });
}

describe("SDK_ENDPOINTS manifest", () => {
  test("covers every OpenAPI operation of the ApiVersionSets spec", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const base =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets";
    expect(keys).toEqual(
      [
        `DELETE ${base}/{versionSetId}`,
        `GET ${base}`,
        `GET ${base}/{versionSetId}`,
        `HEAD ${base}/{versionSetId}`,
        `PATCH ${base}/{versionSetId}`,
        `PUT ${base}/{versionSetId}`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toContain("ApiVersionSet_ListByService");
  });
});

describe("MCP_TOOLS manifest", () => {
  test("exposes one tool per endpoint with a strict Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
  });

  test("findTool resolves by name and rejects unknown tools", async () => {
    expect(findTool("api_version_set_get")?.operationId).toBe("ApiVersionSet_Get");
    await expect(callTool("missing_tool", {})).rejects.toThrow("Unknown MCP tool: missing_tool");
  });
});

describe("ApiVersionSetsClient", () => {
  test("listByService sends GET with api-version, OData query params and bearer token", async () => {
    const { impl, calls } = createMockFetch(() => ({
      body: JSON.stringify({ value: [{ id: "vs-1", properties: { displayName: "v1" } }] }),
    }));
    const result = await client(impl).listByService({ filter: "displayName eq 'v1'", top: 5, skip: 2 });
    expect(result.value?.[0]?.id).toBe("vs-1");
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/rg-demo/providers/Microsoft.ApiManagement/service/apim-demo/api-version-sets"
    );
    expect(call?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(call?.url.searchParams.get("$filter")).toBe("displayName eq 'v1'");
    expect(call?.url.searchParams.get("$top")).toBe("5");
    expect(call?.url.searchParams.get("$skip")).toBe("2");
    expect(call?.headers.get("authorization")).toBe("Bearer token-abc");
  });

  test("getEntityTag issues HEAD and returns the ETag header", async () => {
    const { impl, calls } = createMockFetch(() => ({ headers: { ETag: '"etag-42"' } }));
    const etag = await client(impl).getEntityTag("vs 1/2");
    expect(etag).toBe('"etag-42"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname.endsWith("/api-version-sets/vs%201%2F2")).toBe(true);
  });

  test("get throws a typed ApiVersionSetError on error responses", async () => {
    const { impl } = createMockFetch(() => ({
      status: 404,
      body: JSON.stringify({ error: { code: "ResourceNotFound", message: "Version set not found" } }),
    }));
    const error = await client(impl)
      .get("missing")
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiVersionSetError);
    if (error instanceof ApiVersionSetError) {
      expect(error.status).toBe(404);
      expect(error.code).toBe("ResourceNotFound");
      expect(error.message).toBe("Version set not found");
    }
  });

  test("createOrUpdate sends PUT with JSON body and optional If-Match", async () => {
    const { impl, calls } = createMockFetch(() => ({
      status: 201,
      body: JSON.stringify({ id: "vs-1", properties: { displayName: "v1" } }),
    }));
    const payload = { properties: { displayName: "v1", versioningScheme: "Segment" } };
    const created = await client(impl).createOrUpdate("vs-1", payload, '"etag-1"');
    expect(created.id).toBe("vs-1");
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("if-match")).toBe('"etag-1"');
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(payload);
  });

  test("update sends PATCH with required If-Match and resolves to void", async () => {
    const { impl, calls } = createMockFetch(() => ({ status: 204 }));
    const result = await client(impl).update("vs-1", { properties: { description: "d" } }, '"etag-2"');
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("if-match")).toBe('"etag-2"');
  });

  test("delete sends DELETE with If-Match and tolerates empty 200 bodies", async () => {
    const { impl, calls } = createMockFetch(() => ({ status: 200, body: "" }));
    await client(impl).delete("vs-1", '"etag-3"');
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("if-match")).toBe('"etag-3"');
  });

  test("forwards an AbortSignal to fetch", async () => {
    const { impl, calls } = createMockFetch(() => ({ body: "{}" }));
    const controller = new AbortController();
    await client(impl).get("vs-1", { signal: controller.signal });
    expect(calls[0]?.signal).toBe(controller.signal);
  });
});

describe("MCP tool handlers", () => {
  test("execute real requests against the mock transport", async () => {
    const { impl, calls } = createMockFetch((call) => {
      if (call.method === "GET" && call.url.pathname.endsWith("/api-version-sets")) {
        return { body: JSON.stringify({ value: [{ id: "vs-1" }] }) };
      }
      if (call.method === "GET") {
        return { body: JSON.stringify({ id: "vs-1", name: "v1" }) };
      }
      if (call.method === "DELETE") {
        return { status: 204 };
      }
      return { body: JSON.stringify({ id: "vs-1" }) };
    });
    const sdk = client(impl);

    const list = (await callTool("api_version_set_list_by_service", { ...scope }, { client: sdk })) as {
      value?: { id?: string }[];
    };
    expect(list.value?.[0]?.id).toBe("vs-1");

    const fetched = (await callTool(
      "api_version_set_get",
      { ...scope, versionSetId: "vs-1" },
      { client: sdk }
    )) as { id?: string };
    expect(fetched.id).toBe("vs-1");

    await callTool(
      "api_version_set_delete",
      { ...scope, versionSetId: "vs-1", ifMatch: '"etag-9"' },
      { client: sdk }
    );
    const deleteCall = calls[calls.length - 1];
    expect(deleteCall?.method).toBe("DELETE");
    expect(deleteCall?.headers.get("if-match")).toBe('"etag-9"');
  });

  test("reject inputs that violate the strict Zod schema", async () => {
    const parsed = findTool("api_version_set_update")?.inputSchema.safeParse({
      subscriptionId: "sub-123",
      resourceGroupName: "rg-demo",
      serviceName: "apim-demo",
      versionSetId: "vs-1",
      parameters: {},
    });
    expect(parsed?.success).toBe(false);

    await expect(
      callTool("api_version_set_get", { subscriptionId: "sub-123" })
    ).rejects.toThrow();
  });
});
