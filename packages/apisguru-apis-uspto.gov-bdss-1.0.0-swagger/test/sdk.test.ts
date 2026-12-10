import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BdssClient,
  SDK_ENDPOINTS,
  createClient,
  type ProductModel,
  type ProductModelShort,
} from "../src/client.js";
import { MCP_TOOLS, ProductsByNameInput, createProductTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const PRODUCT = {
  productIdentifier: 12,
  productShortName: "PTGRSP",
  productTitle: "Patent Grants",
  productDesc: "Weekly patent grant files",
  productFrequency: "Weekly",
  productLevel: "available",
  numberOfFiles: 2,
  productFiles: [
    {
      fileIdentifier: 1,
      fileName: "ipg240101.zip",
      fileSize: 1024,
      fileType: "zip",
      fileReleaseDate: "2024-01-01",
      fileDownloadUrl: "https://bulkdata.uspto.gov/files/ipg240101.zip",
    },
  ],
};

const TREE = {
  productShortName: "PT",
  productTitle: "Patents",
  productChildren: [{ productShortName: "PTGRSP", productTitle: "Patent Grants" }],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover all 7 BDSS operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    expect(MCP_TOOLS.length).toBe(7);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_products_tree")?.path).toBe("/products/tree");
  });
});

describe("BdssClient", () => {
  test("fetches all products with latest files from the default base path", async () => {
    const mock = makeFetch([jsonResponse([PRODUCT])]);
    const client = createClient({ fetch: mock.fetch });
    const products = await client.getProductsWithLatestProductFiles();

    expect(products.length).toBe(1);
    expect(products[0]?.productShortName).toBe("PTGRSP");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://bulkdata.uspto.gov");
    expect(url.pathname).toBe("/BDSS-API/products/all/latest");
  });

  test("encodes the product name path segment and forwards query filters", async () => {
    const mock = makeFetch([jsonResponse([PRODUCT])]);
    const client = new BdssClient({ fetch: mock.fetch });
    await client.getProductsByName({
      productName: "Trade mark",
      fromYear: 1999,
      toYear: 2000,
      hierarchy: "true",
      maxFiles: 5,
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/BDSS-API/products/byname/Trade%20mark");
    expect(url.searchParams.get("fromYear")).toBe("1999");
    expect(url.searchParams.get("toYear")).toBe("2000");
    expect(url.searchParams.get("hierarchy")).toBe("true");
    expect(url.searchParams.get("maxFiles")).toBe("5");
  });

  test("retrieves the product tree and a subtree by short name", async () => {
    const mock = makeFetch([jsonResponse([TREE]), jsonResponse(TREE)]);
    const client = createClient({ fetch: mock.fetch });

    const tree = await client.getProductsTree();
    expect(tree[0]?.productChildren?.[0]?.productShortName).toBe("PTGRSP");

    const subtree = await client.getProductSubTree("PT");
    expect(subtree.productTitle).toBe("Patents");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/BDSS-API/products/tree/PT");
  });

  test("forwards date strings for the short name lookup", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const client = createClient({ fetch: mock.fetch });
    const product = await client.getProductsByShortName({
      shortName: "PTGRSP",
      fromDate: "1999-01-01",
      toDate: "2001-12-31",
    });

    expect(product.productTitle).toBe("Patent Grants");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/BDSS-API/products/PTGRSP");
    expect(url.searchParams.get("fromDate")).toBe("1999-01-01");
    expect(url.searchParams.get("toDate")).toBe("2001-12-31");
    expect(url.searchParams.get("fromYear")).toBeNull();
  });

  test("fetches latest files for a product and year", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const client = createClient({ fetch: mock.fetch });
    const product = await client.getLatestProductFilesByProductIdAndTime({ shortName: "PTGRSP", year: 2001 });

    expect(product.productFiles?.[0]?.fileName).toBe("ipg240101.zip");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/BDSS-API/products/PTGRSP/latest");
    expect(url.searchParams.get("year")).toBe("2001");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse([PRODUCT]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const popular = await client.getPopulartProducts();

    expect(popular.length).toBe(1);
    expect(mock.calls.length).toBe(2);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/BDSS-API/products/popular");
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getProductsByShortName({ shortName: "NOPE" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getProductsTree()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(TREE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getProductSubTree("")).rejects.toThrow("Path parameter must not be empty");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse([PRODUCT])]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getProductsWithLatestProductFiles()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_products_by_name validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse([PRODUCT])]);
    const tool = createProductTools({ fetch: mock.fetch }).find(
      (entry) => entry.name === "get_products_by_name"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = ProductsByNameInput.safeParse({ productName: "Patent", maxFiles: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as ProductModel[];
    expect(result[0]?.productIdentifier).toBe(12);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/BDSS-API/products/byname/Patent");
    expect(url.searchParams.get("maxFiles")).toBe("3");
  });

  test("get_products_tree handler returns the hierarchy", async () => {
    const mock = makeFetch([jsonResponse([TREE])]);
    const tool = createProductTools({ fetch: mock.fetch }).find(
      (entry) => entry.name === "get_products_tree"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as ProductModelShort[];
    expect(Array.isArray(result)).toBe(true);
    expect(result[0]?.productTitle).toBe("Patents");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject empty required fields and unknown properties", () => {
    expect(ProductsByNameInput.safeParse({ productName: "" }).success).toBe(false);
    expect(ProductsByNameInput.safeParse({ productName: "Patent", unexpected: true }).success).toBe(false);
    const hierarchyTool = findTool("get_products_by_short_name");
    expect(hierarchyTool?.inputSchema.safeParse({ shortName: "PTGRSP", hierarchy: "maybe" }).success).toBe(
      false
    );
  });
});
