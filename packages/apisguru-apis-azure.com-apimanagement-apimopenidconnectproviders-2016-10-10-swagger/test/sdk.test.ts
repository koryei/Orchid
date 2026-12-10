import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OpenIdConnectProviderCollection,
  type OpenidConnectProviderContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function empty(status: number): Response {
  return new Response(null, { status });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const OPID = "contoso-oidc";
const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const ITEM = `${COLLECTION}/{opid}`;
const SERVICE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;

const PROVIDER: OpenidConnectProviderContract = {
  id: `/openidConnectProviders/${OPID}`,
  name: "contoso",
  clientId: "client-id",
  clientSecret: "client-secret",
  description: "Contoso identity",
  metadataEndpoint: "https://login.contoso.test/.well-known/openid-configuration",
};

const LIST: OpenIdConnectProviderCollection = { count: 1, value: [PROVIDER] };

const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const item = { ...base, opid: OPID };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION}`,
      `DELETE ${ITEM}`,
      `GET ${ITEM}`,
      `PATCH ${ITEM}`,
      `PUT ${ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "OpenIdConnectProviders_ListByService",
      "OpenIdConnectProviders_Delete",
      "OpenIdConnectProviders_Get",
      "OpenIdConnectProviders_Update",
      "OpenIdConnectProviders_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listByService hits the collection with api-version and OData options", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listByService(base, { filter: "startswith(name,'con')", top: 10, skip: 5 });
    expect(result.value?.[0]?.clientId).toBe("client-id");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_PATH}/openidConnectProviders`);
    expect(url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(url.searchParams.get("$filter")).toBe("startswith(name,'con')");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get returns the body and the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER, 200, { ETag: "etag-7" }));
    const client = createClient({ fetch });
    const result = await client.get(item);
    expect(result.etag).toBe("etag-7");
    expect(result.body.metadataEndpoint).toBe(PROVIDER.metadataEndpoint);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/openidConnectProviders/${OPID}`);
    expect(url.searchParams.get("api-version")).toBe("2016-10-10");
  });

  test("createOrUpdate sends a PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => empty(201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({
      ...item,
      parameters: {
        name: "contoso",
        metadataEndpoint: "https://login.contoso.test/.well-known/openid-configuration",
        clientId: "id",
      },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "contoso",
      metadataEndpoint: "https://login.contoso.test/.well-known/openid-configuration",
      clientId: "id",
    });
  });

  test("update sends a PATCH with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.update({ ...item, ifMatch: "*", parameters: { clientId: "new-id" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientId: "new-id" });
  });

  test("delete sends a DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.delete({ ...item, ifMatch: "etag-1" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/openidConnectProviders/${OPID}`);
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    await client.listByService(base, {}, { apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByService(base);
    expect(result).toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByService(base).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listByService(base)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByService(base)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByService({ ...base, resourceGroupName: "../other" })).rejects.toThrow(
      "Invalid resourceGroupName"
    );
  });

  test("rejects opid values forbidden by the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.get({ ...item, opid: "bad*id" })).rejects.toThrow("Invalid opid");
    await expect(client.get({ ...item, opid: "x".repeat(257) })).rejects.toThrow("Invalid opid");
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByService({ ...base, serviceName: "-bad-" })).rejects.toThrow("Invalid serviceName");
  });

  test("rejects out-of-range OData paging options", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByService(base, { top: 0 })).rejects.toThrow("Invalid $top");
    await expect(client.listByService(base, { skip: -1 })).rejects.toThrow("Invalid $skip");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listByService(base)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByService(base, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_openid_connect_providers_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...base, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-10-10");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("put handler forwards the OpenID Connect Provider contract", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_openid_connect_providers_create_or_update");
    if (!tool) {
      throw new Error("create-or-update tool missing");
    }
    const result = await tool.handler({
      ...item,
      parameters: {
        name: "contoso",
        metadataEndpoint: "https://login.contoso.test/.well-known/openid-configuration",
        clientId: "oidc-id",
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "contoso",
      metadataEndpoint: "https://login.contoso.test/.well-known/openid-configuration",
      clientId: "oidc-id",
    });
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST)).fetch }));
    const invalid = await server.callTool("api_management_openid_connect_providers_get", base);
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_openid_connect_providers_delete", {
      ...item,
      ifMatch: "*",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
