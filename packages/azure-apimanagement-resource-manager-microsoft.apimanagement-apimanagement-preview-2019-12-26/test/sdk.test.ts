import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { API_VERSION, ApiManagementError, OpenIdConnectProviderClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): OpenIdConnectProviderClient {
  return new OpenIdConnectProviderClient({
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUB = "sub-1";
const RG = "rg-1";
const SVC = "apim-1";
const OPID = "oidc-1";
const SERVICE_URL = `https://management.azure.com/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}`;

describe("OpenIdConnectProviderClient", () => {
  test("listByService issues a bearer-authenticated GET with api-version and paging options", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ name: OPID, properties: { displayName: "contoso" } }], nextLink: "next" })
    );
    const client = makeClient(fetch);
    const page = await client.listByService(SUB, RG, SVC, { filter: "name eq 'oidc-1'", top: 5, skip: 10 });
    expect(page.value).toHaveLength(1);
    expect(page.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(url.origin + url.pathname).toBe(`${SERVICE_URL}/openidConnectProviders`);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(url.searchParams.get("$filter")).toBe("name eq 'oidc-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listByService omits unset paging parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await client.listByService(SUB, RG, SVC);
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.searchParams.has("$skip")).toBe(false);
  });

  test("getEntityTag performs a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: "W/\"etag-1\"" } }));
    const client = makeClient(fetch);
    const result = await client.getEntityTag(SUB, RG, SVC, OPID);
    expect(result.etag).toBe("W/\"etag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(String(calls[0]?.url)).toBe(`${SERVICE_URL}/openidConnectProviders/${OPID}?api-version=${API_VERSION}`);
  });

  test("getEntityTag returns an empty object when no ETag header is present", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.getEntityTag(SUB, RG, SVC, OPID)).resolves.toEqual({});
  });

  test("get interpolates the provider path and parses the contract", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: OPID, properties: { clientId: "client-1", displayName: "contoso" } })
    );
    const client = makeClient(fetch);
    const provider = await client.get(SUB, RG, SVC, OPID);
    expect(provider.name).toBe(OPID);
    expect(provider.properties?.clientId).toBe("client-1");
    expect(calls[0]?.method).toBe("GET");
    expect(String(calls[0]?.url)).toBe(`${SERVICE_URL}/openidConnectProviders/${OPID}?api-version=${API_VERSION}`);
  });

  test("createOrUpdate sends a JSON body and an optional If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OPID }));
    const client = makeClient(fetch);
    const body = { properties: { displayName: "contoso", clientId: "client-1" } };
    await client.createOrUpdate(SUB, RG, SVC, OPID, body, "etag-9");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("createOrUpdate omits If-Match when no ETag is supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: OPID }));
    const client = makeClient(fetch);
    await client.createOrUpdate(SUB, RG, SVC, OPID, { properties: { displayName: "contoso" } });
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("update accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.update(SUB, RG, SVC, OPID, { properties: { description: "x" } }, "etag-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { description: "x" } });
  });

  test("delete sends If-Match and tolerates an empty 200 response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.delete(SUB, RG, SVC, OPID, "etag-2")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
    expect(String(calls[0]?.url)).toBe(`${SERVICE_URL}/openidConnectProviders/${OPID}?api-version=${API_VERSION}`);
  });

  test("listSecrets posts to the listSecrets action and returns the secret", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { clientSecret: "s3cr3t" }));
    const client = makeClient(fetch);
    const secret = await client.listSecrets(SUB, RG, SVC, OPID);
    expect(secret.clientSecret).toBe("s3cr3t");
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.url)).toBe(
      `${SERVICE_URL}/openidConnectProviders/${OPID}/listSecrets?api-version=${API_VERSION}`
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [{ name: OPID }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listByService(SUB, RG, SVC);
    expect(page.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { clientSecret: "after-retry" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const secret = await client.listSecrets(SUB, RG, SVC, OPID);
    expect(secret.clientSecret).toBe("after-retry");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed ErrorResponse", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { code: "ResourceNotFound", message: "Provider not found" }));
    const client = makeClient(fetch);
    const err = await client.get(SUB, RG, SVC, OPID).catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect(apiError.errorResponse?.code).toBe("ResourceNotFound");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new OpenIdConnectProviderClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.get(SUB, RG, SVC, OPID);
    await client.get(SUB, RG, SVC, OPID);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a hung request once the timeout elapses", async () => {
    const fetchImpl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OpenIdConnectProviderClient({
      token: "t",
      fetch: fetchImpl as typeof globalThis.fetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.get(SUB, RG, SVC, OPID)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}",
      { subscriptionId: "sub 1", resourceGroupName: "rg-1" },
      { "api-version": API_VERSION, skip: undefined }
    );
    expect(url).toBe(
      `https://management.azure.com/subscriptions/sub%201/resourceGroups/rg-1?api-version=${API_VERSION}`
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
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

  test("list tool handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: OPID }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "openid_connect_provider_list_by_service",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC },
      client
    );
    expect(result).toEqual({ value: [{ name: OPID }] });
    expect(String(calls[0]?.url)).toBe(`${SERVICE_URL}/openidConnectProviders?api-version=${API_VERSION}`);
  });

  test("create_or_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OPID }));
    const client = makeClient(fetch);
    const body = { properties: { displayName: "contoso", clientId: "client-1" } };
    const result = await callMcpTool(
      "openid_connect_provider_create_or_update",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, opid: OPID, body },
      client
    );
    expect(result).toEqual({ name: OPID });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("list_secrets handler returns the client secret", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { clientSecret: "abc" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "openid_connect_provider_list_secrets",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, opid: OPID },
      client
    );
    expect(result).toEqual({ clientSecret: "abc" });
    expect(calls[0]?.method).toBe("POST");
  });

  test("delete handler requires an If-Match ETag", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "openid_connect_provider_delete",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, opid: OPID, ifMatch: "etag-1" },
      client
    );
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("openid_connect_provider_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, opid: OPID, extra: 1 })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, opid: OPID }).success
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
      expect(ep.operationId.startsWith("OpenIdConnectProvider_")).toBe(true);
      expect(ep.path.startsWith("/subscriptions/")).toBe(true);
      expect(["GET", "HEAD", "PUT", "PATCH", "DELETE", "POST"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join("packages", "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-26", "test")
      )
    ).toBe(true);
  });
});
