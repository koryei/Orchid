import { describe, expect, test } from "bun:test";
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
 * sequence of responses so retry/backoff and LRO polling can be asserted.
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
    subscriptionId: "sub-1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const BASE =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/namedValues";

describe("ApiManagementClient", () => {
  test("listByService issues an authenticated GET with OData query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ name: "nv-1", properties: { displayName: "first" } }], count: 1 })
    );
    const client = makeClient(fetch);
    const result = await client.listByService("rg-1", "svc-1", { filter: "tags eq 'a'", top: 5, skip: 0 });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    const url = new URL(String(calls[0]?.url));
    expect(url.origin + url.pathname).toBe(BASE);
    expect(url.searchParams.get("$filter")).toBe("tags eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
  });

  test("get returns the named value contract for an interpolated path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "nv-1", properties: { displayName: "first", secret: true } })
    );
    const client = makeClient(fetch);
    const nv = await client.get("rg-1", "svc-1", "nv-1");
    expect(nv.properties?.displayName).toBe("first");
    expect(calls[0]?.method).toBe("GET");
    expect(String(calls[0]?.url).startsWith(`${BASE}/nv-1?`)).toBe(true);
  });

  test("getEntityTag surfaces the ETag response header", async () => {
    const { fetch, calls } = mockTransport(
      () => new Response(null, { status: 200, headers: { ETag: "AAAAABBBBCCCC==" } })
    );
    const client = makeClient(fetch);
    const result = await client.getEntityTag("rg-1", "svc-1", "nv-1");
    expect(result.etag).toBe("AAAAABBBBCCCC==");
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdate PUTs a JSON body and honours If-Match", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "nv-1", properties: { displayName: "first" } }, { ETag: "etag-2" })
    );
    const client = makeClient(fetch);
    const created = await client.createOrUpdate(
      "rg-1",
      "svc-1",
      "nv-1",
      { properties: { displayName: "first", value: "v", secret: false } },
      "etag-1"
    );
    expect(created.properties?.displayName).toBe("first");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      properties: { displayName: "first", value: "v", secret: false },
    });
  });

  test("createOrUpdate polls the Location header of a 202 long-running operation", async () => {
    const location = `${BASE}/nv-1?api-version=2022-09-01-preview`;
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? new Response(null, { status: 202, headers: { Location: location } })
        : jsonResponse(200, { name: "nv-1", properties: { displayName: "settled" } })
    );
    const client = makeClient(fetch);
    const result = await client.createOrUpdate(
      "rg-1",
      "svc-1",
      "nv-1",
      { properties: { displayName: "first" } },
      undefined,
      undefined,
      { intervalMs: 1, maxAttempts: 5 }
    );
    expect(result.properties?.displayName).toBe("settled");
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("GET");
    expect(calls[1]?.url).toBe(location);
  });

  test("update PATCHes with the required If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "nv-1", properties: { tags: ["x"] } }));
    const client = makeClient(fetch);
    const updated = await client.update("rg-1", "svc-1", "nv-1", { properties: { tags: ["x"] } }, "etag-1");
    expect(updated.properties?.tags).toEqual(["x"]);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("delete accepts a 200 response with no body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.delete("rg-1", "svc-1", "nv-1", "*")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("delete accepts a 204 No Content response", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.delete("rg-1", "svc-1", "nv-1", "etag-1")).resolves.toBeUndefined();
  });

  test("listValue POSTs to the listValue action and returns the secret", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: "super-secret" }));
    const client = makeClient(fetch);
    const secret = await client.listValue("rg-1", "svc-1", "nv-1");
    expect(secret.value).toBe("super-secret");
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.url).startsWith(`${BASE}/nv-1/listValue?`)).toBe(true);
  });

  test("refreshSecret POSTs to refreshSecret and returns the refreshed entity", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "nv-1", properties: { displayName: "refreshed" } })
    );
    const client = makeClient(fetch);
    const result = await client.refreshSecret("rg-1", "svc-1", "nv-1");
    expect(result.properties?.displayName).toBe("refreshed");
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.url).startsWith(`${BASE}/nv-1/refreshSecret?`)).toBe(true);
  });

  test("refreshSecret resolves a 202 long-running operation through its Location header", async () => {
    const location = `${BASE}/nv-1?api-version=2022-09-01-preview`;
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? new Response(null, { status: 202, headers: { Location: location } })
        : jsonResponse(200, { name: "nv-1", properties: { displayName: "after-poll" } })
    );
    const client = makeClient(fetch);
    const result = await client.refreshSecret("rg-1", "svc-1", "nv-1", undefined, {
      intervalMs: 1,
      maxAttempts: 3,
    });
    expect(result.properties?.displayName).toBe("after-poll");
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listByService("rg-1", "svc-1");
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "throttled" } }, { "Retry-After": "0" })
        : jsonResponse(200, { value: "s" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const secret = await client.listValue("rg-1", "svc-1", "nv-1");
    expect(secret.value).toBe("s");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: "NotFound", message: "missing" } }));
    const client = makeClient(fetch);
    const err = await client.get("rg-1", "svc-1", "nv-1").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("missing");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ApiManagementClient({
      subscriptionId: "sub-1",
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.get("rg-1", "svc-1", "nv-1");
    await client.get("rg-1", "svc-1", "nv-2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("requires a subscription id before issuing a request", () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new ApiManagementClient({ fetch, token: "t" });
    expect(() => client.get("rg-1", "svc-1", "nv-1")).toThrow("subscriptionId is required");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}",
      { subscriptionId: "sub 1", resourceGroupName: "rg-1" },
      { "api-version": "2022-09-01-preview", skip: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/resourceGroups/rg-1?api-version=2022-09-01-preview"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions/{subscriptionId}", { subscriptionId: "s" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}",
      { subscriptionId: "s" },
      { q: "a\r\nX-Injected: 1" }
    );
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

  test("named_value_get handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "nv-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "named_value_get",
      { resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1" },
      client
    );
    expect(result).toEqual({ name: "nv-1" });
    expect(String(calls[0]?.url).startsWith(`${BASE}/nv-1?`)).toBe(true);
  });

  test("named_value_create_or_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "nv-2" }));
    const client = makeClient(fetch);
    const body = { properties: { displayName: "created", value: "v", secret: true } };
    const result = await callMcpTool(
      "named_value_create_or_update",
      { resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-2", body },
      client
    );
    expect(result).toEqual({ name: "nv-2" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("named_value_list_value handler posts to the listValue action", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: "s3cr3t" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "named_value_list_value",
      { resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1", subscriptionId: "sub-9" },
      client
    );
    expect(result).toEqual({ value: "s3cr3t" });
    expect(String(calls[0]?.url)).toContain("/subscriptions/sub-9/resourceGroups/rg-1/");
    expect(calls[0]?.method).toBe("POST");
  });

  test("named_value_delete handler requires If-Match", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "named_value_delete",
      { resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1", ifMatch: "etag-1" },
      client
    );
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("named_value_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1", extra: true })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1" }).success
    ).toBe(true);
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
      expect(ep.operationId.startsWith("NamedValue_")).toBe(true);
      expect(ep.path.startsWith("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}")).toBe(true);
      expect(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });
});
