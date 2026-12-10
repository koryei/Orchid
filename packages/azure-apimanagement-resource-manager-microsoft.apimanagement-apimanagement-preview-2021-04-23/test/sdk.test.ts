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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const basePath = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/certificates";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates`,
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}/refreshSecret`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCertificates encodes scope path and query parameters", async () => {
    const payload = { value: [{ name: "cert-1" }], count: 1, nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "tok" });
    const result = await client.listCertificates(scope, { $top: 5, $filter: "name eq 'cert-1'" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(basePath);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("name eq 'cert-1'");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("getCertificateEntityTag returns the ETag header of a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getCertificateEntityTag(scope, "cert-1")).resolves.toBe("\"etag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/cert-1`);
  });

  test("createOrUpdateCertificate sends JSON body and If-Match header", async () => {
    const body = { properties: { data: "base64" } };
    const { fetch, calls } = mockFetch(() => json({ name: "cert-1" }, 201, { ETag: "e" }));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateCertificate(scope, "cert-1", body, "*");
    expect(result).toEqual({ name: "cert-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteCertificate sends If-Match and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteCertificate(scope, "cert-1", "etag")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag");
  });

  test("refreshCertificateSecret posts to the refreshSecret sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cert-1" }));
    const client = new OrchidClient({ fetch });
    await expect(client.refreshCertificateSecret(scope, "cert-1")).resolves.toEqual({ name: "cert-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${basePath}/cert-1/refreshSecret`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCertificates(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCertificate(scope, "cert-1").catch((err: unknown) => err);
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
    await expect(client.getCertificate(scope, "cert-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCertificates(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCertificates(scope, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/certificates")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("/subscriptions/{subscriptionId}/certificates")).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("requires a subscription id from scope or client options", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listCertificates({ resourceGroupName: "rg-1", serviceName: "apim-1" })
    ).rejects.toThrow("subscriptionId is required");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listCertificates(scope)).rejects.toThrow("Invalid CRLF sequence");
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

  test("certificate_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "cert-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_list_by_service");
    if (!tool) {
      throw new Error("certificate_list_by_service tool missing");
    }
    const result = await tool.handler({ ...scope, $top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"cert-1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("certificate_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificate_get", { resourceGroupName: "rg-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("certificate_get", { ...scope, certificateId: "cert-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("certificate_delete and certificate_refresh_secret handlers run", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: "cert-1" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("certificate_delete", { ...scope, certificateId: "cert-1", ifMatch: "e" });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    const refreshed = await server.callTool("certificate_refresh_secret", { ...scope, certificateId: "cert-1" });
    expect(refreshed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
  });

  test("certificate_get_entity_tag returns the etag payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "abc" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("certificate_get_entity_tag", { ...scope, certificateId: "cert-1" });
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ etag: "abc" });
  });

  test("certificate_create_or_update forwards data, key vault ref and ifMatch", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cert-1" }, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("certificate_create_or_update", {
      ...scope,
      certificateId: "cert-1",
      data: "base64",
      keyVault: { secretIdentifier: "https://vault.test/secret" },
      ifMatch: "etag",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("etag");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { data: "base64", keyVault: { secretIdentifier: "https://vault.test/secret" } },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
