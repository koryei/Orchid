import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenIdConnectProviderClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type FetchLike,
  type OpenIdConnectProviderContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const BASE_OPTIONS: ClientOptions = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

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

function client(fetchImpl: FetchLike, overrides: Partial<ClientOptions> = {}): OpenIdConnectProviderClient {
  return new OpenIdConnectProviderClient({ ...BASE_OPTIONS, fetch: fetchImpl, maxRetries: 0, ...overrides });
}

const OPID = "apimService1";
const PROVIDERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_TEMPLATE = `${PROVIDERS_TEMPLATE}/{opid}`;
const PROVIDER_PREFIX =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/openidConnectProviders";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(7);
    expect(keys).toContain(`GET ${PROVIDERS_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${PROVIDER_TEMPLATE}`);
    expect(keys).toContain(`GET ${PROVIDER_TEMPLATE}`);
    expect(keys).toContain(`PUT ${PROVIDER_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${PROVIDER_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${PROVIDER_TEMPLATE}`);
    expect(keys).toContain(`POST ${PROVIDER_TEMPLATE}/listSecrets`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OpenIdConnectProviderClient", () => {
  test("listByService forwards OData paging and api-version", async () => {
    const payload = {
      value: [{ name: OPID, properties: { clientId: "client-id", displayName: "provider" } }],
      nextLink: "",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await client(fetch).listByService({ filter: "name eq 'contoso'", top: 5, skip: 2 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(PROVIDER_PREFIX);
    expect(url.searchParams.get("$filter")).toBe("name eq 'contoso'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("get resolves the opid path parameter", async () => {
    const provider: OpenIdConnectProviderContract = {
      name: OPID,
      properties: { clientId: "client-id", displayName: "provider" },
    };
    const { fetch, calls } = mockFetch(() => json(provider));
    const result = await client(fetch).get(OPID);
    expect(result).toEqual(provider);
    expect(calls[0]?.url).toBe(`https://management.azure.com${PROVIDER_PREFIX}/${OPID}?api-version=2020-06-01-preview`);
  });

  test("createOrUpdate sends the JSON body and optional If-Match header", async () => {
    const created: OpenIdConnectProviderContract = { name: OPID, properties: { clientId: "client-id" } };
    const { fetch, calls } = mockFetch(() => json(created, 201, { ETag: "\"abc\"" }));
    const body = { properties: { clientId: "client-id", displayName: "provider" } };
    const result = await client(fetch).createOrUpdate(OPID, body, { ifMatch: "*" });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("update sends PATCH with If-Match and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPID }));
    await client(fetch).update(OPID, { properties: { displayName: "renamed" } }, "*");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { displayName: "renamed" } }));
  });

  test("delete sends If-Match and tolerates empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    await client(fetch).delete(OPID, { ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url).toContain(`${PROVIDER_PREFIX}/${OPID}?api-version=2020-06-01-preview`);
  });

  test("getEntityTag reads the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"5d1b1c40\"" } }));
    const result = await client(fetch).getEntityTag(OPID);
    expect(result.etag).toBe("\"5d1b1c40\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("listSecrets posts to the listSecrets sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "secret-value" }));
    const result = await client(fetch).listSecrets(OPID);
    expect(result.clientSecret).toBe("secret-value");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain(`${PROVIDER_PREFIX}/${OPID}/listSecrets`);
  });

  test("sends a bearer token from a static token or async provider", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await client(fetch, { accessToken: "static-token" }).get(OPID);
    await client(fetch, { getAccessToken: () => "dynamic-token" }).get(OPID);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "throttled" } }, 429, { "Retry-After": "0" }) : json({ name: OPID })
    );
    const result = await client(fetch, { maxRetries: 2, baseDelayMs: 1 }).get(OPID);
    expect(result.name).toBe(OPID);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const error = await client(fetch, { maxRetries: 1, baseDelayMs: 1 })
      .get(OPID)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    await expect(client(fetch, { maxRetries: 3 }).get(OPID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch).get(OPID)).rejects.toThrow("Malformed JSON response");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(client(fetchImpl).get(OPID, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const sdk = client(globalThis.fetch);
    expect(() => sdk.buildUrl(`${PROVIDER_PREFIX}/{opid}`, { opid: "../../secrets" })).toThrow("Unsafe path parameter");
    expect(() => sdk.buildUrl(`${PROVIDER_PREFIX}/{opid}`, { opid: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => sdk.buildUrl(`${PROVIDER_PREFIX}/{opid}`)).toThrow("Missing required path parameter");
    expect(() => client(globalThis.fetch, { baseUrl: "ftp://example.test" }).buildUrl(PROVIDER_PREFIX)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(client(fetch).delete(OPID, { ifMatch: "*\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("createClient factory requires subscription, resource group and service", () => {
    expect(createClient({ ...BASE_OPTIONS, fetch: globalThis.fetch })).toBeInstanceOf(OpenIdConnectProviderClient);
    expect(() => new OpenIdConnectProviderClient({ subscriptionId: "", resourceGroupName: "rg", serviceName: "svc" })).toThrow(
      "subscriptionId, resourceGroupName and serviceName are required"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("open_id_connect_provider_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ name: OPID, properties: { clientId: "client-id" } }));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "open_id_connect_provider_get");
    if (!tool) {
      throw new Error("open_id_connect_provider_get tool missing");
    }
    const result = await tool.handler({ opid: OPID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("client-id");
  });

  test("open_id_connect_provider_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "conflict" } }, 409));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("open_id_connect_provider_create_or_update", {
      opid: OPID,
      properties: { displayName: "missing client id" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("open_id_connect_provider_create_or_update", {
      opid: OPID,
      properties: { clientId: "client-id" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("open_id_connect_provider_list_secrets handler returns the secret", async () => {
    const { fetch } = mockFetch(() => json({ clientSecret: "secret-value" }));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("open_id_connect_provider_list_secrets", { opid: OPID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ clientSecret: "secret-value" }));
  });

  test("open_id_connect_provider_get_entity_tag handler returns the raw ETag text", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"tag\"" } }));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "open_id_connect_provider_get_entity_tag");
    if (!tool) {
      throw new Error("open_id_connect_provider_get_entity_tag tool missing");
    }
    const result = await tool.handler({ opid: OPID });
    expect(result.content[0]?.text).toBe("\"tag\"");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(client(globalThis.fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-31"
    );
  });
});
