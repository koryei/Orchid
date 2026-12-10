import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ApiManagementError, ApiVersionSetClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ApiVersionSetClient {
  return new ApiVersionSetClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUB = "sub-1";
const RG = "rg-1";
const SVC = "svc-1";
const VSET = "vset-1";
const COLLECTION_URL = `https://management.azure.com/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/apiVersionSets`;
const ITEM_URL = `${COLLECTION_URL}/${VSET}`;

describe("ApiVersionSetClient", () => {
  test("listByService issues an authenticated GET with api-version and OData query options", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ id: "vset-1", name: "v1" }], count: 1 })
    );
    const client = makeClient(fetch);
    const result = await client.listByService(SUB, RG, SVC, { filter: "displayName eq 'v1'", top: 10, skip: 5 });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.id).toBe("vset-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(`${url.origin}${url.pathname}`).toBe(COLLECTION_URL);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'v1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("get returns the version set contract for the item path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: ITEM_URL, name: VSET, properties: { displayName: "v1", versioningScheme: "Segment" } })
    );
    const client = makeClient(fetch);
    const contract = await client.get(SUB, RG, SVC, VSET);
    expect(contract.properties?.versioningScheme).toBe("Segment");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(String(calls[0]?.url)).pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/apiVersionSets/${VSET}`
    );
  });

  test("getEntityTag performs a HEAD request and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: '"etag-1"' } }));
    const client = makeClient(fetch);
    await expect(client.getEntityTag(SUB, RG, SVC, VSET)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(String(calls[0]?.url)).pathname.endsWith(`/apiVersionSets/${VSET}`)).toBe(true);
  });

  test("createOrUpdate sends a JSON body with the optional If-Match header", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: ITEM_URL, properties: { displayName: "v1", versioningScheme: "Header" } })
    );
    const client = makeClient(fetch);
    const body = {
      properties: { displayName: "v1", versioningScheme: "Header" as const, versionHeaderName: "x-version" },
    };
    const contract = await client.createOrUpdate(SUB, RG, SVC, VSET, body, '"etag-0"');
    expect(contract.properties?.displayName).toBe("v1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-0"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("update requires If-Match and uses PATCH", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: ITEM_URL, properties: { displayName: "v2" } }));
    const client = makeClient(fetch);
    await client.update(SUB, RG, SVC, VSET, { properties: { displayName: "v2" } }, '"etag-1"');
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("delete accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.delete(SUB, RG, SVC, VSET, '"etag-2"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-2"');
  });

  test("retries a 429 response honouring Retry-After and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { code: "TooManyRequests", message: "slow down" }, { "Retry-After": "0" })
        : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listByService(SUB, RG, SVC);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed ARM error body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "ApiVersionSet not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.get(SUB, RG, SVC, VSET).catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { code: string } }).error.code).toBe("ResourceNotFound");
  });

  test("refreshes the bearer token through getToken for every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ApiVersionSetClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.get(SUB, RG, SVC, VSET);
    await client.get(SUB, RG, SVC, VSET);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings while dropping undefined values", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/apiVersionSets",
      { subscriptionId: "sub 1" },
      { "api-version": "2020-06-01-preview", $top: 5, $skip: undefined }
    );
    expect(url).toBe("https://management.azure.com/subscriptions/sub%201/apiVersionSets?api-version=2020-06-01-preview&%24top=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{id}")).toThrow("Missing required path parameter");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/apiVersionSets")).toThrow();
  });

  test("never emits CR or LF from query values", () => {
    const url = buildUrl("https://management.azure.com", "/apiVersionSets", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with a strict schema and an executable handler", () => {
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

  test("api_version_set_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "vset-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "api_version_set_list_by_service",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, $top: 1 },
      client
    );
    expect(result).toEqual({ value: [{ name: "vset-1" }] });
    const url = new URL(String(calls[0]?.url));
    expect(`${url.origin}${url.pathname}`).toBe(COLLECTION_URL);
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("api_version_set_create_or_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: ITEM_URL, properties: { displayName: "v1" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "api_version_set_create_or_update",
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        versionSetId: VSET,
        body: { properties: { displayName: "v1", versioningScheme: "Query", versionQueryName: "api-version" } },
      },
      client
    );
    expect(result).toEqual({ id: ITEM_URL, properties: { displayName: "v1" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      properties: { displayName: "v1", versioningScheme: "Query", versionQueryName: "api-version" },
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("api_version_set_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, versionSetId: VSET, extra: true })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, versionSetId: VSET }).success
    ).toBe(true);
  });

  test("rejects an invalid versioning scheme in the create payload", () => {
    const tool = MCP_TOOLS_BY_NAME.get("api_version_set_create_or_update");
    const parsed = tool?.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      versionSetId: VSET,
      body: { properties: { displayName: "v1", versioningScheme: "Path" } },
    });
    expect(parsed?.success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("api_version_set_delete handler requires If-Match and issues DELETE", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "api_version_set_delete",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, versionSetId: VSET, ifMatch: '"etag-3"' },
      client
    );
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-3"');
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(["GET", "HEAD", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join(
          "packages",
          "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-33",
          "test"
        )
      )
    ).toBe(true);
  });
});
