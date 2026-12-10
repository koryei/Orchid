import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AppServiceCertificateOrder,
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

function noContent(): Response {
  return new Response(null, { status: 204 });
}

const ORDER: AppServiceCertificateOrder = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.CertificateRegistration/certificateOrders/order1",
  location: "centralus",
  name: "order1",
  properties: {
    productType: "StandardDomainValidatedSsl",
    provisioningState: "Succeeded",
    status: "Issued",
    autoRenew: true,
  },
};

const ORDER_COLLECTION = { value: [ORDER], nextLink: "https://next" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveEmailHistory"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists subscription orders with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.appServiceCertificateOrdersList({ subscriptionId: "sub-1" });
    expect(result).toEqual(ORDER_COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.CertificateRegistration/certificateOrders"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters for resource group and order lookups", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const client = createClient({ fetch });
    const result = await client.appServiceCertificateOrdersGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      certificateOrderName: "order 1",
    });
    expect(result).toEqual(ORDER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.CertificateRegistration/certificateOrders/order%201"
    );
  });

  test("certificate operations use the nested certificate path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ location: "centralus", properties: {} }) : noContent()
    );
    const client = new OrchidClient({ fetch });
    const resource = await client.appServiceCertificateOrdersGetCertificate({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      name: "cert",
    });
    expect(resource.location).toBe("centralus");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.CertificateRegistration/certificateOrders/order/certificates/cert"
    );

    const deleted = await client.appServiceCertificateOrdersDeleteCertificate({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      name: "cert",
    });
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("PUT create-or-update sends the JSON body and returns the order", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.appServiceCertificateOrdersCreateOrUpdate({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      body: { location: "centralus", properties: { productType: "StandardDomainValidatedSsl" } },
    });
    expect(created.name).toBe("order1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "centralus",
      properties: { productType: "StandardDomainValidatedSsl" },
    });
  });

  test("PATCH update and reissue use the documented verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(ORDER) : noContent()));
    const client = new OrchidClient({ fetch });
    const updated = await client.appServiceCertificateOrdersUpdate({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      body: { properties: { autoRenew: false, productType: "StandardDomainValidatedWildCardSsl" } },
    });
    expect(updated).toEqual(ORDER);
    expect(calls[0]?.method).toBe("PATCH");
    const reissued = await client.appServiceCertificateOrdersReissue({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      body: { properties: { delayExistingRevokeInHours: 1 } },
    });
    expect(reissued).toBeUndefined();
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/reissue")).toBe(true);
  });

  test("retrieveSiteSeal posts the request and parses the seal", async () => {
    const { fetch, calls } = mockFetch(() => json({ html: "<div>seal</div>" }));
    const client = new OrchidClient({ fetch });
    const seal = await client.appServiceCertificateOrdersRetrieveSiteSeal({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      body: { lightTheme: true, locale: "en-us" },
    });
    expect(seal.html).toBe("<div>seal</div>");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ lightTheme: true, locale: "en-us" });
  });

  test("retrieves certificate actions and email history arrays", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/retrieveCertificateActions")
        ? json([{ properties: { actionType: "CertificateIssued", createdAt: "2024-01-01T00:00:00Z" } }])
        : json([{ properties: { emailId: "a@b.test", timeStamp: "2024-01-02T00:00:00Z" } }])
    );
    const client = new OrchidClient({ fetch });
    const actions = await client.appServiceCertificateOrdersRetrieveCertificateActions({
      subscriptionId: "s",
      resourceGroupName: "rg",
      name: "order1",
    });
    expect(actions[0]?.properties?.actionType).toBe("CertificateIssued");
    const emails = await client.appServiceCertificateOrdersRetrieveCertificateEmailHistory({
      subscriptionId: "s",
      resourceGroupName: "rg",
      name: "order1",
    });
    expect(emails[0]?.properties?.emailId).toBe("a@b.test");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.appServiceCertificateOrdersGet({
        subscriptionId: "s",
        resourceGroupName: "rg",
        certificateOrderName: "order1",
      })
    ).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.appServiceCertificateOrdersList({ subscriptionId: "s" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.appServiceCertificateOrdersList({ subscriptionId: "s" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.appServiceCertificateOrdersList({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      ftpClient.buildUrl("/subscriptions/s/providers/Microsoft.CertificateRegistration/certificateOrders")
    ).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() =>
      httpClient.appServiceCertificateOrdersGet({
        subscriptionId: "",
        resourceGroupName: "rg",
        certificateOrderName: "order",
      })
    ).toThrow("Missing required path parameter");
    const headerClient = new OrchidClient({ headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(headerClient.appServiceCertificateOrdersList({ subscriptionId: "s" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.appServiceCertificateOrdersList({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and serializes the payload", async () => {
    const { fetch } = mockFetch(() => json(ORDER_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "app_service_certificate_orders_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "s" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ORDER_COLLECTION));
  });

  test("validates input and reports HTTP failures through callTool", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("app_service_certificate_orders_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("app_service_certificate_orders_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });

  test("body-carrying tools forward their payload to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ html: "<span>seal</span>" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "app_service_certificate_orders_retrieve_site_seal"
    );
    if (!tool) {
      throw new Error("retrieve_site_seal tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      body: { locale: "en-us" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ html: "<span>seal</span>" }));
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ locale: "en-us" });

    const rejected = await tool.handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      body: { locale: 42 },
    });
    expect(rejected.isError).toBe(true);
  });

  test("delete tool serializes an empty 204 result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("app_service_certificate_orders_delete", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
