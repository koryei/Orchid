import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const product = {
  epid: "123456789",
  title: "Apple iPhone 13 128GB Midnight",
  brand: "Apple",
  description: "<p>Unlocked smartphone</p>",
  primaryCategoryId: "9355",
  otherApplicableCategoryIds: ["178893"],
  image: { imageUrl: "https://i.ebayimg.com/primary.jpg", height: 500, width: 500 },
  additionalImages: [{ imageUrl: "https://i.ebayimg.com/extra.jpg", height: 400, width: 400 }],
  aspects: [{ localizedName: "Color", localizedValues: ["Midnight", "Blue"] }],
  gtin: ["0194252703927"],
  ean: ["0194252703927"],
  isbn: [],
  upc: ["194252703927"],
  mpn: ["MLPF3LL/A"],
  productWebUrl: "https://www.ebay.com/p/123456789",
  version: "1",
};

const searchResponse = {
  href: "https://api.ebay.com/commerce/catalog/v1_beta/product_summary/search",
  limit: 50,
  offset: 0,
  total: 1,
  productSummaries: [
    {
      epid: "123456789",
      title: "Apple iPhone 13 128GB Midnight",
      brand: "Apple",
      image: { imageUrl: "https://i.ebayimg.com/primary.jpg" },
      aspects: [{ localizedName: "Color", localizedValues: ["Midnight"] }],
      productHref: "https://api.ebay.com/commerce/catalog/v1_beta/product/123456789",
      productWebUrl: "https://www.ebay.com/p/123456789",
      gtin: ["0194252703927"],
      ean: ["0194252703927"],
      isbn: [],
      upc: ["194252703927"],
      mpn: ["MLPF3LL/A"],
      additionalImages: [],
    },
  ],
  refinement: {
    dominantCategoryId: "9355",
    aspectDistributions: [
      {
        localizedAspectName: "Color",
        aspectValueDistributions: [
          { localizedAspectValue: "Midnight", matchCount: 42, refinementHref: "https://api.ebay.com/refine" },
        ],
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /product/{epid}",
      "GET /product_summary/search",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getProduct decodes the product and hits the eBay catalog host", async () => {
    const { fetch, calls } = mockFetch(() => json(product));
    const client = new OrchidClient({ fetch });
    const result = await client.getProduct({ epid: "123456789" });
    expect(result.title).toBe("Apple iPhone 13 128GB Midnight");
    expect(result.aspects?.[0]?.localizedValues).toEqual(["Midnight", "Blue"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.ebay.com/commerce/catalog/v1_beta/product/123456789");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getProduct encodes the ePID path segment and sends the marketplace header", async () => {
    const { fetch, calls } = mockFetch(() => json(product));
    const client = new OrchidClient({ fetch });
    await client.getProduct({ epid: "../../admin?x=1", marketplaceId: "EBAY_GB" });
    expect(calls[0]?.url).toBe(
      "https://api.ebay.com/commerce/catalog/v1_beta/product/..%2F..%2Fadmin%3Fx%3D1"
    );
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_GB");
  });

  test("search serialises query parameters and omits empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.search({
      q: "iPhone 13",
      categoryIds: "9355,178893",
      limit: "10",
      fieldgroups: "FULL",
    });
    expect(result.productSummaries?.[0]?.epid).toBe("123456789");
    expect(result.refinement?.dominantCategoryId).toBe("9355");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/commerce/catalog/v1_beta/product_summary/search");
    expect(url.searchParams.get("q")).toBe("iPhone 13");
    expect(url.searchParams.get("category_ids")).toBe("9355,178893");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("fieldgroups")).toBe("FULL");
    expect(url.searchParams.has("gtin")).toBe(false);
    expect(url.searchParams.has("mpn")).toBe(false);
  });

  test("search with no arguments issues a bare request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.search();
    expect(result).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.ebay.com/commerce/catalog/v1_beta/product_summary/search");
  });

  test("sends the OAuth bearer token and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(product));
    const client = createClient({ fetch, accessToken: "app-token", headers: { "X-Trace-Id": "abc" } });
    await client.getProduct({ epid: "1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer app-token");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
  });

  test("honours a per-call timeout override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(product));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/catalog/", timeoutMs: 1_000 });
    await client.getProduct({ epid: "9" }, { timeoutMs: 5_000 });
    expect(calls[0]?.url).toBe("https://sandbox.test/catalog/product/9");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(searchResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.search({ q: "x" });
    expect(result.limit).toBe(50);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProduct({ epid: "1" }).catch((err: unknown) => err);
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
    await expect(client.getProduct({ epid: "1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.search()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.search({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/product/1")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(product));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.getProduct({ epid: "1" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /product/{epid}", "GET /product_summary/search"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_product handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(product));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_product");
    if (!tool) {
      throw new Error("get_product tool missing");
    }
    const result = await tool.handler({ epid: "123456789", marketplaceId: "EBAY_US" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.epid).toBe("123456789");
    expect(decoded.mpn).toEqual(["MLPF3LL/A"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
  });

  test("search_product_summary handler forwards filters to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_product_summary", {
      q: "iPhone",
      aspectFilter: "categoryId:9355,Color:{Midnight}",
      timeoutMs: 2_000,
    });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.productSummaries[0].brand).toBe("Apple");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("iPhone");
    expect(url.searchParams.get("aspect_filter")).toBe("categoryId:9355,Color:{Midnight}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_product", { epid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_product", { epid: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(product)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
