import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API,
  API_COLLECTION,
  API_ID,
  API_PATH,
  AUTHORITY,
  AUTHORITY_COLLECTION,
  AUTHORITY_PATH,
  CERT_ID,
  GATEWAY,
  GATEWAY_COLLECTION,
  GATEWAY_ID,
  GATEWAY_KEYS,
  GATEWAY_PATH,
  GATEWAY_TOKEN,
  HOSTNAME_COLLECTION,
  HOSTNAME_CONFIG,
  HOSTNAME_ID,
  HOSTNAME_PATH,
  SERVICE,
  SUB_ID,
  TEMPLATES,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const GATEWAY_PARAMS = { ...SERVICE, gatewayId: GATEWAY_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.gateways}`,
      `HEAD ${TEMPLATES.gateway}`,
      `GET ${TEMPLATES.gateway}`,
      `PUT ${TEMPLATES.gateway}`,
      `PATCH ${TEMPLATES.gateway}`,
      `DELETE ${TEMPLATES.gateway}`,
      `POST ${TEMPLATES.listKeys}`,
      `POST ${TEMPLATES.regenerateKey}`,
      `POST ${TEMPLATES.generateToken}`,
      `GET ${TEMPLATES.hostnames}`,
      `HEAD ${TEMPLATES.hostname}`,
      `GET ${TEMPLATES.hostname}`,
      `PUT ${TEMPLATES.hostname}`,
      `DELETE ${TEMPLATES.hostname}`,
      `GET ${TEMPLATES.apis}`,
      `HEAD ${TEMPLATES.api}`,
      `PUT ${TEMPLATES.api}`,
      `DELETE ${TEMPLATES.api}`,
      `GET ${TEMPLATES.authorities}`,
      `HEAD ${TEMPLATES.authority}`,
      `GET ${TEMPLATES.authority}`,
      `PUT ${TEMPLATES.authority}`,
      `DELETE ${TEMPLATES.authority}`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("gatewayListByService hits the gateways path with api-version, filter and paging", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.gatewayListByService({ ...SERVICE, filter: "name eq 'gw1'", top: 10, skip: 0 });
    expect(result).toEqual(GATEWAY_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/gateways`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'gw1'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("gatewayGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.gatewayGet(GATEWAY_PARAMS);
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.url.pathname).toBe(GATEWAY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("gatewayGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.gatewayGetEntityTag(GATEWAY_PARAMS);
    expect(result).toEqual({ etag: '"v2"' });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("gatewayCreateOrUpdate sends a JSON PUT body, honours If-Match and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { description: "self-hosted gateway" } };
    const result = await client.gatewayCreateOrUpdate({ ...GATEWAY_PARAMS, body }, { ifMatch: '"etag-0"' });
    expect(result.name).toBe(GATEWAY_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-0"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("gatewayUpdate issues PATCH and gatewayDelete returns void for 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.gatewayUpdate({ ...GATEWAY_PARAMS, body: { properties: { description: "updated" } } });
    expect(updated).toEqual(GATEWAY);
    await expect(client.gatewayDelete(GATEWAY_PARAMS)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("gateway key, token and regeneration operations hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listKeys")) {
        return json(GATEWAY_KEYS);
      }
      if (url.pathname.endsWith("/generateToken")) {
        return json(GATEWAY_TOKEN);
      }
      return new Response(null, { status: 204 });
    });
    const client = createClient({ fetch });
    const keys = await client.gatewayListKeys(GATEWAY_PARAMS);
    expect(keys).toEqual(GATEWAY_KEYS);
    const token = await client.gatewayGenerateToken({
      ...GATEWAY_PARAMS,
      body: { expiry: "2026-01-01T00:00:00Z", keyType: "primary" },
    });
    expect(token).toEqual(GATEWAY_TOKEN);
    await expect(client.gatewayRegenerateKey({ ...GATEWAY_PARAMS, body: { keyType: "secondary" } })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => call.url.pathname.endsWith("/regenerateKey"))).toEqual([false, false, true]);
  });

  test("hostname configuration CRUD round-trips through the gateway hostname path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"hc-etag"' } });
      }
      if (init?.method === "PUT") {
        return json(HOSTNAME_CONFIG, 201);
      }
      if (url.pathname.endsWith("/hostnameConfigurations")) {
        return json(HOSTNAME_COLLECTION);
      }
      return json(HOSTNAME_CONFIG);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...GATEWAY_PARAMS, hcId: HOSTNAME_ID };
    const listed = await client.gatewayHostnameConfigurationListByService(GATEWAY_PARAMS);
    expect(listed).toEqual(HOSTNAME_COLLECTION);
    expect((await client.gatewayHostnameConfigurationGetEntityTag(params)).etag).toBe('"hc-etag"');
    expect(await client.gatewayHostnameConfigurationGet(params)).toEqual(HOSTNAME_CONFIG);
    const upserted = await client.gatewayHostnameConfigurationCreateOrUpdate({
      ...params,
      body: { properties: { hostname: "gateway.contoso.com" } },
    });
    expect(upserted).toEqual(HOSTNAME_CONFIG);
    await expect(client.gatewayHostnameConfigurationDelete(params)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD", "GET", "PUT", "DELETE"]);
    expect(calls[1]?.url.pathname).toBe(HOSTNAME_PATH);
  });

  test("gateway API association operations target the apis path", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"api-etag"' } });
      }
      if (init?.method === "PUT") {
        return json(API);
      }
      return json(API_COLLECTION);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...GATEWAY_PARAMS, apiId: API_ID };
    expect(await client.gatewayApiListByService(GATEWAY_PARAMS)).toEqual(API_COLLECTION);
    expect((await client.gatewayApiGetEntityTag(params)).etag).toBe('"api-etag"');
    expect(await client.gatewayApiCreateOrUpdate(params)).toEqual(API);
    await expect(client.gatewayApiDelete(params)).resolves.toBeUndefined();
    expect(calls[3]?.url.pathname).toBe(API_PATH);
  });

  test("certificate authority operations target the certificateAuthorities path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"ca-etag"' } });
      }
      if (init?.method === "PUT") {
        return json(AUTHORITY, 201);
      }
      if (url.pathname.endsWith("/certificateAuthorities")) {
        return json(AUTHORITY_COLLECTION);
      }
      return json(AUTHORITY);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...GATEWAY_PARAMS, certificateId: CERT_ID };
    expect(await client.gatewayCertificateAuthorityListByService(GATEWAY_PARAMS)).toEqual(AUTHORITY_COLLECTION);
    expect((await client.gatewayCertificateAuthorityGetEntityTag(params)).etag).toBe('"ca-etag"');
    expect(await client.gatewayCertificateAuthorityGet(params)).toEqual(AUTHORITY);
    expect(
      await client.gatewayCertificateAuthorityCreateOrUpdate({ ...params, body: { properties: { isTrusted: true } } })
    ).toEqual(AUTHORITY);
    await expect(client.gatewayCertificateAuthorityDelete(params)).resolves.toBeUndefined();
    expect(calls[4]?.url.pathname).toBe(AUTHORITY_PATH);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_COLLECTION));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.gatewayListByService(SERVICE);
    await client.gatewayListByService(SERVICE);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.gatewayGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.gatewayListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.gatewayGet(GATEWAY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.gatewayListByService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.gateway, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATES.gateway, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.gateways)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.gatewayListByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.gatewayListByService(SERVICE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateway_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gateway_list_by_service");
    if (!tool) {
      throw new Error("gateway_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_COLLECTION));
  });

  test("gateway_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("gateway_get", { ...GATEWAY_PARAMS, gatewayId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("gateway_get", GATEWAY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, entity tag and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      if (init?.method === "PUT") {
        return json(GATEWAY);
      }
      return json(HOSTNAME_CONFIG);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("gateway_create_or_update", {
      ...GATEWAY_PARAMS,
      body: { properties: { description: "gateway" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe(GATEWAY_ID);
    const entityTag = await server.callTool("gateway_get_entity_tag", GATEWAY_PARAMS);
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    const deleted = await server.callTool("gateway_delete", GATEWAY_PARAMS);
    expect(deleted.isError).toBeUndefined();
    const hostname = await server.callTool("gateway_hostname_configuration_get", {
      ...GATEWAY_PARAMS,
      hcId: HOSTNAME_ID,
    });
    expect(hostname.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "DELETE", "GET"]);
  });

  test("key, token and authority tools hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listKeys")) {
        return json(GATEWAY_KEYS);
      }
      if (url.pathname.endsWith("/generateToken")) {
        return json(GATEWAY_TOKEN);
      }
      if (url.pathname.endsWith("/regenerateKey")) {
        return new Response(null, { status: 204 });
      }
      return json(AUTHORITY_COLLECTION);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("gateway_list_keys", GATEWAY_PARAMS)).isError).toBeUndefined();
    const token = await server.callTool("gateway_generate_token", {
      ...GATEWAY_PARAMS,
      body: { expiry: "2026-01-01T00:00:00Z", keyType: "primary" },
    });
    expect(token.isError).toBeUndefined();
    const regenerated = await server.callTool("gateway_regenerate_key", {
      ...GATEWAY_PARAMS,
      body: { keyType: "primary" },
    });
    expect(regenerated.isError).toBeUndefined();
    const authorities = await server.callTool("gateway_certificate_authority_list_by_service", GATEWAY_PARAMS);
    expect(authorities.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname.split("/").pop())).toEqual([
      "listKeys",
      "generateToken",
      "regenerateKey",
      "certificateAuthorities",
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
