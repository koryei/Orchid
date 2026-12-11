import { describe, expect, test } from "bun:test";
import { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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

const GATEWAY_ROOT =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/gateways";

describe("ApiManagementClient", () => {
  test("listGateways issues an authenticated GET with api-version and query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "gw-1" }], count: 1 }));
    const client = makeClient(fetch);
    const result = await client.listGateways("sub-1", "rg-1", "svc-1", { top: 5, filter: "name eq 'gw'" });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${GATEWAY_ROOT}?api-version=2023-03-01-preview&top=5&filter=name+eq+%27gw%27`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getGateway interpolates the gateway path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "gw-1", properties: { description: "d" } }));
    const client = makeClient(fetch);
    const gateway = await client.getGateway("sub-1", "rg-1", "svc-1", "gw-1");
    expect(gateway.name).toBe("gw-1");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${GATEWAY_ROOT}/gw-1?api-version=2023-03-01-preview`
    );
  });

  test("getGatewayEntityTag performs a HEAD request and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: "abc" } }));
    const client = makeClient(fetch);
    await expect(client.getGatewayEntityTag("sub-1", "rg-1", "svc-1", "gw-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${GATEWAY_ROOT}/gw-1?api-version=2023-03-01-preview`
    );
  });

  test("createOrUpdateGateway sends a JSON body and an If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "gw-1" }));
    const client = makeClient(fetch);
    const body = { properties: { description: "edge" } };
    await client.createOrUpdateGateway("sub-1", "rg-1", "svc-1", "gw-1", body, "etag-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateGateway sends a PATCH with the required If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "gw-1" }));
    const client = makeClient(fetch);
    await client.updateGateway("sub-1", "rg-1", "svc-1", "gw-1", { properties: { description: "x" } }, "etag-2");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("deleteGateway accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteGateway("sub-1", "rg-1", "svc-1", "gw-1", "etag-3")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-3");
  });

  test("listGatewayKeys posts to listKeys and returns the key bundle", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { primary: "p", secondary: "s" }));
    const client = makeClient(fetch);
    const keys = await client.listGatewayKeys("sub-1", "rg-1", "svc-1", "gw-1");
    expect(keys).toEqual({ primary: "p", secondary: "s" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${GATEWAY_ROOT}/gw-1/listKeys?api-version=2023-03-01-preview`
    );
  });

  test("regenerateGatewayKey posts the key type and accepts 204", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await client.regenerateGatewayKey("sub-1", "rg-1", "svc-1", "gw-1", { keyType: "primary" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ keyType: "primary" });
  });

  test("generateGatewayToken returns the shared access token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: "token-value" }));
    const client = makeClient(fetch);
    const token = await client.generateGatewayToken("sub-1", "rg-1", "svc-1", "gw-1", { keyType: "secondary" });
    expect(token.value).toBe("token-value");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${GATEWAY_ROOT}/gw-1/generateToken?api-version=2023-03-01-preview`
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const collection = await client.listGateways("sub-1", "rg-1", "svc-1");
    expect(collection.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { primary: "p" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const keys = await client.listGatewayKeys("sub-1", "rg-1", "svc-1", "gw-1");
    expect(keys.primary).toBe("p");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: "NotFound", message: "Gateway not found" } }));
    const client = makeClient(fetch);
    const err = await client.getGateway("sub-1", "rg-1", "svc-1", "gw-1").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Gateway not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.invalidateDebugCredentials("sub-1", "rg-1", "svc-1", "gw-1");
    await client.invalidateDebugCredentials("sub-1", "rg-1", "svc-1", "gw-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/gateways",
      { subscriptionId: "sub 1" },
      { "api-version": "2023-03-01-preview", skip: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/providers/Microsoft.ApiManagement/gateways?api-version=2023-03-01-preview"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/gateways/{gatewayId}", { gatewayId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/gateways")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/gateways/{gatewayId}")).toThrow(
      "Missing required path parameter: gatewayId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/gateways", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and metadata", () => {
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

  test("list_gateways handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "gw-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "list_gateways",
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", top: 10 },
      client
    );
    expect(result).toEqual({ value: [{ name: "gw-1" }] });
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${GATEWAY_ROOT}?api-version=2023-03-01-preview&top=10`
    );
  });

  test("create_or_update_gateway handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "gw-1" }));
    const client = makeClient(fetch);
    const body = { properties: { description: "edge" } };
    await callMcpTool(
      "create_or_update_gateway",
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", gatewayId: "gw-1", body },
      client
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("regenerate_gateway_key handler forwards the key type", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "regenerate_gateway_key",
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", gatewayId: "gw-1", body: { keyType: "secondary" } },
      client
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ keyType: "secondary" });
  });

  test("get_certificate_authority handler interpolates the certificate path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "cert-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_certificate_authority",
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", gatewayId: "gw-1", certificateId: "cert-1" },
      client
    );
    expect(result).toEqual({ name: "cert-1" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${GATEWAY_ROOT}/gw-1/certificateAuthorities/cert-1?api-version=2023-03-01-preview`
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_gateway");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        gatewayId: "gw-1",
        extra: true,
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        gatewayId: "gw-1",
      }).success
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
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]).toContain(ep.method);
    }
  });
});
