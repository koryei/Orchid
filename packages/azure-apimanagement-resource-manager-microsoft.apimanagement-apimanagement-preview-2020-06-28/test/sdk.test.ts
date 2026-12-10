import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServiceScope,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const scope: ServiceScope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const gatewayBase =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/gateways";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(23);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain(
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}"
    );
  });
});

describe("OrchidClient", () => {
  test("gatewaysList builds the ARM path with api-version and OData options", async () => {
    const payload = { value: [{ name: "gw-1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.gatewaysList(scope, { filter: "name eq 'gw-1'", top: 5, skip: 2 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(gatewayBase);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'gw-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gatewayGetEntityTag performs a HEAD request and surfaces the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.gatewayGetEntityTag(scope, "gw-1");
    expect(result.etag).toBe('"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${gatewayBase}/gw-1`);
  });

  test("gatewayCreateOrUpdate sends a JSON body and honours If-Match", async () => {
    const gateway = { id: "gw", properties: { locationData: {} } };
    const { fetch, calls } = mockFetch(() => json(gateway, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.gatewayCreateOrUpdate(scope, "gw-1", gateway, '"etag-1"');
    expect(result).toEqual(gateway);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(gateway);
  });

  test("gatewayDelete resolves for a 204 response with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.gatewayDelete(scope, "gw-1", '"etag-1"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("gatewayListKeys posts to the listKeys sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ primary: "p", secondary: "s" }));
    const client = new OrchidClient({ fetch });
    const keys = await client.gatewayListKeys(scope, "gw-1");
    expect(keys.primary).toBe("p");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${gatewayBase}/gw-1/listKeys`);
  });

  test("gatewayGenerateToken posts the token request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "sa-token", expiresOn: "2030-01-01" }));
    const client = new OrchidClient({ fetch });
    const token = await client.gatewayGenerateToken(scope, "gw-1", { keyType: "primary", expiry: "2030-01-01" });
    expect(token.value).toBe("sa-token");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ keyType: "primary", expiry: "2030-01-01" });
  });

  test("path parameters are percent-encoded so they cannot escape the origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ca-1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.gatewayCertificateAuthorityCreateOrUpdate(scope, "gw-1", "ca/1", { properties: { isTrusted: true } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${gatewayBase}/gw-1/certificateAuthorities/ca%2F1`);
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.gatewaysList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.gatewayGet(scope, "gw-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.gatewayGet(scope, "gw-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.gatewayGet(scope, "gw-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.gatewayGet(scope, "gw-1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and non-HTTP base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/gateways/{gatewayId}")).toThrow("Missing path parameter: gatewayId");
    expect(() => client.buildUrl("/gateways/{gatewayId}", { gatewayId: "" })).toThrow(
      "Missing path parameter: gatewayId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/gateways")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.gatewayGet(scope, "gw-1")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(23);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateway_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "gw-1", properties: {} }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gateway_get");
    if (!tool) {
      throw new Error("gateway_get tool missing");
    }
    const result = await tool.handler({ ...scope, gatewayId: "gw-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ name: "gw-1", properties: {} });
    expect(calls).toHaveLength(1);
  });

  test("gateway_list_by_service forwards OData options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("gateway_list_by_service", { ...scope, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("gateway_delete returns an ok envelope for 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("gateway_delete", { ...scope, gatewayId: "gw-1", ifMatch: '"e"' });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ ok: true });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("gateway_get", { ...scope });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("gateway_get", { ...scope, gatewayId: "gw-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("gateway_regenerate_key rejects an unknown key type", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("gateway_regenerate_key", {
      ...scope,
      gatewayId: "gw-1",
      keyType: "tertiary",
    });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
