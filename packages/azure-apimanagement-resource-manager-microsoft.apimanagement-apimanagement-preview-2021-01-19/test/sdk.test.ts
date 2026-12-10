import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, callTool, mcpServer } from "../src/mcp";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body?: string;
}

interface MockResponse {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
}

function mockFetch(response: MockResponse = {}): { fetch: FetchLike; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(response.body ?? "", {
      status: response.status ?? 200,
      headers: response.headers,
    });
  };
  return { fetch: fetchImpl, calls };
}

function makeClient(fetchImpl: FetchLike): ApiManagementClient {
  return new ApiManagementClient({
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "svc-1",
    token: "test-token",
    fetch: fetchImpl,
  });
}

const originalFetch: typeof globalThis.fetch = globalThis.fetch;

function installGlobalFetch(fetchImpl: FetchLike): void {
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    fetchImpl(String(input), init)) as unknown as typeof globalThis.fetch;
}

const certificate = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/certificates/cert-1",
  name: "cert-1",
  type: "Microsoft.ApiManagement/service/certificates",
  properties: { subject: "CN=example", thumbprint: "abc123", expirationDate: "2030-01-01T00:00:00Z" },
};

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain(
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}"
    );
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toContain("Certificate_RefreshSecret");
  });

  test("listCertificates issues GET with api-version and OData query parameters", async () => {
    const { fetch, calls } = mockFetch({
      body: JSON.stringify({ value: [certificate], count: 1 }),
    });
    const client = makeClient(fetch);
    const result = await client.listCertificates({ filter: "name eq 'cert-1'", top: 5, skip: 2 });

    expect(result.status).toBe(200);
    expect(result.data.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/certificates"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'cert-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getCertificateEntityTag sends HEAD and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch({ headers: { ETag: 'W/"etag-1"' } });
    const client = makeClient(fetch);
    const result = await client.getCertificateEntityTag("cert-1");

    expect(calls[0]?.method).toBe("HEAD");
    expect(result.etag).toBe('W/"etag-1"');
    expect(result.data).toBeUndefined();
  });

  test("createOrUpdateCertificate sends PUT with JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch({
      status: 201,
      body: JSON.stringify(certificate),
      headers: { ETag: '"etag-2"' },
    });
    const client = makeClient(fetch);
    const result = await client.createOrUpdateCertificate(
      "cert-1",
      { properties: { data: "base64data", password: "pw" } },
      "*"
    );

    expect(result.status).toBe(201);
    expect(result.etag).toBe('"etag-2"');
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { data: "base64data", password: "pw" } });
  });

  test("deleteCertificate sends DELETE with If-Match and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch({ status: 204 });
    const client = makeClient(fetch);
    const result = await client.deleteCertificate("cert-1", "etag-3");

    expect(result.status).toBe(204);
    expect(result.data).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-3");
  });

  test("request throws ApiError carrying status and body on failure", async () => {
    const { fetch } = mockFetch({ status: 429, body: JSON.stringify({ error: { code: "TooManyRequests" } }) });
    const client = makeClient(fetch);
    let caught: unknown;
    try {
      await client.refreshCertificateSecret("cert-1");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(429);
    expect((caught as ApiError).body).toContain("TooManyRequests");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes strict Zod schemas and handlers for every endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const parsed = tool.inputSchema.safeParse({ unexpectedField: true });
      expect(parsed.success).toBe(false);
    }
    expect(mcpServer.tools).toBe(MCP_TOOLS);
  });

  test("certificate_get handler calls the SDK and returns JSON text content", async () => {
    const { fetch, calls } = mockFetch({ body: JSON.stringify(certificate) });
    installGlobalFetch(fetch);

    const result = await callTool("certificate_get", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      certificateId: "cert-1",
      token: "test-token",
    });

    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(certificate);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/certificates/cert-1")).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("certificate_list_by_service handler forwards OData query options", async () => {
    const { fetch, calls } = mockFetch({ body: JSON.stringify({ value: [certificate] }) });
    installGlobalFetch(fetch);

    const result = await callTool("certificate_list_by_service", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      top: 10,
      isKeyVaultRefreshFailed: true,
    });

    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("isKeyVaultRefreshFailed")).toBe("true");
  });

  test("callTool validates input and dispatches certificate_refresh_secret", async () => {
    const { fetch, calls } = mockFetch({ body: JSON.stringify(certificate), headers: { ETag: '"etag-4"' } });
    installGlobalFetch(fetch);

    const tool = MCP_TOOLS.find((candidate) => candidate.name === "certificate_refresh_secret");
    expect(tool?.method).toBe("POST");
    expect(tool?.path.endsWith("/refreshSecret")).toBe(true);

    const result = await callTool("certificate_refresh_secret", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      certificateId: "cert-1",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(result.content[0]?.text ?? "{}").etag).toBe('"etag-4"');

    await expect(callTool("does_not_exist", {})).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("certificate_get", { subscriptionId: "sub-1" })).rejects.toThrow();
  });
});
