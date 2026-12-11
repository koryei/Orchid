import { describe, expect, test } from "bun:test";
import { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import type { ServiceScope } from "../src/client";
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

const scope: ServiceScope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const BASE = "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/identityProviders";
const VERSION = "api-version=2023-03-01-preview";

describe("ApiManagementClient", () => {
  test("listByService issues a bearer-authenticated GET with the api-version query", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ name: "aad", properties: { type: "aad" } }], count: 1 })
    );
    const client = makeClient(fetch);
    const list = await client.listByService(scope);
    expect(list.count).toBe(1);
    expect(list.value?.[0]?.name).toBe("aad");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}?${VERSION}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("get interpolates every path parameter", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: "id-1", name: "facebook", properties: { clientId: "cid" } })
    );
    const client = makeClient(fetch);
    const provider = await client.get(scope, "facebook");
    expect(provider.properties?.clientId).toBe("cid");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/facebook?${VERSION}`);
  });

  test("getEntityTag performs a HEAD request and returns the ETag header", async () => {
    const { fetch, calls } = mockTransport(
      () => new Response(null, { status: 200, headers: { ETag: "\"AAAAAAAABBB=:1\"" } })
    );
    const client = makeClient(fetch);
    const etag = await client.getEntityTag(scope, "google");
    expect(etag).toBe("\"AAAAAAAABBB=:1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(`${BASE}/google?${VERSION}`);
  });

  test("createOrUpdate sends a JSON body and an optional If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "twitter", properties: { type: "twitter" } }));
    const client = makeClient(fetch);
    const body = { properties: { clientId: "cid", clientSecret: "sec" } };
    const created = await client.createOrUpdate(scope, "twitter", body, "*");
    expect(created.name).toBe("twitter");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("update requires an If-Match header and patches the properties", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "microsoft", properties: { clientId: "new" } }));
    const client = makeClient(fetch);
    const updated = await client.update(scope, "microsoft", { properties: { clientId: "new" } }, "etag-1");
    expect(updated.properties?.clientId).toBe("new");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("delete accepts a 200 or 204 response with an empty body", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? new Response(null, { status: 200 }) : new Response(null, { status: 204 })
    );
    const client = makeClient(fetch);
    await expect(client.delete(scope, "aad", "*")).resolves.toBeUndefined();
    await expect(client.delete(scope, "aadB2C", "etag-2")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.url).toBe(`${BASE}/aadB2C?${VERSION}`);
  });

  test("listSecrets posts to the listSecrets sub-resource and returns the secret", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { clientSecret: "super-secret" }));
    const client = makeClient(fetch);
    const secret = await client.listSecrets(scope, "aad");
    expect(secret.clientSecret).toBe("super-secret");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/aad/listSecrets?${VERSION}`);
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

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { clientSecret: "later" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const secret = await client.listSecrets(scope, "facebook");
    expect(secret.clientSecret).toBe("later");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Identity provider not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.get(scope, "aad").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Identity provider not found");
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
    await client.listByService(scope);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends the query string", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/identityProviders",
      { subscriptionId: "sub 1" },
      { "api-version": "2023-03-01-preview", skip: undefined }
    );
    expect(url).toBe("https://management.azure.com/subscriptions/sub%201/identityProviders?api-version=2023-03-01-preview");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/identityProviders")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/identityProviders", undefined, {
      q: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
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
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "aad" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("identity_provider_list_by_service", scope, client);
    expect(result).toEqual({ value: [{ name: "aad" }] });
    expect(calls[0]?.url).toBe(`${BASE}?${VERSION}`);
  });

  test("identity_provider_create_or_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "google" }));
    const client = makeClient(fetch);
    const body = { properties: { clientId: "cid", clientSecret: "sec", type: "google" } };
    const result = await callMcpTool(
      "identity_provider_create_or_update",
      { ...scope, identityProviderName: "google", body },
      client
    );
    expect(result).toEqual({ name: "google" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("identity_provider_update handler forwards the required If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "aad" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "identity_provider_update",
      { ...scope, identityProviderName: "aad", body: { properties: { clientId: "cid" } }, ifMatch: "etag-9" },
      client
    );
    expect(result).toEqual({ name: "aad" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("identity_provider_get_entity_tag handler returns the ETag", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: "tag-1" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("identity_provider_get_entity_tag", { ...scope, identityProviderName: "aad" }, client);
    expect(result).toBe("tag-1");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("identity_provider_list_secrets handler posts to listSecrets", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { clientSecret: "s3cr3t" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("identity_provider_list_secrets", { ...scope, identityProviderName: "aadB2C" }, client);
    expect(result).toEqual({ clientSecret: "s3cr3t" });
    expect(calls[0]?.url).toBe(`${BASE}/aadB2C/listSecrets?${VERSION}`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("identity_provider_list_by_service");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...scope, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(scope).success).toBe(true);
  });

  test("rejects an unknown identity provider name", () => {
    const tool = MCP_TOOLS_BY_NAME.get("identity_provider_get");
    expect(tool?.inputSchema.safeParse({ ...scope, identityProviderName: "okta" }).success).toBe(false);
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
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]).toContain(ep.method);
    }
  });
});
