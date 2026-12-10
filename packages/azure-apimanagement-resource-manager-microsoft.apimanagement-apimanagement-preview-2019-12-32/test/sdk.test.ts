import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ApiManagementError, ApiManagementClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const collectionUrl =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-1" +
  "/providers/Microsoft.ApiManagement/service/apim-1/namedValues";

describe("ApiManagementClient", () => {
  test("listByService issues a bearer-authenticated GET with filter, top, skip and api-version", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ id: "nv-1", name: "demo" }], nextLink: "https://next" })
    );
    const client = makeClient(fetch);
    const page = await client.listByService(scope, { filter: "displayName eq 'demo'", top: 5, skip: 10 });
    expect(page.value).toEqual([{ id: "nv-1", name: "demo" }]);
    expect(page.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    const url = new URL(String(calls[0]?.url));
    expect(`${url.origin}${url.pathname}`).toBe(collectionUrl);
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'demo'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
  });

  test("getEntityTag performs a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockTransport(
      () => new Response(null, { status: 200, headers: { ETag: '"AAAAAAA"' } })
    );
    const client = makeClient(fetch);
    const result = await client.getEntityTag(scope, "nv-1");
    expect(result.etag).toBe('"AAAAAAA"');
    expect(result.data).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(`${collectionUrl}/nv-1?api-version=2019-12-01-preview`);
  });

  test("get returns the NamedValue payload with its ETag", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: "nv-1", properties: { displayName: "demo" } }, { ETag: '"v2"' })
    );
    const client = makeClient(fetch);
    const result = await client.get(scope, "nv-1");
    expect(result.etag).toBe('"v2"');
    expect(result.data.id).toBe("nv-1");
    expect(result.data.properties?.displayName).toBe("demo");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body and an If-Match header when supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "nv-2" }, { ETag: '"v1"' }));
    const client = makeClient(fetch);
    const body = { displayName: "created", value: "s3cret", secret: true };
    const result = await client.createOrUpdate(scope, "nv-2", body, '"etag-old"');
    expect(result.data.id).toBe("nv-2");
    expect(result.etag).toBe('"v1"');
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-old"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("update issues a PATCH with the required If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const result = await client.update(scope, "nv-1", { displayName: "renamed" }, '"v3"');
    expect(result.data).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v3"');
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "renamed" });
  });

  test("delete accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.delete(scope, "nv-1", '"v4"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v4"');
  });

  test("listValue posts to the listValue path and returns the secret value", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: "s3cret" }));
    const client = makeClient(fetch);
    const result = await client.listValue(scope, "nv-1");
    expect(result.value).toBe("s3cret");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${collectionUrl}/nv-1/listValue?api-version=2019-12-01-preview`);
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

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { value: "s3cret" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listValue(scope, "nv-1");
    expect(result.value).toBe("s3cret");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { code: "NotFound", message: "NamedValue not found" }));
    const client = makeClient(fetch);
    const err = await client.get(scope, "missing").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("NamedValue not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let counter = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listByService(scope);
    await client.listValue(scope, "nv-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/namedValues", {
      subscriptionId: "sub 1",
    }, { "api-version": "2019-12-01-preview", "$top": undefined });
    expect(url).toBe("https://management.azure.com/subscriptions/sub%201/namedValues?api-version=2019-12-01-preview");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", {
      subscriptionId: "../admin",
    })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/namedValues")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/namedValues")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/namedValues", undefined, { q: "a\r\nX-Injected: 1" });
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

  test("named_value_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ id: "nv-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("named_value_list_by_service", { ...scope, top: 3 }, client);
    expect(result).toEqual({ value: [{ id: "nv-1" }] });
    expect(new URL(String(calls[0]?.url)).searchParams.get("$top")).toBe("3");
  });

  test("named_value_create_or_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "nv-2" }));
    const client = makeClient(fetch);
    const body = { displayName: "demo", value: "s3cret", secret: true };
    const result = await callMcpTool(
      "named_value_create_or_update",
      { ...scope, namedValueId: "nv-2", ifMatch: '"v1"', body },
      client
    );
    expect(result).toEqual({ data: { id: "nv-2" }, etag: undefined });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v1"');
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("named_value_get handler interpolates the scope and entity identifier", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "nv-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("named_value_get", { ...scope, namedValueId: "nv-1" }, client);
    expect(result).toEqual({ data: { id: "nv-1" }, etag: undefined });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${collectionUrl}/nv-1?api-version=2019-12-01-preview`);
  });

  test("named_value_delete handler forwards the If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("named_value_delete", { ...scope, namedValueId: "nv-1", ifMatch: '"v9"' }, client);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v9"');
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("named_value_list_by_service");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...scope, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(scope).success).toBe(true);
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
      expect(ep.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join("packages", "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-32", "test")
      )
    ).toBe(true);
  });
});
