import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementCertificateClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://management.azure.test";
const SERVICE = { resourceGroupName: "rg-apim", serviceName: "apim-svc" };
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CERT_TEMPLATE = `${SERVICE_TEMPLATE}/certificates`;
const CERT_ID_TEMPLATE = `${CERT_TEMPLATE}/{certificateId}`;
const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-svc";
const CERT_PATH = `${SERVICE_PATH}/certificates`;
const CERT_ID_PATH = `${CERT_PATH}/cert-1`;

function azureClient(fetch: FetchLike, extra: Record<string, unknown> = {}): ApiManagementCertificateClient {
  return createClient({ baseUrl: BASE, subscriptionId: "sub-1", accessToken: "token-abc", fetch, ...extra });
}

describe("SDK endpoint manifest", () => {
  test("declares all 5 OpenAPI operations without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(5);
    expect(keys.has(`GET ${CERT_TEMPLATE}`)).toBe(true);
    expect(keys.has(`HEAD ${CERT_ID_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${CERT_ID_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PUT ${CERT_ID_TEMPLATE}`)).toBe(true);
    expect(keys.has(`DELETE ${CERT_ID_TEMPLATE}`)).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ApiManagementCertificateClient", () => {
  test("lists certificates with OData query parameters and api-version", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [{ name: "cert-1", properties: { subject: "CN=one" } }], count: 1 }) },
    ]);
    const client = azureClient(fetch);
    const collection = await client.listByService(SERVICE, { filter: "name eq 'cert-1'", top: 10, skip: 0 });
    expect(collection.value?.length).toBe(1);
    expect(collection.value?.[0]?.name).toBe("cert-1");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(CERT_PATH);
    expect(url.searchParams.get("$filter")).toBe("name eq 'cert-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token-abc");
  });

  test("reads the entity tag from a HEAD request", async () => {
    const { fetch, calls } = mockFetch([{ headers: { etag: 'W/"abc123"' } }]);
    const client = azureClient(fetch);
    const tag = await client.getEntityTag(SERVICE, "cert-1");
    expect(tag.etag).toBe('W/"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CERT_ID_PATH);
  });

  test("gets certificate details by id", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ id: "cert-1", name: "cert-1", properties: { thumbprint: "t1" } }) },
    ]);
    const client = azureClient(fetch);
    const certificate = await client.get(SERVICE, "cert-1");
    expect(certificate.properties?.thumbprint).toBe("t1");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CERT_ID_PATH);
  });

  test("creates or updates a certificate with a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "cert-1" }) }]);
    const client = azureClient(fetch);
    await client.createOrUpdate(
      SERVICE,
      "cert-1",
      { properties: { data: "YmFzZTY0", password: "pw" } },
      "etag-1"
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.headers.get("if-match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { data: "YmFzZTY0", password: "pw" } });
  });

  test("deletes a certificate with the required If-Match header", async () => {
    const { fetch, calls } = mockFetch([{ status: 204 }]);
    const client = azureClient(fetch);
    await client.delete(SERVICE, "cert-1", "etag-9");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("if-match")).toBe("etag-9");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CERT_ID_PATH);
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = azureClient(fetch);
    await client.get({ resourceGroupName: "rg one", serviceName: "svc" }, "cert 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/svc/certificates/cert%201"
    );
    expect(() => buildUrl(BASE, "/x/{id}", { id: "../admin" })).toThrow();
  });

  test("retries 429 responses honoring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ name: "cert-1" }) },
    ]);
    const client = azureClient(fetch, { baseDelayMs: 1 });
    const certificate = await client.get(SERVICE, "cert-1");
    expect(certificate.name).toBe("cert-1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError carrying the Azure error payload for a 404", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) },
    ]);
    const client = azureClient(fetch, { baseDelayMs: 1 });
    let failure: unknown;
    try {
      await client.get(SERVICE, "nope");
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(404);
    expect((failure as ApiError).body).toEqual({ error: { code: "NotFound", message: "missing" } });
  });

  test("requires a subscription id for service-scoped operations", () => {
    const client = createClient({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    expect(() => client.get(SERVICE, "cert-1")).toThrow("subscriptionId is required");
    expect(() => client.listByService(SERVICE)).toThrow("subscriptionId is required");
  });

  test("rejects CRLF header injection in the access token", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = azureClient(hanging, { timeoutMs: 5, maxRetries: 0 });
    await expect(client.get(SERVICE, "cert-1")).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "cert-1", properties: { subject: "CN=x" } }) }]);
    const context = createToolContext({ baseUrl: BASE, subscriptionId: "sub-1", fetch });
    const result = await callTool(
      "apim_Certificate_Get",
      { ...SERVICE, certificateId: "cert-1" },
      context
    );
    expect((result as { name?: string }).name).toBe("cert-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CERT_ID_PATH);
  });

  test("lists certificates through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [{ name: "a" }, { name: "b" }] }) }]);
    const context = createToolContext({ baseUrl: BASE, subscriptionId: "sub-1", fetch });
    const result = (await callTool(
      "apim_Certificate_ListByService",
      { ...SERVICE, top: 2 },
      context
    )) as { value?: Array<{ name?: string }> };
    expect(result.value?.length).toBe(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("2");
  });

  test("deletes a certificate through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 200 }]);
    const context = createToolContext({ baseUrl: BASE, subscriptionId: "sub-1", fetch });
    await callTool(
      "apim_Certificate_Delete",
      { ...SERVICE, certificateId: "cert-1", ifMatch: "etag-3" },
      context
    );
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("if-match")).toBe("etag-3");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, subscriptionId: "sub-1", fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("apim_Missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("apim_Certificate_Get", { ...SERVICE, certificateId: "" }, context)).rejects.toThrow();
    await expect(callTool("apim_Certificate_Get", { ...SERVICE, certificateId: "c", extra: 1 }, context)).rejects.toThrow();
  });
});
