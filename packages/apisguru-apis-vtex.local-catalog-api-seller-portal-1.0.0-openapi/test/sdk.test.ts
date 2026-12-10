import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(16);
    expect(keys).toContain("GET /api/catalog-seller-portal/brands");
    expect(keys).toContain("PUT /api/catalog-seller-portal/products/{productId}/description");
    expect(keys.every((key) => key.split(" ").length === 2)).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBrands forwards query parameters and auth headers", async () => {
    const payload = {
      data: [{ id: "863", name: "Zwilling", isActive: false }],
      _metadata: { total: 1, from: 1, to: 10, orderBy: "name,desc" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, appKey: "key-1", appToken: "token-1" });
    const result = await client.listBrands({ name: "Zwilling", from: "1", to: "50", orderBy: "name,asc" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/api/catalog-seller-portal/brands");
    expect(url.searchParams.get("name")).toBe("Zwilling");
    expect(url.searchParams.get("from")).toBe("1");
    expect(url.searchParams.get("to")).toBe("50");
    expect(url.searchParams.get("orderBy")).toBe("name,asc");
  });

  test("createBrand posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "20", name: "Zwilling", isActive: true }));
    const client = createClient({ fetch });
    const brand = await client.createBrand({ name: "Zwilling", isActive: true });
    expect(brand.id).toBe("20");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Zwilling", isActive: true });
  });

  test("getBrand encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "863", name: "Zwilling" }));
    const client = new OrchidClient({ fetch });
    await client.getBrand("86 3/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/catalog-seller-portal/brands/86%203%2F1");
  });

  test("updateBrand resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const client = new OrchidClient({ fetch });
    const result = await client.updateBrand("20", { name: "Zwilling", isActive: true });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("getCategoryTree sends the depth query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ roots: [{ value: { id: "2", name: "Art", isActive: true } }] }));
    const client = new OrchidClient({ fetch });
    const tree = await client.getCategoryTree(2);
    expect(tree.roots?.[0]?.value?.id).toBe("2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("depth")).toBe("2");
  });

  test("createProduct posts nested SKUs and updateProduct sends a PUT", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: "189371", status: "active" }) : noContent()
    );
    const client = new OrchidClient({ fetch });
    const body = {
      status: "active",
      name: "VTEX 10 Shirt",
      brandId: "1",
      categoryIds: ["732"],
      specs: [{ name: "Color", values: ["Black"] }],
      attributes: [{ name: "Fabric", value: "Cotton" }],
      slug: "/vtex-shirt",
      images: [{ id: "vtex_logo.jpg", url: "https://example.test/logo.jpg" }],
      skus: [
        {
          name: "VTEX Shirt",
          isActive: true,
          weight: 300,
          dimensions: { width: 1.5, height: 2.1, length: 1.6 },
          specs: [{ name: "Color", value: "Black" }],
          images: ["vtex_logo.jpg"],
        },
      ],
      origin: "vtxleo7778",
    };
    const product = await client.createProduct(body);
    expect(product.id).toBe("189371");
    await client.updateProduct("189371", { ...body, id: "189371" });
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/catalog-seller-portal/products/189371");
  });

  test("getProductByQuery and getProductDescription hit distinct paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/description")
        ? json({ productId: "61", description: "Laptop case" })
        : json({ id: "189371" })
    );
    const client = new OrchidClient({ fetch });
    await client.getProductByQuery("external-id=189371");
    await client.getProductDescription("61");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/catalog-seller-portal/products/external-id%3D189371"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/api/catalog-seller-portal/products/61/description"
    );
  });

  test("searchSkus and listSkuIds forward numeric query parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ids") ? json({ data: ["1", "2"] }) : json({ data: [{ id: "2" }] })
    );
    const client = new OrchidClient({ fetch });
    await client.searchSkus({ id: 2, externalid: 123456789, from: "1", to: "15" });
    await client.listSkuIds({ from: "1", to: "5" });
    const search = new URL(calls[0]?.url ?? "");
    expect(search.pathname).toBe("/api/catalog-seller-portal/skus/_search");
    expect(search.searchParams.get("id")).toBe("2");
    expect(search.searchParams.get("externalid")).toBe("123456789");
    const ids = new URL(calls[1]?.url ?? "");
    expect(ids.pathname).toBe("/api/catalog-seller-portal/skus/ids");
    expect(ids.searchParams.get("to")).toBe("5");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBrands()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBrand("1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getProduct("1")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSkuIds()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, cross-origin paths and CRLF headers", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/brands")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://vtex.local" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listBrands()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_brands handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [], _metadata: { total: 0 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_brands");
    if (!tool) {
      throw new Error("list_brands tool missing");
    }
    const result = await tool.handler({ name: "Zwilling" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: [], _metadata: { total: 0 } }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("name")).toBe("Zwilling");
  });

  test("get_brand handler validates input and rejects unknown keys", async () => {
    const { fetch } = mockFetch(() => json({ id: "863" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_brand", { brandId: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_brand", { brandId: "863" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ id: "863" }));
  });

  test("update_product_description handler forwards productId and description", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_product_description", {
      productId: "71",
      description: "White shirt.",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ productId: "71", description: "White shirt." });
  });

  test("search_skus handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_skus", { id: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
