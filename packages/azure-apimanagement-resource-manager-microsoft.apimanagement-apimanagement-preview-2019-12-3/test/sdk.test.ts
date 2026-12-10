import { describe, expect, test } from "bun:test";
import {
  ApiManagementClient,
  ApiManagementError,
  SDK_ENDPOINTS,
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ApiManagementClient {
  return new ApiManagementClient({
    subscriptionId: "sub-1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const scope = { resourceGroupName: "rg-1", serviceName: "apim-1" };
const base =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

describe("ApiManagementClient", () => {
  test("listByService issues a bearer-authenticated GET with an api-version query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ id: "ip-1", name: "facebook" }] }));
    const client = makeClient(fetch);
    const list = await client.listByService(scope);
    expect(list.value).toEqual([{ id: "ip-1", name: "facebook" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${base}/identityProviders?api-version=2019-12-01-preview`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("get interpolates the identity provider name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "google", properties: { clientId: "abc" } }));
    const client = makeClient(fetch);
    const provider = await client.get(scope, "google");
    expect(provider.properties?.clientId).toBe("abc");
    expect(calls[0]?.url).toBe(`${base}/identityProviders/google?api-version=2019-12-01-preview`);
  });

  test("getEntityTag sends HEAD and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: '"tag-1"' } }));
    const client = makeClient(fetch);
    await expect(client.getEntityTag(scope, "twitter")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(`${base}/identityProviders/twitter?api-version=2019-12-01-preview`);
  });

  test("createOrUpdate serialises the body and forwards If-Match", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "aad", properties: { clientId: "id-1" } }));
    const client = makeClient(fetch);
    const created = await client.createOrUpdate(scope, "aad", { properties: { clientId: "id-1" } }, '"etag-1"');
    expect(created.name).toBe("aad");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { clientId: "id-1" } });
  });

  test("update accepts a 204 No Content response with a required ETag", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.update(scope, "aad", { properties: { clientSecret: "s" } }, '"etag-2"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-2"');
  });

  test("delete accepts both 200 and 204 responses", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? new Response(null, { status: 200 }) : new Response(null, { status: 204 })
    );
    const client = makeClient(fetch);
    await expect(client.delete(scope, "aad", '"etag-3"')).resolves.toBeUndefined();
    await expect(client.delete(scope, "aad", '"etag-3"')).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listSecrets posts to the listSecrets action and returns the secret", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { clientSecret: "super-secret" }));
    const client = makeClient(fetch);
    const secret = await client.listSecrets(scope, "aad");
    expect(secret.clientSecret).toBe("super-secret");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${base}/identityProviders/aad/listSecrets?api-version=2019-12-01-preview`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const list = await client.listByService(scope);
    expect(list.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { code: "NotFound", message: "Identity provider not found" }));
    const client = makeClient(fetch);
    const err = await client.get(scope, "aad").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Identity provider not found");
  });

  test("honours Retry-After on 429 responses", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "throttled" }, { "Retry-After": "0" })
        : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.listByService(scope);
    expect(calls).toHaveLength(2);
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
    await client.listSecrets(scope, "aad");
    await client.listSecrets(scope, "aad");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects a client without a subscription id", () => {
    expect(() => new ApiManagementClient({ subscriptionId: "" })).toThrow("subscriptionId is required");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}",
      { subscriptionId: "sub 1", resourceGroupName: "rg-1" },
      { "api-version": "2019-12-01-preview", filter: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/resourceGroups/rg-1?api-version=2019-12-01-preview"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/identityProviders")).toThrow();
  });

  test("rejects CRLF injection in path values", () => {
    expect(() => buildUrl("https://management.azure.com", "/{name}", { name: "a\r\nX-Injected: 1" })).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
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

  test("identity_provider_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "facebook" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("identity_provider_list_by_service", { ...scope }, client);
    expect(result).toEqual({ value: [{ name: "facebook" }] });
    expect(calls[0]?.url).toBe(`${base}/identityProviders?api-version=2019-12-01-preview`);
  });

  test("identity_provider_create_or_update validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "google" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "identity_provider_create_or_update",
      { ...scope, identityProviderName: "google", body: { properties: { clientId: "cid", clientSecret: "cs" } } },
      client
    );
    expect(result).toEqual({ name: "google" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { clientId: "cid", clientSecret: "cs" } });
  });

  test("identity_provider_delete resolves to null after a 204", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "identity_provider_delete",
      { ...scope, identityProviderName: "aad", ifMatch: '"etag-9"' },
      client
    );
    expect(result).toBeNull();
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-9"');
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("identity_provider_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "apim-1" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "apim-1", identityProviderName: "aad", extra: 1 })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "apim-1", identityProviderName: "aad" }).success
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
    expect(keys.length).toBe(7);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/subscriptions/{subscriptionId}/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]).toContain(ep.method);
    }
  });
});
