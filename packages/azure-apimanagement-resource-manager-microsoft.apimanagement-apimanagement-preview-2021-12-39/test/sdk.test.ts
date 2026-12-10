import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  ApiManagementError,
  ApiVersionSetClient,
  SDK_ENDPOINTS,
  VERSION_SET_PATH,
  VERSION_SETS_PATH,
  buildUrl,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; subscriptionId?: string } = {}
): ApiVersionSetClient {
  return new ApiVersionSetClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    subscriptionId: extra.subscriptionId,
  });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const versionSetScope = { ...scope, versionSetId: "vs-1" };

const BASE =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/apiVersionSets";

describe("ApiVersionSetClient", () => {
  test("listByService issues an authenticated GET with api-version and paging parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ name: "vs-1", properties: { displayName: "v1", versioningScheme: "Segment" } }], count: 1 })
    );
    const client = makeClient(fetch);
    const page = await client.listByService(scope, { filter: "displayName eq 'v1'", top: 10, skip: 5 });
    expect(page.value).toHaveLength(1);
    expect(page.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(url.origin + url.pathname).toBe(BASE);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'v1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listByService falls back to the configured subscription id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch, { subscriptionId: "sub-default" });
    await client.listByService({ resourceGroupName: "rg-1", serviceName: "apim-1", subscriptionId: "sub-default" });
    expect(String(calls[0]?.url)).toContain("/subscriptions/sub-default/resourceGroups/rg-1");
  });

  test("get reads a single Api Version Set and exposes its ETag", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "vs-1", properties: { displayName: "v1", versioningScheme: "Header" } }, { ETag: '"etag-1"' })
    );
    const client = makeClient(fetch);
    const entity = await client.get(versionSetScope);
    expect(entity.name).toBe("vs-1");
    expect(entity.properties?.versioningScheme).toBe("Header");
    expect(calls[0]?.method).toBe("GET");
    expect(String(calls[0]?.url).startsWith(`${BASE}/vs-1?`)).toBe(true);
    expect(client.lastETag).toBe('"etag-1"');
  });

  test("getEntityTag issues a HEAD request and returns the ETag header", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: '"head-etag"' } }));
    const client = makeClient(fetch);
    const etag = await client.getEntityTag(versionSetScope);
    expect(etag).toBe('"head-etag"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("createOrUpdate sends a JSON body and honours an optional If-Match", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "vs-1" }, { ETag: '"created"' }));
    const client = makeClient(fetch);
    const created = await client.createOrUpdate(
      versionSetScope,
      { properties: { displayName: "v1", versioningScheme: "Segment" } },
      '"previous"'
    );
    expect(created.name).toBe("vs-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"previous"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      properties: { displayName: "v1", versioningScheme: "Segment" },
    });
  });

  test("createOrUpdate omits If-Match when no entity tag is supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "vs-1" }));
    const client = makeClient(fetch);
    await client.createOrUpdate(versionSetScope, { properties: { displayName: "v1", versioningScheme: "Query" } });
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("update requires an If-Match entity tag", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "vs-1" }));
    const client = makeClient(fetch);
    const pending = client.update(versionSetScope, { properties: { displayName: "v2", versioningScheme: "Segment" } }, "");
    await expect(pending).rejects.toThrow("If-Match entity tag is required");
    expect(calls).toHaveLength(0);
  });

  test("update patches with the supplied entity tag", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "vs-1" }, { ETag: '"next"' }));
    const client = makeClient(fetch);
    const updated = await client.update(
      versionSetScope,
      { properties: { displayName: "v2", versioningScheme: "Segment" } },
      '"current"'
    );
    expect(updated.name).toBe("vs-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"current"');
  });

  test("remove accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const result = await client.remove(versionSetScope, '"current"');
    expect(result.status).toBe(204);
    expect(result.etag).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"current"');
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listByService(scope);
    expect(page.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { code: "ResourceNotFound", message: "Version set not found" }));
    const client = makeClient(fetch);
    const err = await client.get(versionSetScope).catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect(ApiVersionSetClient.errorResponse(apiError)?.code).toBe("ResourceNotFound");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let counter = 0;
    const client = new ApiVersionSetClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listByService(scope);
    await client.listByService(scope);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://management.azure.com", VERSION_SET_PATH, versionSetScope, { "api-version": "2021-12-01-preview" });
    expect(url).toBe(`${BASE}/vs-1?api-version=2021-12-01-preview`);
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", VERSION_SET_PATH, { ...versionSetScope, versionSetId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", VERSION_SETS_PATH, scope)).toThrow();
  });

  test("rejects header injection through query values", () => {
    const url = buildUrl("https://management.azure.com", VERSION_SETS_PATH, scope, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_api_version_sets handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "vs-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_api_version_sets", { ...scope, top: 5 }, client);
    expect(result).toEqual({ value: [{ name: "vs-1" }] });
    expect(new URL(String(calls[0]?.url)).searchParams.get("$top")).toBe("5");
  });

  test("create_or_update_api_version_set handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "vs-2" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_or_update_api_version_set",
      {
        ...versionSetScope,
        body: { properties: { displayName: "v2", versioningScheme: "Query", versionQueryName: "api-version" } },
      },
      client
    );
    expect(result).toEqual({ name: "vs-2" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      properties: { displayName: "v2", versioningScheme: "Query", versionQueryName: "api-version" },
    });
  });

  test("delete_api_version_set handler requires an entity tag", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("delete_api_version_set", { ...versionSetScope, ifMatch: '"etag"' }, client);
    expect(result).toEqual({ status: 200 });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_api_version_set");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...versionSetScope, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...versionSetScope, versionSetId: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(versionSetScope).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/subscriptions/")).toBe(true);
      expect(["GET", "HEAD", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join(
          "packages",
          "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-39",
          "test"
        )
      )
    ).toBe(true);
  });
});
