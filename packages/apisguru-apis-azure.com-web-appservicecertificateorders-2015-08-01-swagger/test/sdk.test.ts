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

const SUB = "00000000-0000-0000-0000-000000000000";
const ORDER: AppServiceCertificateOrder = {
  id: `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.CertificateRegistration/certificateOrders/order1`,
  location: "westus",
  name: "order1",
  properties: { productType: "StandardDomainValidatedSsl", validityInYears: 1 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveEmailHistory"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscription certificate orders path with api-version", async () => {
    const payload = { value: [ORDER] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.list(SUB);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.CertificateRegistration/certificateOrders`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("get interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const client = createClient({ fetch });
    const result = await client.get("rg name", "order/1", SUB);
    expect(result).toEqual(ORDER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20name/providers/Microsoft.CertificateRegistration/certificateOrders/order%2F1`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-08-01");
  });

  test("createOrUpdate sends PUT with a JSON body and honours the apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate("rg", "order1", SUB, ORDER, { apiVersion: "2020-01-01" });
    expect(result).toEqual(ORDER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ORDER);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("delete and validatePurchaseInformation tolerate empty success bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete("rg", "order1", SUB)).resolves.toBeUndefined();
    await expect(client.validatePurchaseInformation(SUB, ORDER)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation`
    );
  });

  test("retrieveSiteSeal posts the request body and decodes the seal", async () => {
    const { fetch, calls } = mockFetch(() => json({ html: "<div>seal</div>" }));
    const client = new OrchidClient({ fetch });
    const seal = await client.retrieveSiteSeal("rg", "order1", SUB, { lightTheme: true, locale: "en-us" });
    expect(seal.html).toBe("<div>seal</div>");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ lightTheme: true, locale: "en-us" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get("rg", "order1", SUB)).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.list(SUB)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, missing path params and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow("Malformed JSON response");
    expect(() => client.get("rg", "", SUB)).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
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
    await expect(client.list(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call and serializes the result", async () => {
    const payload = { value: [ORDER] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "app_service_certificate_orders_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("GET");
  });

  test("get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("app_service_certificate_orders_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("app_service_certificate_orders_get", {
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      subscriptionId: SUB,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

    test("create-or-update certificate handler sends the PUT body and unknown tools error", async () => {
    const resource = {
      id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.CertificateRegistration/certificateOrders/order1/certificates/cert1",
      location: "westus",
      properties: { keyVaultId: "vault", keyVaultSecretName: "secret" },
    };
    const { fetch, calls } = mockFetch(() => json(resource, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("app_service_certificate_orders_create_or_update_certificate", {
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      name: "cert1",
      subscriptionId: SUB,
      body: resource,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(resource));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(resource);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });

  test("delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "app_service_certificate_orders_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      subscriptionId: SUB,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
