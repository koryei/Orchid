import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CertificatesClient,
  SDK_ENDPOINTS,
  createClient,
  type CertificateCreate,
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

function empty(status = 204): Response {
  return new Response(null, { status });
}

const contact = { nameFirst: "Ada", nameLast: "Lovelace", email: "ada@example.test", phone: "+1 555 0100" };

const createOrder: CertificateCreate = {
  csr: "-----BEGIN CERTIFICATE REQUEST-----",
  productType: "DV_SSL",
  period: 1,
  contact,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain("POST /v1/certificates");
    expect(keys).toContain("PUT /v1/certificates/{certificateId}/callback");
    expect(keys).toContain(
      "GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("CertificatesClient", () => {
  test("certificateCreate posts JSON with the market header and returns the identifier", async () => {
    const { fetch, calls } = mockFetch(() => json({ certificateId: "cert-1" }, 202));
    const client = new CertificatesClient({ fetch, apiKey: "key:secret" });
    const result = await client.certificateCreate(createOrder, { marketId: "en-US" });
    expect(result).toEqual({ certificateId: "cert-1" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.ote-godaddy.com/v1/certificates");
    expect(calls[0]?.headers.get("X-Market-Id")).toBe("en-US");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("sso-key key:secret");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ productType: "DV_SSL", period: 1 });
  });

  test("certificateGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ certificateId: "a/b c", status: "ISSUED" }));
    const client = new CertificatesClient({ fetch });
    const certificate = await client.certificateGet("a/b c");
    expect(certificate.certificateId).toBe("a/b c");
    expect(calls[0]?.url).toBe("https://api.ote-godaddy.com/v1/certificates/a%2Fb%20c");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("certificateCallbackReplace sends the callback url as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = createClient({ fetch });
    await expect(
      client.certificateCallbackReplace("cert-1", "https://hook.example.test/cb")
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/v1/certificates/cert-1/callback");
    expect(url.searchParams.get("callbackUrl")).toBe("https://hook.example.test/cb");
  });

  test("v2 pagination and entitlement filters are forwarded as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ certificates: [], pagination: { total: 0 } }));
    const client = new CertificatesClient({ fetch });
    const page = await client.getCustomerCertificatesByCustomerId("cust-1", { offset: 20, limit: 10 });
    expect(page.pagination.total).toBe(0);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/customers/cust-1/certificates");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("limit")).toBe("10");

    const { fetch: fetch2, calls: calls2 } = mockFetch(() => json([]));
    const client2 = new CertificatesClient({ fetch: fetch2 });
    await client2.certificateGetEntitlement("ent-1", false);
    const url2 = new URL(calls2[0]?.url ?? "");
    expect(url2.searchParams.get("entitlementId")).toBe("ent-1");
    expect(url2.searchParams.get("latest")).toBe("false");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const action = { type: "CERTIFICATE_ISSUED" as const, createdAt: "2024-01-01T00:00:00Z" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "RATE_LIMITED" }, 429, { "Retry-After": "0" }) : json([action])
    );
    const client = new CertificatesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.certificateActionRetrieve("cert-1")).resolves.toEqual([action]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with the upstream code when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "INTERNAL_SERVER_ERROR", message: "down" }, 503));
    const client = new CertificatesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.certificateDownload("cert-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("INTERNAL_SERVER_ERROR");
      expect(error.message).toBe("down");
      expect(error.body).toEqual({ code: "INTERNAL_SERVER_ERROR", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NOT_FOUND", message: "missing" }, 404));
    const client = new CertificatesClient({ fetch, maxRetries: 3 });
    await expect(client.certificateGet("nope")).rejects.toThrow("missing");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CertificatesClient({ fetch, maxRetries: 0 });
    await expect(client.certificateGet("cert-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CertificatesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.certificateCancel("cert-1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and normalizes the base url", () => {
    expect(() => new CertificatesClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/certificates")).toThrow(
      "Unsupported protocol"
    );
    const client = new CertificatesClient({ baseUrl: "https://api.ote-godaddy.com/" });
    expect(client.buildUrl("/v2/certificates", { entitlementId: "ent-1" }).toString()).toBe(
      "https://api.ote-godaddy.com/v2/certificates?entitlementId=ent-1"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CertificatesClient({ fetch, headers: { "X-Test": "ok\r\nX-Evil: 1" } });
    await expect(client.certificateGet("cert-1")).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("certificate_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ certificateId: "cert-1", status: "ISSUED" }));
    const tools = createMcpTools(new CertificatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_get");
    if (!tool) {
      throw new Error("certificate_get tool missing");
    }
    const result = await tool.handler({ certificateId: "cert-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ certificateId: "cert-1" });
    expect(calls[0]?.url).toBe("https://api.ote-godaddy.com/v1/certificates/cert-1");
  });

  test("certificate_create validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "UNAUTHORIZED", message: "bad key" }, 401));
    const server = createMcpServer(new CertificatesClient({ fetch }));
    const invalid = await server.callTool("certificate_create", { body: { csr: "x" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("certificate_create", { body: createOrder });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toBe("401: bad key");
  });

  test("domainVerifications tool forwards both path identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json([{ domain: "example.test", domainEntityId: 7 }]));
    const server = createMcpServer(new CertificatesClient({ fetch }));
    const result = await server.callTool("getDomainInformationByCertificateId", {
      customerId: "cust-1",
      certificateId: "cert-1",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe(
      "https://api.ote-godaddy.com/v2/customers/cust-1/certificates/cert-1/domainVerifications"
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CertificatesClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
  });
});
