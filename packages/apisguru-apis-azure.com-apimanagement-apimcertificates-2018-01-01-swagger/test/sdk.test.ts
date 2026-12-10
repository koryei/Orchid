import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CertificateCollection,
  type CertificateContract,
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

const CERTIFICATE: CertificateContract = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/certificates/templateCert1",
  name: "templateCert1",
  type: "Microsoft.ApiManagement/service/certificates",
  properties: {
    expirationDate: "2017-04-23T17:03:41Z",
    subject: "CN=mutual-authcert",
    thumbprint: "EBA48594A6",
  },
};

const COLLECTION: CertificateCollection = { value: [CERTIFICATE], nextLink: "" };

const SERVICE = { subscriptionId: "subid", resourceGroupName: "rg1", serviceName: "apimService1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("certificateListByService sends OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateListByService({ ...SERVICE, top: 10, skip: 0 });
    expect(result).toEqual(COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/certificates"
    );
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(url.searchParams.get("$filter")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("certificateGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = createClient({ fetch });
    const result = await client.certificateGet({
      ...SERVICE,
      serviceName: "apim Service",
      certificateId: "tempcert",
    });
    expect(result).toEqual(CERTIFICATE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apim%20Service/certificates/tempcert"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("certificateGetEntityTag issues HEAD and reads the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "AAAAAAA" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.certificateGetEntityTag({ ...SERVICE, certificateId: "templateCert1" });
    expect(result).toEqual({ etag: "AAAAAAA" });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("certificateCreateOrUpdate issues PUT with body, If-Match and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.certificateCreateOrUpdate({
      ...SERVICE,
      certificateId: "tempcert",
      ifMatch: "*",
      body: { properties: { data: "cHJpdmF0ZQ==", password: "p@ss" } },
    });
    expect(result).toEqual(CERTIFICATE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { data: "cHJpdmF0ZQ==", password: "p@ss" },
    });
  });

  test("certificateDelete issues DELETE with a required If-Match and tolerates 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.certificateDelete({ ...SERVICE, certificateId: "tempcert", ifMatch: "*" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CERTIFICATE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.certificateGet({ ...SERVICE, certificateId: "templateCert1" })
    ).resolves.toEqual(CERTIFICATE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.certificateListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.certificateListByService(SERVICE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.certificateListByService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/certificates")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.certificateGet({ ...SERVICE, certificateId: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.certificateGet({ ...SERVICE, certificateId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/certificates/{certificateId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE));
    const client = new OrchidClient({ fetch });
    await expect(
      client.certificateDelete({
        ...SERVICE,
        certificateId: "tempcert",
        ifMatch: "bad\r\nInjected: 1",
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.certificateListByService(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain(
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("certificate_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_list_by_service");
    if (!tool) {
      throw new Error("certificate_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE, filter: "subject eq 'CN=mutual-authcert'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("certificate_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificate_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("certificate_get", {
      ...SERVICE,
      certificateId: "templateCert1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("certificate_create_or_update forwards properties and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(CERTIFICATE, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("certificate_create_or_update", {
      ...SERVICE,
      certificateId: "tempcert",
      ifMatch: "*",
      properties: { data: "cHJpdmF0ZQ==", password: "p@ss" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CERTIFICATE));
    expect(calls[0]?.method).toBe("PUT");
    expect(server.listTools()).toHaveLength(5);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("certificate_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_delete");
    if (!tool) {
      throw new Error("certificate_delete tool missing");
    }
    const result = await tool.handler({ ...SERVICE, certificateId: "tempcert", ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("certificate_get_entity_tag serializes the ETag envelope", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "AAAAAAA" } })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_get_entity_tag");
    if (!tool) {
      throw new Error("certificate_get_entity_tag tool missing");
    }
    const result = await tool.handler({ ...SERVICE, certificateId: "templateCert1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ etag: "AAAAAAA" }));
  });
});
