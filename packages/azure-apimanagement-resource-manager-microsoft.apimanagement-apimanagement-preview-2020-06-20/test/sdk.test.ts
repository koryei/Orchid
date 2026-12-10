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
  body: string | null;
}

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";

const PREFIX =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/certificates";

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

const target = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  certificateId: "cert-1",
};

const listTarget = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the ApiManagement certificate API", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `HEAD ${SERVICE_TEMPLATE}/{certificateId}`,
      `GET ${SERVICE_TEMPLATE}/{certificateId}`,
      `PUT ${SERVICE_TEMPLATE}/{certificateId}`,
      `DELETE ${SERVICE_TEMPLATE}/{certificateId}`,
      `POST ${SERVICE_TEMPLATE}/{certificateId}/refreshSecret`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Certificate_ListByService",
      "Certificate_GetEntityTag",
      "Certificate_Get",
      "Certificate_CreateOrUpdate",
      "Certificate_Delete",
      "Certificate_RefreshSecret",
    ]);
  });
});

describe("OrchidClient", () => {
  test("certificateListByService sends OData query params and decodes the collection", async () => {
    const payload = { value: [{ id: "cert-1", properties: { subject: "CN=test" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateListByService({
      ...listTarget,
      filter: "name eq 'cert-1'",
      top: 25,
      skip: 5,
      isKeyVaultRefreshFailed: true,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(PREFIX);
    expect(url.searchParams.get("$filter")).toBe("name eq 'cert-1'");
    expect(url.searchParams.get("$top")).toBe("25");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("isKeyVaultRefreshFailed")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
  });

  test("certificateGet resolves the path template and forwards the bearer token", async () => {
    const certificate = { id: "cert-1", properties: { thumbprint: "abc" } };
    const { fetch, calls } = mockFetch(() => json(certificate));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.certificateGet(target);
    expect(result).toEqual(certificate);
    expect(calls[0]?.url).toContain(`${PREFIX}/cert-1?`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("certificateGetEntityTag returns the ETag header from a HEAD response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateGetEntityTag(target);
    expect(result).toEqual({ etag: "\"abc\"", status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.body).toBeNull();
  });

  test("certificateCreateOrUpdate serialises the body and honours If-Match", async () => {
    const created = { id: "cert-1" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateCreateOrUpdate({
      ...target,
      ifMatch: "\"etag-1\"",
      body: { properties: { data: "base64", password: "pwd" } },
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { data: "base64", password: "pwd" } });
  });

  test("certificateDelete resolves to undefined on a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.certificateDelete({ ...target, ifMatch: "\"etag-1\"" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
  });

  test("certificateRefreshSecret posts to the refreshSecret sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "cert-1" }));
    const client = new OrchidClient({ fetch });
    await client.certificateRefreshSecret(target);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PREFIX}/cert-1/refreshSecret`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ id: "cert-1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.certificateGet(target)).resolves.toEqual({ id: "cert-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.certificateGet(target).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.certificateListByService(listTarget)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.certificateGet(target)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.certificateGet(target, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SDK_ENDPOINTS[0]!.path, {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl(SDK_ENDPOINTS[0]!.path, target)).toThrow("Unsupported protocol");
  });

  test("builds the OAuth2 implicit authorization URL for the configured scope", () => {
    const client = new OrchidClient();
    const url = new URL(client.authorizeUrl("client-id", "https://app.test/cb"));
    expect(url.origin).toBe("https://login.microsoftonline.com");
    expect(url.searchParams.get("response_type")).toBe("token");
    expect(url.searchParams.get("scope")).toBe("user_impersonation");
    expect(url.searchParams.get("redirect_uri")).toBe("https://app.test/cb");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.certificateGet(target)).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("certificate_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "cert-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_list_by_service");
    if (!tool) {
      throw new Error("certificate_list_by_service tool missing");
    }
    const result = await tool.handler({ ...listTarget, top: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"id\":\"cert-1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("10");
  });

  test("certificate_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificate_get", { ...target, certificateId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("certificate_get", target);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("certificate_delete requires If-Match and reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("certificate_delete", target);
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("certificate_delete", { ...target, ifMatch: "\"etag-1\"" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("deleted");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("certificate_create_or_update and refresh handlers reach the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "cert-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("certificate_create_or_update", {
      ...target,
      properties: { data: "base64" },
    });
    expect(created.isError).toBeUndefined();
    const refreshed = await server.callTool("certificate_refresh_secret", target);
    expect(refreshed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "POST"]);
  });

  test("certificate_get_entity_tag handler returns the ETag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"v2\"" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("certificate_get_entity_tag", target);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"etag\":\"\\\"v2\\\"\",\"status\":200}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
