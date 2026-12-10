import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ApiManagementError, NamedValueClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): NamedValueClient {
  return new NamedValueClient({
    subscriptionId: "sub-1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SERVICE_PATH =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1";
const ENTITY_PATH = `${SERVICE_PATH}/namedValues/nv-1`;

describe("NamedValueClient", () => {
  test("listByService issues a bearer-authenticated GET with the api-version", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ id: "nv-1", properties: { displayName: "demo" } }], count: 1 })
    );
    const client = makeClient(fetch);
    const page = await client.listByService("rg-1", "svc-1");
    expect(page.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${SERVICE_PATH}/namedValues?api-version=2021-12-01-preview`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listByService forwards $filter, $top, $skip and isKeyVaultRefreshFailed", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await client.listByService("rg-1", "svc-1", {
      filter: "tags eq 'a'",
      top: 5,
      skip: 2,
      isKeyVaultRefreshFailed: true,
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("$filter")).toBe("tags eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("isKeyVaultRefreshFailed")).toBe("true");
  });

  test("getEntityTag performs a HEAD request and returns the ETag header", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: '"abc123"' } }));
    const client = makeClient(fetch);
    const etag = await client.getEntityTag("rg-1", "svc-1", "nv-1");
    expect(etag).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(`${ENTITY_PATH}?api-version=2021-12-01-preview`);
  });

  test("get returns the named value contract", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: "nv-1", name: "nv-1", properties: { displayName: "demo", tags: { env: "test" } } })
    );
    const client = makeClient(fetch);
    const contract = await client.get("rg-1", "svc-1", "nv-1");
    expect(contract.properties?.displayName).toBe("demo");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${ENTITY_PATH}?api-version=2021-12-01-preview`);
  });

  test("createOrUpdate sends a JSON body and an optional If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "nv-1", properties: { displayName: "demo" } }));
    const client = makeClient(fetch);
    const created = await client.createOrUpdate(
      "rg-1",
      "svc-1",
      "nv-1",
      { properties: { displayName: "demo", value: "plain" } },
      '"etag-1"'
    );
    expect(created.id).toBe("nv-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { displayName: "demo", value: "plain" } });
  });

  test("update PATCHes the entity with a required If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "nv-1", properties: { displayName: "renamed" } }));
    const client = makeClient(fetch);
    const updated = await client.update("rg-1", "svc-1", "nv-1", { properties: { displayName: "renamed" } }, '"etag-2"');
    expect(updated.properties?.displayName).toBe("renamed");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-2"');
  });

  test("delete accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.delete("rg-1", "svc-1", "nv-1", '"etag-3"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-3"');
  });

  test("listValue POSTs to the listValue action and returns the secret", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: "s3cr3t" }));
    const client = makeClient(fetch);
    const secret = await client.listValue("rg-1", "svc-1", "nv-1");
    expect(secret.value).toBe("s3cr3t");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${ENTITY_PATH}/listValue?api-version=2021-12-01-preview`);
  });

  test("refreshSecret POSTs to the refreshSecret action", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(202, { id: "nv-1" }));
    const client = makeClient(fetch);
    const refreshed = await client.refreshSecret("rg-1", "svc-1", "nv-1");
    expect(refreshed.id).toBe("nv-1");
    expect(calls[0]?.url).toBe(`${ENTITY_PATH}/refreshSecret?api-version=2021-12-01-preview`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { code: "ServiceUnavailable" } }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listByService("rg-1", "svc-1");
    expect(page.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying status, code and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Named value not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.get("rg-1", "svc-1", "nv-1").catch((failure: unknown) => failure);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFound");
    expect(apiError.body?.error?.message).toBe("Named value not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new NamedValueClient({
      subscriptionId: "sub-1",
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.get("rg-1", "svc-1", "nv-1");
    await client.get("rg-1", "svc-1", "nv-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("requires a subscriptionId", () => {
    expect(() => new NamedValueClient({ subscriptionId: "" })).toThrow("subscriptionId is required");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/namedValues",
      { subscriptionId: "sub 1" },
      { "api-version": "2021-12-01-preview", top: undefined }
    );
    expect(url).toBe("https://management.azure.com/subscriptions/sub%201/namedValues?api-version=2021-12-01-preview");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/namedValues/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/namedValues")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/namedValues/{id}", {})).toThrow(
      "Missing required path parameter: id"
    );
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

  test("named_value_get handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "nv-1", properties: { displayName: "demo" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("named_value_get", { resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1" }, client);
    expect(result).toEqual({ id: "nv-1", properties: { displayName: "demo" } });
    expect(calls[0]?.url).toBe(`${ENTITY_PATH}?api-version=2021-12-01-preview`);
  });

  test("named_value_create_or_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "nv-2" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "named_value_create_or_update",
      {
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        namedValueId: "nv-2",
        body: { properties: { displayName: "created", tags: { env: "dev" } } },
      },
      client
    );
    expect(result).toEqual({ id: "nv-2" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { displayName: "created", tags: { env: "dev" } } });
  });

  test("named_value_get_entity_tag handler returns the ETag", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: '"tag-9"' } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "named_value_get_entity_tag",
      { resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1" },
      client
    );
    expect(result).toBe('"tag-9"');
  });

  test("named_value_list_value handler returns the secret", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { value: "hidden" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "named_value_list_value",
      { resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1" },
      client
    );
    expect(result).toEqual({ value: "hidden" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("named_value_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1", namedValueId: "nv-1" }).success).toBe(true);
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
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-41", "test"))).toBe(true);
  });
});
