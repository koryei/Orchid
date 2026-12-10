import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const service = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const gateway = { ...service, gatewayId: "gw-1" };
const SERVICE_PREFIX = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers all 23 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`HEAD ${SERVICE_TEMPLATE}/gateways/{gatewayId}`);
    expect(keys).toContain(`POST ${SERVICE_TEMPLATE}/gateways/{gatewayId}/listKeys`);
    expect(keys).toContain(
      `DELETE ${SERVICE_TEMPLATE}/gateways/{gatewayId}/certificateAuthorities/{certificateId}`
    );
    expect(new Set(keys).size).toBe(23);
  });
});

describe("OrchidClient", () => {
  test("gatewayListByService builds the path, api-version and OData query", async () => {
    const payload = { count: 1, value: [{ id: "gw-1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.gatewayListByService(service, { filter: "name eq 'gw'", top: 10, skip: 5 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_PREFIX}/gateways`);
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'gw'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("gatewayGetEntityTag issues a HEAD request and ignores the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "abc" } }));
    const client = createClient({ fetch });
    await expect(client.gatewayGetEntityTag(gateway)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PREFIX}/gateways/gw-1`);
  });

  test("gatewayUpdate sends If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "gw-1", properties: { description: "new" } }));
    const client = new OrchidClient({ fetch });
    const body = { properties: { description: "new" } };
    const result = await client.gatewayUpdate(gateway, body, "W/\"etag-1\"");
    expect(result.id).toBe("gw-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("gatewayListKeys posts without a body and decodes keys", async () => {
    const payload = { primary: "p-key", secondary: "s-key" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const keys = await client.gatewayListKeys(gateway);
    expect(keys).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PREFIX}/gateways/gw-1/listKeys`);
  });

  test("gatewayHostnameConfigurationCreateOrUpdate resolves both path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "hc-1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.gatewayHostnameConfigurationCreateOrUpdate({ ...gateway, hcId: "hc-1" }, { properties: {} }, "etag");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PREFIX}/gateways/gw-1/hostnameConfigurations/hc-1`);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("gatewayApiDelete sends DELETE and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.gatewayApiDelete({ ...gateway, apiId: "api-1" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PREFIX}/gateways/gw-1/apis/api-1`);
  });

  test("gatewayCertificateAuthorityGet uses the certificateId path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "ca-1", properties: { isTrusted: true } }));
    const client = new OrchidClient({ fetch });
    const result = await client.gatewayCertificateAuthorityGet({ ...gateway, certificateId: "ca-1" });
    expect(result.id).toBe("ca-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_PREFIX}/gateways/gw-1/certificateAuthorities/ca-1`
    );
  });

  test("honours a custom baseUrl and per-call apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.gatewayApiListByService(gateway, {}, { apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/root/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/gateways/gw-1/apis"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.gatewayListByService(service)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.gatewayGet(gateway).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.gatewayGet(gateway)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.gatewayGet(gateway)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/gateways/{gatewayId}", { gatewayId: "../../etc" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.gatewayGet(gateway)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/gateways")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(23);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(23);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateway_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "gw-1", properties: { description: "d" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gateway_get");
    if (!tool) {
      throw new Error("gateway_get tool missing");
    }
    const result = await tool.handler(gateway);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").id).toBe("gw-1");
    expect(calls).toHaveLength(1);
  });

  test("gateway_list_by_service validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("gateway_list_by_service", { subscriptionId: "", resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("gateway_list_by_service", { ...service, top: 5 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "InternalError" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("gateway_list_keys", gateway);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
