import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PrivateCatalogClient, PrivateCatalogApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string | null } = {}
): PrivateCatalogClient {
  const token = extra.token === undefined ? "test-token" : extra.token;
  return new PrivateCatalogClient({
    baseUrl: "https://cloudprivatecatalog.googleapis.com",
    ...(token === null ? {} : { token }),
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const orgResource = "organizations/123456";

describe("PrivateCatalogClient", () => {
  test("searchCatalogs issues an authenticated GET on the catalogs search path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { catalogs: [{ name: "catalogs/c1", displayName: "Team A" }], nextPageToken: "n1" })
    );
    const client = makeClient(fetch);
    const res = await client.searchCatalogs(orgResource);
    expect(res.catalogs?.[0]?.name).toBe("catalogs/c1");
    expect(res.nextPageToken).toBe("n1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://cloudprivatecatalog.googleapis.com/v1beta1/organizations/123456/catalogs:search");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("searchProducts forwards pagination and filter query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { products: [], nextPageToken: "p2" }));
    const client = makeClient(fetch);
    const res = await client.searchProducts("projects/demo-project", {
      pageSize: 25,
      pageToken: "cursor-1",
      query: "parent=catalogs/c1",
    });
    expect(res.products).toEqual([]);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/projects/demo-project/products:search");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor-1");
    expect(url.searchParams.get("query")).toBe("parent=catalogs/c1");
  });

  test("searchVersions maps camelCase params onto the wire names", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { versions: [{ name: "versions/v1" }] }));
    const client = makeClient(fetch);
    const res = await client.searchVersions("folders/f42", {
      xgafv: "2",
      oauthToken: "oauth-token",
      accessToken: "access-token",
      uploadProtocol: "raw",
      prettyPrint: false,
      quotaUser: "quota-1",
      fields: "versions",
      alt: "json",
      uploadType: "media",
      callback: "cb",
    });
    expect(res.versions?.[0]?.name).toBe("versions/v1");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/folders/f42/versions:search");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("oauth_token")).toBe("oauth-token");
    expect(url.searchParams.get("access_token")).toBe("access-token");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("fields")).toBe("versions");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("callback")).toBe("cb");
  });

  test("falls back to the API key query parameter when no token is configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { catalogs: [] }));
    const client = new PrivateCatalogClient({
      fetch,
      maxRetries: 0,
      apiKey: "api-key-1",
    });
    await client.searchCatalogs(orgResource);
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("key")).toBe("api-key-1");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { catalogs: [{ name: "c" }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.searchCatalogs(orgResource);
    expect(res.catalogs).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "1" })
        : jsonResponse(200, { products: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    const started = Date.now();
    await client.searchProducts(orgResource);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces a PrivateCatalogApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(403, { error: { code: 403, message: "Permission denied", status: "PERMISSION_DENIED" } })
    );
    const client = makeClient(fetch);
    const err = await client.searchCatalogs(orgResource).catch((e: unknown) => e);
    expect(err instanceof PrivateCatalogApiError).toBe(true);
    const apiError = err as PrivateCatalogApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Permission denied");
  });

  test("does not retry a non-retryable 400 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { error: { message: "bad resource" } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.searchVersions("bogus")).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("refreshes the token through getToken for every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new PrivateCatalogClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.searchCatalogs(orgResource);
    await client.searchCatalogs(orgResource);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("returns raw text when the response is not JSON", async () => {
    const { fetch } = mockTransport(() => new Response("plain body", { status: 200 }));
    const client = makeClient(fetch);
    const res = await client.searchCatalogs(orgResource);
    expect(res as unknown).toBe("plain body");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends the query string", () => {
    const url = buildUrl(
      "https://cloudprivatecatalog.googleapis.com",
      "/v1beta1/{resource}/catalogs:search",
      { resource: "organizations/123456" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://cloudprivatecatalog.googleapis.com/v1beta1/organizations/123456/catalogs:search?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://cloudprivatecatalog.googleapis.com", "/v1beta1/{resource}/catalogs:search", {
        resource: "organizations/../../admin",
      })
    ).toThrow();
  });

  test("rejects percent-encoded path parameters", () => {
    expect(() =>
      buildUrl("https://cloudprivatecatalog.googleapis.com", "/v1beta1/{resource}/catalogs:search", {
        resource: "organizations/%2e%2e",
      })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/{resource}/catalogs:search", { resource: "x" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://cloudprivatecatalog.googleapis.com", "/v1beta1/{resource}/catalogs:search")).toThrow(
      "Missing required path parameter: resource"
    );
  });

  test("does not let query values inject headers", () => {
    const url = buildUrl("https://cloudprivatecatalog.googleapis.com", "/v1beta1/{resource}/catalogs:search", {
      resource: "projects/p",
    }, { query: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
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

  test("search_catalogs handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { catalogs: [{ name: "catalogs/c1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("search_catalogs", { resource: orgResource }, client);
    expect(result).toEqual({ catalogs: [{ name: "catalogs/c1" }] });
    expect(calls[0]?.url).toBe("https://cloudprivatecatalog.googleapis.com/v1beta1/organizations/123456/catalogs:search");
  });

  test("search_products handler validates and forwards query options", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { products: [], nextPageToken: "n2" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "search_products",
      { resource: "projects/p1", pageSize: 5, pageToken: "t1", query: "name=catalogs/c1" },
      client
    );
    expect(result).toEqual({ products: [], nextPageToken: "n2" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/projects/p1/products:search");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("query")).toBe("name=catalogs/c1");
  });

  test("search_versions handler is wired to the versions endpoint", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { versions: [{ name: "versions/v1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("search_versions", { resource: "folders/f1", fields: "versions" }, client);
    expect(result).toEqual({ versions: [{ name: "versions/v1" }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/folders/f1/versions:search");
    expect(url.searchParams.get("fields")).toBe("versions");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("search_catalogs");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resource: orgResource, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resource: orgResource, pageSize: -1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resource: orgResource, alt: "xml" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resource: orgResource, pageSize: 3, alt: "json" }).success).toBe(true);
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
    expect(SDK_ENDPOINTS).toHaveLength(3);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(ep.method).toBe("GET");
    }
  });

  test("package lives under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-cloudprivatecatalog-v1beta1-openapi", "test"))
    ).toBe(true);
  });
});
