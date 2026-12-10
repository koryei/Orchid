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
    calls.push({
      url: url.toString(),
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const itemPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/certificates/cert-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCertificates expands path parameters and OData query parameters", async () => {
    const collection = { value: [{ name: "cert-1" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listCertificates({ ...scope, filter: "name eq 'cert-1'", top: 10, skip: 0 });
    expect(result).toEqual(collection);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/certificates"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'cert-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCertificate encodes the certificate id and reads the entity", async () => {
    const entity = { name: "cert-1", properties: { thumbprint: "abc" } };
    const { fetch, calls } = mockFetch(() => json(entity));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.getCertificate({
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      certificateId: "cert/1",
    });
    expect(result).toEqual(entity);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/certificates/cert%2F1"
    );
  });

  test("getCertificateEntityTag performs a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-123" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getCertificateEntityTag({ ...scope, certificateId: "cert-1" });
    expect(result).toEqual({ etag: "etag-123" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(itemPath);
  });

  test("createOrUpdateCertificate sends the JSON body and If-Match header", async () => {
    const created = { name: "cert-1", properties: { subject: "CN=api" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateCertificate({
      ...scope,
      certificateId: "cert-1",
      ifMatch: "etag-123",
      body: { data: "base64-pfx", password: "secret" },
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ data: "base64-pfx", password: "secret" });
  });

  test("deleteCertificate resolves on 204 and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteCertificate({ ...scope, certificateId: "cert-1" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCertificates(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCertificates(scope).catch((err: unknown) => err);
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
    await expect(client.listCertificates(scope)).rejects.toThrow("HTTP 401");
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
    await expect(client.listCertificates(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("requires subscriptionId and rejects cross-origin base URLs", async () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    await expect(client.listCertificates({ resourceGroupName: "rg", serviceName: "apim" })).rejects.toThrow(
      "subscriptionId is required"
    );
    const badClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => badClient.buildUrl("/certificates")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listCertificates(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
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
    const result = await tool.handler({ ...scope, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"cert-1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("certificate_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("certificate_create_or_update", {
      ...scope,
      certificateId: "cert-1",
      data: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("certificate_create_or_update", {
      ...scope,
      certificateId: "cert-1",
      data: "base64-pfx",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("certificate_delete handler deletes through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("certificate_delete", { ...scope, certificateId: "cert-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"deleted\":true}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("certificate_get_entity_tag handler returns the ETag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-9" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("certificate_get_entity_tag", { ...scope, certificateId: "cert-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"etag\":\"etag-9\"}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
