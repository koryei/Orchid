import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ProductLibraryClient,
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

const ORG = "11111111-1111-4111-8111-111111111111";
const PRODUCT = "22222222-2222-4222-8222-222222222222";

const sampleProduct = {
  uuid: PRODUCT,
  name: "Coffee",
  created: "2024-01-01T00:00:00.000Z",
  updated: "2024-01-02T00:00:00.000Z",
  etag: "etag-1",
  variants: [{ uuid: PRODUCT, name: "Default" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /organizations/{organizationUuid}/categories/v2");
    expect(keys).toContain("PUT /organizations/{organizationUuid}/products/v2/{productUuid}");
    expect(keys).toContain("PUT /v1/taxes/{taxRateUuid}");
    expect(keys.filter((key) => key.startsWith("GET /v1/taxes")).length).toBe(4);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ProductLibraryClient", () => {
  test("getAllProductsInPos hits the products path with bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleProduct]));
    const client = new ProductLibraryClient({ fetch, accessToken: "token-1" });
    const products = await client.getAllProductsInPos(ORG);
    expect(products).toHaveLength(1);
    expect(products[0]?.etag).toBe("etag-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://products.izettle.com/organizations/${ORG}/products`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createProduct posts the payload and forwards returnEntity", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleProduct, 201));
    const client = createClient({ fetch });
    const created = await client.createProduct(
      ORG,
      { uuid: PRODUCT, name: "Coffee" },
      { returnEntity: true }
    );
    expect(created?.uuid).toBe(PRODUCT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/organizations/${ORG}/products`);
    expect(url.searchParams.get("returnEntity")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ uuid: PRODUCT, name: "Coffee" });
  });

  test("updateProduct and getProduct address the v2 product path with ETag headers", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("", { status: 204 }) : json(sampleProduct)
    );
    const client = new ProductLibraryClient({ fetch });
    await expect(
      client.updateProduct(ORG, PRODUCT, { uuid: PRODUCT, name: "Tea" }, { ifMatch: "etag-1" })
    ).resolves.toBeUndefined();
    const product = await client.getProduct(ORG, PRODUCT, { ifNoneMatch: "etag-1" });
    expect(product.name).toBe("Coffee");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `PUT /organizations/${ORG}/products/v2/${PRODUCT}`,
      `GET /organizations/${ORG}/products/${PRODUCT}`,
    ]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.headers.get("If-None-Match")).toBe("etag-1");
  });

  test("deleteProducts repeats the uuid query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new ProductLibraryClient({ fetch });
    await client.deleteProducts(ORG, [PRODUCT, "33333333-3333-4333-8333-333333333333"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.getAll("uuid")).toEqual([
      PRODUCT,
      "33333333-3333-4333-8333-333333333333",
    ]);
    await expect(client.deleteProducts(ORG, [])).rejects.toThrow("At least one product UUID");
  });

  test("getLibrary forwards its query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ products: [sampleProduct] }));
    const client = new ProductLibraryClient({ fetch });
    const library = await client.getLibrary(ORG, {
      eventLogUuid: "44444444-4444-4444-8444-444444444444",
      limit: 10,
      all: false,
    });
    expect(library.products).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/organizations/${ORG}/library`);
    expect(url.searchParams.get("eventLogUuid")).toBe("44444444-4444-4444-8444-444444444444");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("all")).toBe("false");
    expect(url.searchParams.has("offset")).toBe(false);
  });

  test("category and discount helpers decode their payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/categories/v2")) {
        return calls.length === 1
          ? json({ categories: [{ name: "Drinks", uuid: PRODUCT }] })
          : new Response("", { status: 201 });
      }
      return json([{ uuid: PRODUCT, name: "Ten off", created: "x", updated: "y", etag: "z" }]);
    });
    const client = new ProductLibraryClient({ fetch });
    const categories = await client.getProductTypes(ORG);
    expect(categories.categories[0]?.name).toBe("Drinks");
    await expect(
      client.createCategories(ORG, { categories: [{ name: "Food", uuid: PRODUCT }] })
    ).resolves.toBeUndefined();
    const discounts = await client.getAllDiscounts(ORG);
    expect(discounts[0]?.percentage).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET /organizations/${ORG}/categories/v2`,
      `POST /organizations/${ORG}/categories/v2`,
      `GET /organizations/${ORG}/discounts`,
    ]);
  });

  test("tax helpers cover the global paths and return bodies", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return url.pathname === "/v1/taxes/settings"
        ? json({ taxationMode: "INCLUSIVE" })
        : json([{ taxRates: [] }]);
    });
    const client = new ProductLibraryClient({ fetch });
    await expect(client.getTaxRates()).resolves.toEqual([{ taxRates: [] }]);
    const settings = await client.setTaxationMode({ taxationMode: "INCLUSIVE" });
    expect(settings.taxationMode).toBe("INCLUSIVE");
    await expect(client.deleteTaxRate(PRODUCT)).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/taxes",
      "PUT /v1/taxes/settings",
      `DELETE /v1/taxes/${PRODUCT}`,
    ]);
  });

  test("rejects path traversal and unsupported protocols", async () => {
    const client = new ProductLibraryClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getProduct("../secret", PRODUCT)).rejects.toThrow("Unsafe path parameter");
    await expect(client.getTaxRate("a%2fb")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/taxes/{taxRateUuid}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new ProductLibraryClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/taxes")
    ).toThrow("Unsupported protocol");
  });

  test("normalizes the base path and drops empty query values", () => {
    const client = new ProductLibraryClient({ baseUrl: "https://example.test/v1/" });
    expect(client.buildUrl("/v1/taxes").toString()).toBe("https://example.test/v1/v1/taxes");
    expect(client.buildUrl("/v1/taxes", {}, { sort: true, empty: "" }).search).toBe("?sort=true");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new ProductLibraryClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAllProductsInPos(ORG)).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ProductLibraryClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTaxSettings().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ProductLibraryClient({ fetch, maxRetries: 3 });
    await expect(client.getProduct(ORG, PRODUCT)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 })).fetch;
    await expect(
      new ProductLibraryClient({ fetch: malformed, maxRetries: 0 }).getAllOptions(ORG)
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ProductLibraryClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getTaxSettings()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ProductLibraryClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTaxSettings({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_product handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleProduct));
    const tools = createMcpTools(new ProductLibraryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_product");
    if (!tool) {
      throw new Error("get_product tool missing");
    }
    const result = await tool.handler({ organizationUuid: ORG, productUuid: PRODUCT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").uuid).toBe(PRODUCT);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ProductLibraryClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_tax_rate", { taxRateUuid: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_tax_rates", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_tax_rates and update_tax_rate handlers run end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ uuid: PRODUCT, label: "VAT", percentage: 25 }));
    const server = createMcpServer(new ProductLibraryClient({ fetch }));
    const created = await server.callTool("create_tax_rates", {
      taxRates: [{ uuid: PRODUCT, label: "VAT", percentage: 25 }],
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").label).toBe("VAT");
    const updated = await server.callTool("update_tax_rate", {
      taxRateUuid: PRODUCT,
      taxRate: { percentage: 12 },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "PUT"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ percentage: 12 });
    const tooMany = await server.callTool("create_tax_rates", {
      taxRates: Array.from({ length: 16 }, () => ({ uuid: PRODUCT, label: "VAT" })),
    });
    expect(tooMany.isError).toBe(true);
  });

  test("delete_products handler forwards the uuid list and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const server = createMcpServer(new ProductLibraryClient({ fetch }));
    const deleted = await server.callTool("delete_products", {
      organizationUuid: ORG,
      uuid: [PRODUCT],
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: [PRODUCT] });
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("uuid")).toEqual([PRODUCT]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-izettle.com-products-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
