import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VtexSearchClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const productList = [
  {
    productId: "35",
    productName: "Kit de Hoegaarden",
    brand: "Hoegaarden",
    brandId: 2000004,
    linkText: "kit-6-cerveja-hoegaarden",
    categories: ["/Beers Beers Mesmo/"],
    items: [{ itemId: "310118469", name: "Kit com 6" }],
  },
];

const facetsResponse = {
  Departments: [
    { Quantity: 2, Position: null, Name: "Beers", Link: "/Beers/1", Map: "c", Value: "Beers" },
  ],
  Brands: [],
  CategoriesTrees: [],
  PriceRanges: [],
  SpecificationFilters: {},
  Summary: { Departments: { DisplayedItems: 1, TotalItems: 1 } },
};

const offersResponse = [
  {
    SkuId: "5",
    ProductId: "3",
    EanId: "272727",
    Name: "Llf",
    IsActive: true,
    Offers: [{ SellerId: "1", SellerSkuId: "5" }],
  },
];

const autocompleteResponse = {
  itemsReturned: [
    {
      criteria: null,
      href: "https://merch.vtexcommercestable.com.br/bay-max-3/p",
      name: "cacilds - llf",
      thumb: "",
      thumbUrl: "https://merch.vteximg.com.br/arquivos/ids/172754-25-25/Diablo.jpg",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/api/catalog_system/pub/facets/category/{categoryId}",
      operationId: "Facetscategory",
    });
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(15);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("AutoComplete");
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("ProductSearch");
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("Searchbyproducturl");
  });
});

describe("VtexSearchClient", () => {
  test("searchProducts sends pagination, full text, filter and sort parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(productList));
    const client = new VtexSearchClient({ fetch });
    const result = await client.searchProducts({
      _from: 1,
      _to: 50,
      ft: "television",
      fq: "C:/1/",
      O: "OrderByNameASC",
    });
    expect(result[0]?.productName).toBe("Kit de Hoegaarden");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/api/catalog_system/pub/products/search");
    expect(url.searchParams.get("ft")).toBe("television");
    expect(url.searchParams.get("fq")).toBe("C:/1/");
    expect(url.searchParams.get("O")).toBe("OrderByNameASC");
    expect(url.searchParams.get("_from")).toBe("1");
    expect(url.searchParams.get("_to")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCategoryFacets interpolates the path parameter and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json([{ Id: 45, Name: "Tamanho Global" }]));
    const client = createClient({ fetch });
    const result = await client.getCategoryFacets({ categoryId: 1, _from: 1, _to: 50 });
    expect(result[0]?.Name).toBe("Tamanho Global");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/catalog_system/pub/facets/category/1");
    expect(url.searchParams.get("_to")).toBe("50");
  });

  test("searchFacets requires the map query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(facetsResponse));
    const client = new VtexSearchClient({ fetch });
    const result = await client.searchFacets({ term: "2", map: "c" });
    expect(result.Departments?.[0]?.Name).toBe("Beers");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/catalog_system/pub/facets/search/2");
    expect(url.searchParams.get("map")).toBe("c");
    await expect(client.searchFacets({ term: "2", map: "  " })).rejects.toThrow(
      "map must be a non-empty string"
    );
  });

  test("every cross-selling relation hits its own documented path", async () => {
    const { fetch, calls } = mockFetch(() => json(productList));
    const client = new VtexSearchClient({ fetch });
    await client.productSearchAccessories({ productId: 1 });
    await client.productSearchShowTogether({ productId: 1 });
    await client.productSearchSimilars({ productId: 1 });
    await client.productSearchSuggestions({ productId: 1 });
    await client.productSearchWhoBoughtAlsoBought({ productId: 1 });
    await client.productSearchWhoSawAlsoBought({ productId: 1 });
    await client.productSearchWhoSawAlsoSaw({ productId: 1 });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/catalog_system/pub/products/crossselling/accessories/1",
      "/api/catalog_system/pub/products/crossselling/showtogether/1",
      "/api/catalog_system/pub/products/crossselling/similars/1",
      "/api/catalog_system/pub/products/crossselling/suggestions/1",
      "/api/catalog_system/pub/products/crossselling/whoboughtalsobought/1",
      "/api/catalog_system/pub/products/crossselling/whosawalsobought/1",
      "/api/catalog_system/pub/products/crossselling/whosawalsosaw/1",
    ]);
  });

  test("offers endpoints cover product and SKU level paths", async () => {
    const { fetch, calls } = mockFetch(() => json(offersResponse));
    const client = new VtexSearchClient({ fetch });
    const productOffers = await client.searchProductOffers({ productId: "3" });
    const skuOffers = await client.searchSkuOffers({ productId: "3", skuId: "5" });
    expect(productOffers[0]?.Name).toBe("Llf");
    expect(skuOffers[0]?.SkuId).toBe("5");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/catalog_system/pub/products/offers/3",
      "/api/catalog_system/pub/products/offers/3/sku/5",
    ]);
  });

  test("product URL and term search plus autocomplete hit their documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/buscaautocomplete" ? json(autocompleteResponse) : json(productList)
    );
    const client = new VtexSearchClient({ fetch });
    const byUrl = await client.searchProductByUrl({ productTextLink: "blue-shirt" });
    const byTerm = await client.searchProductByTerm({ search: "jacket" });
    const auto = await client.autoComplete({ productNameContains: "jeans" });
    expect(byUrl[0]?.productId).toBe("35");
    expect(byTerm[0]?.productId).toBe("35");
    expect(auto.itemsReturned?.[0]?.name).toBe("cacilds - llf");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/catalog_system/pub/products/search/blue-shirt/p",
      "/api/catalog_system/pub/products/search/jacket",
      "/buscaautocomplete",
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("productNameContains")).toBe("jeans");
    await expect(client.autoComplete({ productNameContains: "  " })).rejects.toThrow(
      "productNameContains must be a non-empty string"
    );
  });

  test("sends VTEX app key and token headers when configured", async () => {
    const { fetch, calls } = mockFetch(() => json(productList));
    const client = new VtexSearchClient({ fetch, appKey: "key-123", appToken: "token-456" });
    await client.searchProductByTerm({ search: "jacket" });
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-123");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-456");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(productList)
    );
    const client = new VtexSearchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.searchProducts({ ft: "television" });
    expect(result).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new VtexSearchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchProducts({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new VtexSearchClient({ fetch, maxRetries: 3 });
    await expect(client.searchProductOffers({ productId: 1 })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VtexSearchClient({ fetch, maxRetries: 0 });
    await expect(client.searchProducts({})).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new VtexSearchClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.searchProducts({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection, path traversal and unsupported protocols", async () => {
    const client = new VtexSearchClient({
      fetch: mockFetch(() => json(productList)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.searchProducts({})).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    await expect(
      new VtexSearchClient({
        fetch: mockFetch(() => json([])).fetch,
        maxRetries: 0,
      }).searchProductOffers({ productId: "../admin" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => new VtexSearchClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const custom = new VtexSearchClient({ baseUrl: "https://account.vtexcommercestable.com.br" });
    expect(
      custom.buildUrl("/api/catalog_system/pub/products/search", {}, { ft: "a b" }).toString()
    ).toBe("https://account.vtexcommercestable.com.br/api/catalog_system/pub/products/search?ft=a+b");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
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

  test("search_products handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(productList));
    const tools = createMcpTools(new VtexSearchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_products");
    if (!tool) {
      throw new Error("search_products tool missing");
    }
    const result = await tool.handler({ ft: "television" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual(productList);
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new VtexSearchClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search_sku_offers", { productId: 3 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const badType = await server.callTool("search_sku_offers", { productId: 3, skuId: -1 });
    expect(badType.isError).toBe(true);
    const failure = await server.callTool("search_sku_offers", { productId: 3, skuId: 5 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("facet and autocomplete handlers run and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/buscaautocomplete" ? json(autocompleteResponse) : json(facetsResponse)
    );
    const server = createMcpServer(new VtexSearchClient({ fetch }));
    const facets = await server.callTool("search_facets", { term: "2", map: "c" });
    expect(facets.isError).toBeUndefined();
    expect(JSON.parse(facets.content[0]?.text ?? "{}")).toEqual(facetsResponse);
    const auto = await server.callTool("autocomplete", { productNameContains: "jeans" });
    expect(auto.isError).toBeUndefined();
    expect(JSON.parse(auto.content[0]?.text ?? "{}")).toEqual(autocompleteResponse);
    expect(calls).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-vtex.local-search-api-1.0-openapi");
  });
});
