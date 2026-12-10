import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { GatewayClient, GatewayApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): GatewayClient {
  return new GatewayClient({
    baseUrl: "https://management.azure.com",
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "apim-1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SCOPE = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const BASE = "https://management.azure.com";

describe("GatewayClient", () => {
  test("listGateways issues a bearer-authenticated GET with api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "gw-1" }] }));
    const client = makeClient(fetch);
    const result = await client.listGateways({ $top: 5 });
    expect(result).toEqual({ value: [{ name: "gw-1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}${SCOPE}/gateways?api-version=2021-04-01-preview&%24top=5`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getGateway interpolates the gateway identifier into the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "gw-1", properties: { description: "d" } }));
    const client = makeClient(fetch);
    const gw = await client.getGateway("gw-1");
    expect(gw.name).toBe("gw-1");
    expect(calls[0]?.url).toBe(`${BASE}${SCOPE}/gateways/gw-1?api-version=2021-04-01-preview`);
  });

  test("getGatewayEntityTag performs a HEAD request and surfaces the ETag", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200, headers: { ETag: "abc123" } }));
    const client = makeClient(fetch);
    const tag = await client.getGatewayEntityTag("gw-1");
    expect(calls[0]?.method).toBe("HEAD");
    expect(tag).toEqual({ status: 200, etag: "abc123" });
  });

  test("createOrUpdateGateway sends a JSON body and the If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "gw-2" }));
    const client = makeClient(fetch);
    const gw = await client.createOrUpdateGateway("gw-2", { properties: { description: "new" } }, "etag-1");
    expect(gw.name).toBe("gw-2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { description: "new" } });
  });

  test("updateGateway issues PATCH with the required If-Match header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "gw-1" }));
    const client = makeClient(fetch);
    await client.updateGateway("gw-1", { properties: { description: "updated" } }, "*");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("deleteGateway accepts a 200 response with no content", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteGateway("gw-1", "etag-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}${SCOPE}/gateways/gw-1?api-version=2021-04-01-preview`);
  });

  test("listGatewayKeys posts to listKeys and returns the key pair", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { primary: "p", secondary: "s" }));
    const client = makeClient(fetch);
    const keys = await client.listGatewayKeys("gw-1");
    expect(keys).toEqual({ primary: "p", secondary: "s" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}${SCOPE}/gateways/gw-1/listKeys?api-version=2021-04-01-preview`);
  });

  test("regenerateGatewayKey serialises the key type body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.regenerateGatewayKey("gw-1", { keyType: "primary" })).resolves.toBeUndefined();
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ keyType: "primary" });
  });

  test("generateGatewayToken returns the shared access token", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { value: "SAS-token" }));
    const client = makeClient(fetch);
    const token = await client.generateGatewayToken("gw-1", { keyType: "secondary", expiry: "2030-01-01T00:00:00Z" });
    expect(token.value).toBe("SAS-token");
  });

  test("deleteGatewayCertificateAuthority accepts a 204 response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteGatewayCertificateAuthority("gw-1", "cert-1", "*")).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe(
      `${BASE}${SCOPE}/gateways/gw-1/certificateAuthorities/cert-1?api-version=2021-04-01-preview`
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listGateways();
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0" })
        : jsonResponse(200, { value: [{ name: "gw" }] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listGateways();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a GatewayApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: "ResourceNotFound", message: "Gateway not found" })
    );
    const client = makeClient(fetch);
    const err = await client.getGateway("missing").catch((e: unknown) => e);
    expect(err instanceof GatewayApiError).toBe(true);
    const apiError = err as GatewayApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { code: string }).code).toBe("ResourceNotFound");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new GatewayClient({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getGateway("gw-1");
    await client.getGateway("gw-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new GatewayClient({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      fetch: hangingFetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.getGateway("gw-1")).rejects.toThrow();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/gateways",
      { subscriptionId: "sub 1" },
      { "api-version": "2021-04-01-preview", $top: 10, $skip: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/gateways?api-version=2021-04-01-preview&%24top=10"
    );
  });

  test("rejects a missing path parameter", () => {
    expect(() => buildUrl("https://management.azure.com", "/gateways/{gatewayId}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects empty path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/gateways/{gatewayId}", { gatewayId: "" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/gateways")).toThrow();
  });

  test("keeps CRLF payloads percent-encoded instead of injecting headers", () => {
    const url = buildUrl("https://management.azure.com", "/me", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(url).toContain("X-Injected");
  });

  test("refuses path traversal through encoded separators", () => {
    const url = buildUrl("https://management.azure.com", "/gateways/{gatewayId}", { gatewayId: "../admin" });
    expect(url).toBe("https://management.azure.com/gateways/..%2Fadmin");
  });

  test("rejects header injection in header values", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new GatewayClient({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      fetch,
      token: "ok",
      maxRetries: 0,
      headers: { "X-Trace": "bad\r\nX-Evil: 1" },
    });
    await expect(client.getGateway("gw-1")).rejects.toThrow("CR or LF");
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

  test("gateway_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "gw-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("gateway_list_by_service", { $top: 1 }, client);
    expect(result).toEqual({ value: [{ name: "gw-1" }] });
    expect(calls[0]?.url).toBe(`${BASE}${SCOPE}/gateways?api-version=2021-04-01-preview&%24top=1`);
  });

  test("gateway_create_or_update validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "gw-1" }));
    const client = makeClient(fetch);
    await callMcpTool(
      "gateway_create_or_update",
      { gatewayId: "gw-1", body: { properties: { description: "d" } } },
      client
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { description: "d" } });
  });

  test("gateway_generate_token forwards the key type and expiry", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: "tok" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "gateway_generate_token",
      { gatewayId: "gw-1", body: { keyType: "primary", expiry: "2030-01-01T00:00:00Z" } },
      client
    );
    expect(result).toEqual({ value: "tok" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ keyType: "primary", expiry: "2030-01-01T00:00:00Z" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("gateway_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ gatewayId: "gw-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ gatewayId: "gw-1" }).success).toBe(true);
  });

  test("rejects an invalid gateway identifier at the schema boundary", () => {
    const tool = MCP_TOOLS_BY_NAME.get("gateway_get");
    expect(tool?.inputSchema.safeParse({ gatewayId: "bad id" }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("gateway_certificate_authority_delete requires an If-Match value", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(
      callMcpTool("gateway_certificate_authority_delete", { gatewayId: "gw-1", certificateId: "c-1" }, client)
    ).rejects.toThrow();
    await expect(
      callMcpTool(
        "gateway_certificate_authority_delete",
        { gatewayId: "gw-1", certificateId: "c-1", ifMatch: "*" },
        client
      )
    ).resolves.toBeUndefined();
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/subscriptions/")).toBe(true);
      expect(["GET", "PUT", "PATCH", "POST", "DELETE", "HEAD"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join(
          "packages",
          "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-33",
          "test"
        )
      )
    ).toBe(true);
  });
});
