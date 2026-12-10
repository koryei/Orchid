import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AppServiceCertificateOrder,
  type CertificateOrderAction,
  type FetchLike,
  type SiteSeal,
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

const ORDER: AppServiceCertificateOrder = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.CertificateRegistration/certificateOrders/order",
  location: "westus",
  name: "order",
  properties: { productType: "StandardDomainValidatedSsl", provisioningState: "Succeeded" },
  type: "Microsoft.CertificateRegistration/certificateOrders",
};

const ORDER_COLLECTION = { value: [ORDER] };
const SITE_SEAL: SiteSeal = { html: "<div>seal</div>" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(20);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders")
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveEmailHistory"
      )
    ).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrders hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrders({ subscriptionId: "sub-1" });
    expect(result).toEqual(ORDER_COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.CertificateRegistration/certificateOrders"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOrdersByResourceGroup encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER_COLLECTION));
    const client = createClient({ fetch });
    await client.listOrdersByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg one" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20one/providers/Microsoft.CertificateRegistration/certificateOrders"
    );
  });

  test("getOrder uses the certificate order path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getOrder({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      certificateOrderName: "order",
    });
    expect(result).toEqual(ORDER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.CertificateRegistration/certificateOrders/order"
    );
  });

  test("createOrUpdateOrder issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ORDER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateOrder({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      body: ORDER,
    });
    expect(result.name).toBe("order");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ORDER);
  });

  test("updateOrder issues PATCH and deleteOrder tolerates an empty 204", async () => {
    const patchMock = mockFetch(() => json(ORDER));
    const patchClient = new OrchidClient({ fetch: patchMock.fetch });
    const patched = await patchClient.updateOrder({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      body: { properties: { autoRenew: false } },
    });
    expect(patched.name).toBe("order");
    expect(patchMock.calls[0]?.method).toBe("PATCH");

    const deleteMock = mockFetch(() => new Response(null, { status: 204 }));
    const deleteClient = new OrchidClient({ fetch: deleteMock.fetch });
    const deleted = await deleteClient.deleteOrder({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      certificateOrderName: "order",
    });
    expect(deleted).toBeUndefined();
    expect(deleteMock.calls[0]?.method).toBe("DELETE");
  });

  test("certificate actions and email history hit the {name} path", async () => {
    const actions: CertificateOrderAction[] = [{ properties: { actionType: "CertificateIssued" } }];
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/retrieveEmailHistory") ? [{ properties: { emailId: "a@b.c" } }] : actions)
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg", name: "order" };
    expect(await client.retrieveCertificateActions(params)).toEqual(actions);
    expect(await client.retrieveEmailHistory(params)).toEqual([{ properties: { emailId: "a@b.c" } }]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.CertificateRegistration/certificateOrders/order/retrieveCertificateActions"
    );
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("retrieveSiteSeal posts the request body and returns the seal", async () => {
    const { fetch, calls } = mockFetch(() => json(SITE_SEAL));
    const client = new OrchidClient({ fetch });
    const result = await client.retrieveSiteSeal({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      body: { lightTheme: true, locale: "en-us" },
    });
    expect(result).toEqual(SITE_SEAL);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ lightTheme: true, locale: "en-us" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getOrder({ subscriptionId: "s", resourceGroupName: "rg", certificateOrderName: "order" })
    ).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOrders({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOrders({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOrders({ subscriptionId: "s" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/certificateOrders")).toThrow("Unsupported protocol");
    expect(() =>
      client.getOrder({ subscriptionId: "", resourceGroupName: "rg", certificateOrderName: "order" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOrders({ subscriptionId: "s" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("certificate_orders_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ORDER_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_orders_list");
    if (!tool) {
      throw new Error("certificate_orders_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ORDER_COLLECTION));
  });

  test("certificate_orders_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("certificate_orders_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("certificate_orders_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("retrieve_site_seal handler returns the serialized seal and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SITE_SEAL)).fetch }));
    const ok = await server.callTool("certificate_orders_retrieve_site_seal", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      body: { lightTheme: false },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SITE_SEAL));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });

  test("certificate_orders_delete_certificate handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_orders_delete_certificate");
    if (!tool) {
      throw new Error("certificate_orders_delete_certificate tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      name: "cert",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("certificate_orders_reissue validates the nested body schema", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "certificate_orders_reissue");
    if (!tool) {
      throw new Error("certificate_orders_reissue tool missing");
    }
    const position = {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      certificateOrderName: "order",
    };
    const invalid = await tool.handler({ ...position, body: { properties: { keySize: "big" } } });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({ ...position, body: { properties: { keySize: 2048 } } });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { keySize: 2048 } });
  });
});
