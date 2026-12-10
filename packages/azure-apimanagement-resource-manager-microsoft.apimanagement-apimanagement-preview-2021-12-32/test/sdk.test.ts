import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_ID,
  CERTIFICATE_AUTHORITIES,
  CERTIFICATE_ID,
  GATEWAY_APIS,
  GATEWAY_ID,
  GATEWAY_KEYS,
  GATEWAY_PARAMS,
  GATEWAY_PATH,
  GATEWAY_TEMPLATE,
  GATEWAYS,
  HC_ID,
  HOSTNAME_CONFIGURATIONS,
  HOSTNAME_TEMPLATE,
  SERVICE_NAME,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SUB_ID,
  TOKEN,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const GATEWAYS_PATH = `${SERVICE_PATH}/gateways`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`GET ${GATEWAY_TEMPLATE.replace("/{gatewayId}", "")}`);
    expect(keys).toContain(`HEAD ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`GET ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`PUT ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/listKeys`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/regenerateKey`);
    expect(keys).toContain(`POST ${GATEWAY_TEMPLATE}/generateToken`);
    expect(keys).toContain(`GET ${GATEWAY_TEMPLATE}/hostnameConfigurations`);
    expect(keys).toContain(`HEAD ${HOSTNAME_TEMPLATE}`);
    expect(keys).toContain(`GET ${HOSTNAME_TEMPLATE}`);
    expect(keys).toContain(`PUT ${HOSTNAME_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${HOSTNAME_TEMPLATE}`);
    expect(keys).toContain(`GET ${GATEWAY_TEMPLATE}/apis`);
    expect(keys).toContain(`HEAD ${GATEWAY_TEMPLATE}/apis/{apiId}`);
    expect(keys).toContain(`PUT ${GATEWAY_TEMPLATE}/apis/{apiId}`);
    expect(keys).toContain(`DELETE ${GATEWAY_TEMPLATE}/apis/{apiId}`);
    expect(keys).toContain(`GET ${GATEWAY_TEMPLATE}/certificateAuthorities`);
    expect(keys).toContain(`HEAD ${GATEWAY_TEMPLATE}/certificateAuthorities/{certificateId}`);
    expect(keys).toContain(`GET ${GATEWAY_TEMPLATE}/certificateAuthorities/{certificateId}`);
    expect(keys).toContain(`PUT ${GATEWAY_TEMPLATE}/certificateAuthorities/{certificateId}`);
    expect(keys).toContain(`DELETE ${GATEWAY_TEMPLATE}/certificateAuthorities/{certificateId}`);
    expect(keys).toHaveLength(23);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("gatewayListByService hits the gateways path with api-version, paging and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAYS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.gatewayListByService({ ...SERVICE_PARAMS, $top: 10, $filter: "name eq 'gw'" });
    expect(result).toEqual(GATEWAYS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(GATEWAYS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'gw'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("gatewayGetEntityTag returns the ETag header of a HEAD probe", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.gatewayGetEntityTag(GATEWAY_PARAMS);
    expect(result).toEqual({ etag: "W/\"abc\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(GATEWAY_PATH);
  });

  test("gatewayCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GATEWAY_ID }, 200, { ETag: "\"v1\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.gatewayCreateOrUpdate(
      GATEWAY_PARAMS,
      { properties: { description: "edge" } },
      { ifMatch: "*" }
    );
    expect(result).toEqual({ name: GATEWAY_ID });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { description: "edge" } }));
  });

  test("gatewayUpdate and gatewayDelete use PATCH and DELETE on the gateway path", async () => {
    const patch = mockFetch(() => json({ name: GATEWAY_ID }));
    await new OrchidClient({ fetch: patch.fetch }).gatewayUpdate(GATEWAY_PARAMS, {});
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    await expect(
      new OrchidClient({ fetch: del.fetch }).gatewayDelete(GATEWAY_PARAMS)
    ).resolves.toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
    expect(del.calls[0]?.url.pathname).toBe(GATEWAY_PATH);
  });

  test("gatewayListKeys, gatewayRegenerateKey and gatewayGenerateToken post to their sub-routes", async () => {
    const keys = mockFetch(() => json(GATEWAY_KEYS));
    await expect(
      new OrchidClient({ fetch: keys.fetch }).gatewayListKeys(GATEWAY_PARAMS)
    ).resolves.toEqual(GATEWAY_KEYS);
    expect(keys.calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/listKeys`);

    const regen = mockFetch(() => new Response(null, { status: 204 }));
    await new OrchidClient({ fetch: regen.fetch }).gatewayRegenerateKey(GATEWAY_PARAMS, {
      keyType: "primary",
    });
    expect(regen.calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/regenerateKey`);
    expect(regen.calls[0]?.body).toBe(JSON.stringify({ keyType: "primary" }));

    const token = mockFetch(() => json(TOKEN));
    await expect(
      new OrchidClient({ fetch: token.fetch }).gatewayGenerateToken(GATEWAY_PARAMS, {
        keyType: "secondary",
        expiry: "2025-01-01T00:00:00Z",
      })
    ).resolves.toEqual(TOKEN);
    expect(token.calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/generateToken`);
  });

  test("hostname configuration routes cover list, get, tag, create and delete", async () => {
    const params = { ...GATEWAY_PARAMS, hcId: HC_ID };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 3) {
        return new Response(null, { status: 200, headers: { ETag: "\"hc\"" } });
      }
      return json(HOSTNAME_CONFIGURATIONS);
    });
    const client = new OrchidClient({ fetch });
    await client.gatewayHostnameConfigurationListByService(params);
    await client.gatewayHostnameConfigurationGet(params);
    await expect(client.gatewayHostnameConfigurationGetEntityTag(params)).resolves.toEqual({
      etag: "\"hc\"",
    });
    await client.gatewayHostnameConfigurationCreateOrUpdate(params, { properties: { hostname: "h" } });
    await client.gatewayHostnameConfigurationDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "HEAD", "PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/hostnameConfigurations`);
    expect(calls[1]?.url.pathname).toBe(`${GATEWAY_PATH}/hostnameConfigurations/${HC_ID}`);
  });

  test("gateway API association routes cover list, tag, create and delete", async () => {
    const params = { ...GATEWAY_PARAMS, apiId: API_ID };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 2 ? new Response(null, { status: 200 }) : json(GATEWAY_APIS)
    );
    const client = new OrchidClient({ fetch });
    await client.gatewayApiListByService(params);
    await expect(client.gatewayApiGetEntityTag(params)).resolves.toEqual({});
    await client.gatewayApiCreateOrUpdate(params, { properties: { provisioningState: "created" } });
    await client.gatewayApiDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD", "PUT", "DELETE"]);
    expect(calls[2]?.url.pathname).toBe(`${GATEWAY_PATH}/apis/${API_ID}`);
    expect(calls[2]?.body).toBe(JSON.stringify({ properties: { provisioningState: "created" } }));
  });

  test("certificate authority routes cover list, get, tag, create and delete", async () => {
    const params = { ...GATEWAY_PARAMS, certificateId: CERTIFICATE_ID };
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE_AUTHORITIES));
    const client = new OrchidClient({ fetch });
    await client.gatewayCertificateAuthorityListByService(params);
    await client.gatewayCertificateAuthorityGet(params);
    await client.gatewayCertificateAuthorityGetEntityTag(params);
    await client.gatewayCertificateAuthorityCreateOrUpdate(params, { properties: { isTrusted: true } });
    await client.gatewayCertificateAuthorityDelete(params);
    expect(calls).toHaveLength(5);
    expect(calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/certificateAuthorities`);
    expect(calls[4]?.url.pathname).toBe(`${GATEWAY_PATH}/certificateAuthorities/${CERTIFICATE_ID}`);
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAYS));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.gatewayListByService({ ...SERVICE_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/gateways`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(GATEWAYS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.gatewayListByService(SERVICE_PARAMS)).resolves.toEqual(GATEWAYS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.gatewayGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.gatewayGet(GATEWAY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.gatewayDelete(GATEWAY_PARAMS)).resolves.toBeUndefined();
  });

  test("blocks path traversal and CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    const { fetch } = mockFetch(() => json(GATEWAYS));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(injected.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const tokenInjected = new OrchidClient({ fetch, accessToken: "a\r\nb" });
    await expect(tokenInjected.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.gatewayListByService(SERVICE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateway_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GATEWAYS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gateway_list_by_service");
    if (!tool) {
      throw new Error("gateway_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, $top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAYS));
  });

  test("gateway_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("gateway_get", { ...GATEWAY_PARAMS, gatewayId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("gateway_get", GATEWAY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("gateway_create_or_update forwards the body through the write schema", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GATEWAY_ID }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("gateway_create_or_update", {
      ...GATEWAY_PARAMS,
      body: { properties: { description: "edge" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { description: "edge" } }));
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(createClient({}).baseUrl).toBe("https://management.azure.com");
  });
});
