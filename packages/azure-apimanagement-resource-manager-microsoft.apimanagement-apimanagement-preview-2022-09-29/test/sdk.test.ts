import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CERTIFICATE,
  CERTIFICATE_ID,
  CERTIFICATE_PAGE,
  CERTIFICATE_PATH,
  CERTIFICATES_PATH,
  CREATE_BODY,
  NEXT_PAGE,
  REFRESH_SECRET_PATH,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;
const CERTIFICATE_PARAMS = { ...SCOPE, certificateId: CERTIFICATE_ID } as const;

const CERTIFICATES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_TEMPLATE = `${CERTIFICATES_TEMPLATE}/{certificateId}`;
const REFRESH_SECRET_TEMPLATE = `${CERTIFICATE_TEMPLATE}/refreshSecret`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(
      [
        `GET ${CERTIFICATES_TEMPLATE}`,
        `DELETE ${CERTIFICATE_TEMPLATE}`,
        `GET ${CERTIFICATE_TEMPLATE}`,
        `HEAD ${CERTIFICATE_TEMPLATE}`,
        `PUT ${CERTIFICATE_TEMPLATE}`,
        `POST ${REFRESH_SECRET_TEMPLATE}`,
      ].sort()
    );
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("Certificate_CreateOrUpdate");
    expect(ids).toContain("Certificate_GetEntityTag");
    expect(ids).toContain("Certificate_RefreshSecret");
  });
});

describe("OrchidClient", () => {
  test("certificateListByService hits the certificates path with api-version, auth and paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.certificateListByService({
      ...SCOPE,
      filter: "name eq 'templateCert1'",
      top: 10,
      skip: 2,
      isKeyVaultRefreshFailed: true,
    });
    expect(result).toEqual(CERTIFICATE_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CERTIFICATES_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'templateCert1'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.url.searchParams.get("isKeyVaultRefreshFailed")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits undefined optional query parameters and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.certificateListByService(SCOPE, { apiVersion: "per-call-version" });
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("isKeyVaultRefreshFailed")).toBe(false);
    expect(params?.get("api-version")).toBe("per-call-version");
  });

  test("certificateGet returns the certificate entity at the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateGet(CERTIFICATE_PARAMS);
    expect(result).toEqual(CERTIFICATE);
    expect(calls[0]?.url.pathname).toBe(CERTIFICATE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("certificateGetEntityTag performs a HEAD request and exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: '"etag-value"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateGetEntityTag(CERTIFICATE_PARAMS);
    expect(result).toEqual({ etag: '"etag-value"', status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(CERTIFICATE_PATH);
  });

  test("certificateCreateOrUpdate PUTs the payload with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE, 201, { ETag: '"created"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateCreateOrUpdate({
      ...CERTIFICATE_PARAMS,
      ifMatch: "*",
      parameters: CREATE_BODY,
    });
    expect(result).toEqual(CERTIFICATE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("certificateDelete DELETEs with If-Match and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.certificateDelete({ ...CERTIFICATE_PARAMS, ifMatch: '"etag"' });
    expect(calls.map((call) => call.method)).toEqual(["DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(CERTIFICATE_PATH);
  });

  test("certificateRefreshSecret POSTs to the refreshSecret sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateRefreshSecret(CERTIFICATE_PARAMS);
    expect(result).toEqual(CERTIFICATE);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(REFRESH_SECRET_PATH);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(CERTIFICATE_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.certificateListByService(SCOPE)).resolves.toEqual(CERTIFICATE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.certificateListByService(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.certificateGet(CERTIFICATE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.certificateGet(CERTIFICATE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(CERTIFICATE_TEMPLATE, { ...CERTIFICATE_PARAMS, certificateId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(CERTIFICATE_TEMPLATE, { ...CERTIFICATE_PARAMS, serviceName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(CERTIFICATE_TEMPLATE, SCOPE)).toThrow("Missing required path parameter");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(CERTIFICATES_TEMPLATE, SCOPE)
    ).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(CERTIFICATE_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.certificateListByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.certificateListByService(SCOPE);
    await client.certificateListByService(SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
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
      client.certificateGet(CERTIFICATE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      [
        `GET ${CERTIFICATES_TEMPLATE}`,
        `DELETE ${CERTIFICATE_TEMPLATE}`,
        `GET ${CERTIFICATE_TEMPLATE}`,
        `HEAD ${CERTIFICATE_TEMPLATE}`,
        `PUT ${CERTIFICATE_TEMPLATE}`,
        `POST ${REFRESH_SECRET_TEMPLATE}`,
      ].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("certificate_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_get");
    if (!tool) {
      throw new Error("certificate_get tool missing");
    }
    const result = await tool.handler(CERTIFICATE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CERTIFICATE));
    expect(calls[0]?.url.pathname).toBe(CERTIFICATE_PATH);
  });

  test("certificate_list_by_service forwards filter and paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(NEXT_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_list_by_service");
    if (!tool) {
      throw new Error("certificate_list_by_service tool missing");
    }
    const result = await tool.handler({
      ...SCOPE,
      filter: "subject eq 'CN=other'",
      top: 5,
      isKeyVaultRefreshFailed: false,
    });
    expect(result.content[0]?.text).toBe(JSON.stringify(NEXT_PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("subject eq 'CN=other'");
    expect(calls[0]?.url.searchParams.get("isKeyVaultRefreshFailed")).toBe("false");
  });

  test("certificate_create_or_update handler sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_create_or_update");
    if (!tool) {
      throw new Error("certificate_create_or_update tool missing");
    }
    const result = await tool.handler({ ...CERTIFICATE_PARAMS, ifMatch: "*", parameters: CREATE_BODY });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("certificate_get_entity_tag handler returns the ETag result", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: '"head-etag"' }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_get_entity_tag");
    if (!tool) {
      throw new Error("certificate_get_entity_tag tool missing");
    }
    const result = await tool.handler(CERTIFICATE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ etag: '"head-etag"', status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("certificate_refresh_secret handler posts to refreshSecret", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_refresh_secret");
    if (!tool) {
      throw new Error("certificate_refresh_secret tool missing");
    }
    const result = await tool.handler(CERTIFICATE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CERTIFICATE));
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(REFRESH_SECRET_PATH);
  });

  test("certificate_delete handler issues a DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_delete");
    if (!tool) {
      throw new Error("certificate_delete tool missing");
    }
    const result = await tool.handler({ ...CERTIFICATE_PARAMS, ifMatch: '"etag"' });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificate_get", { ...CERTIFICATE_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("certificate_delete", CERTIFICATE_PARAMS);
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("certificate_get", CERTIFICATE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-29"
    );
  });
});
