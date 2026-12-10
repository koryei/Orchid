import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ProductCatalogueClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CodenameInput,
  MCP_TOOLS,
  ProductInfoInput,
  ProductListInput,
  createCodenameTool,
  createOrderingInfoTool,
  createProductInfoTool,
  createProductListTool,
  findTool,
  type CodenameInput as CodenameInputType,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const PRODUCT_LIST_SAMPLE = {
  status: "success",
  total_count: 230,
  page_no: "1",
  per_page: 10,
  result: [
    {
      created_date: "2018-04-17T08:29:13:770-0400",
      highlights_info: [
        { highlight_key: "StatusCodeText", label: "Status", raw_value: "4", value: "Launched" },
      ],
      mktg_prd_type: "18",
      product_category: ["51163", "12201"],
      product_description: "Intel® Xeon® Gold 5122 Processor (16.5M Cache, 3.60 GHz)",
      product_id: "120475",
      product_manufacturer: "Intel",
      product_name: "Intel® Xeon® Gold 5122 Processor (16.5M Cache, 3.60 GHz)",
      product_name_raw: "Intel® Xeon® Gold 5122 Processor (16.5M Cache, 3.60 GHz)",
      product_on_market_date: "2017-07-11T00:00:00:000-0400",
      updated_date: "2018-10-11T07:20:11:500-0400",
    },
  ],
};

const PRODUCT_INFO_SAMPLE = {
  status: "success",
  total_count: 1,
  result: [
    {
      created_date: "2017-12-18T03:40:13:990-0500",
      media_asset: { picture_1: "https://www.intel.com/picture_1.png" },
      mktg_prd_type: "18",
      product_category: ["1201", "51127"],
      product_description: "Intel Atom® Processor C2316 (1M Cache, 1.50 GHz)",
      product_id: "123003",
      product_manufacturer: "Intel",
      product_name: "Intel Atom® Processor C2316 (1M Cache, 1.50 GHz)",
      product_name_raw: "Intel Atom® Processor C2316 (1M Cache, 1.50 GHz)",
      product_on_market_date: "2017-07-11T00:00:00:000-0400",
      product_picture: "https://www.intel.com/picture.gif",
      reference: [{ category_id: ["1201"], reference_id: "2345", reference_type: "Compatible" }],
      tech_spec: [{ highlight_key: "TBTVersion", label: "Turbo", raw_value: "2", value: "2.0" }],
      updated_date: "2018-10-15T03:42:52:320-0400",
    },
  ],
};

const ORDERING_INFO_SAMPLE = {
  status: "success",
  total_count: 1,
  result: [
    {
      product_id: "123003",
      attributes: [
        {
          highlight_key: "OrderingCode",
          label: "Ordering Code",
          raw_value: "CM8068403377111",
          tool_tip: "tool tip",
          value: "CM8068403377111",
        },
      ],
    },
  ],
};

const CODENAME_SAMPLE = {
  status: "success",
  total_count: 909,
  result: [
    {
      CodeNameId: "37567",
      CodeNameText: "Products formerly Tunnel Creek",
      CodeNameType: "CODENAME",
      UrlText: "Tunnel-Creek",
    },
  ],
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers ?? {}),
    });
    return queue.shift() ?? jsonResponse({ error_code: "UNEXPECTED", message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every operation in the Intel product catalogue spec", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual([
      "GET /api/products/get-codename",
      "GET /api/products/get-ordering-info",
      "GET /api/products/get-products",
      "GET /api/products/get-products-info",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(findTool(tool?.name ?? "")?.operationId).toBe(endpoint.operationId);
    }
  });
});

describe("ProductCatalogueClient", () => {
  test("getProductList forwards every supported query parameter", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT_LIST_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getProductList({
      localeGeoId: "en-US",
      categoryId: '["873"]',
      productId: '["123003"]',
      highlights: '["CoreCount"]',
      sort: '[{"field":"name","order":"ASC"}]',
      filters: '[{"type":"specvalue","name":"ThreadCount","gteq":"4"}]',
      perPage: 10,
      pageNo: 1,
    });

    expect(result.total_count).toBe(230);
    expect(result.result?.[0]?.product_id).toBe("120475");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://productapi.intel.com");
    expect(url.pathname).toBe("/api/products/get-products");
    expect(url.searchParams.get("locale_geo_id")).toBe("en-US");
    expect(url.searchParams.get("category_id")).toBe('["873"]');
    expect(url.searchParams.get("product_id")).toBe('["123003"]');
    expect(url.searchParams.get("highlights")).toBe('["CoreCount"]');
    expect(url.searchParams.get("sort")).toBe('[{"field":"name","order":"ASC"}]');
    expect(url.searchParams.get("filters")).toBe('[{"type":"specvalue","name":"ThreadCount","gteq":"4"}]');
    expect(url.searchParams.get("per_page")).toBe("10");
    expect(url.searchParams.get("page_no")).toBe("1");
  });

  test("getProductList omits unset optional parameters", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT_LIST_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getProductList({ localeGeoId: "de-DE" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("category_id")).toBe(false);
    expect(url.searchParams.has("per_page")).toBe(false);
    expect(url.searchParams.get("locale_geo_id")).toBe("de-DE");
  });

  test("getProductInfo parses tech specs, media assets and references", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT_INFO_SAMPLE)]);
    const client = new ProductCatalogueClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getProductInfo({
      localeGeoId: "en-US",
      productId: '["123003"]',
      includeReference: "true",
    });

    expect(result.result?.[0]?.product_id).toBe("123003");
    expect(result.result?.[0]?.tech_spec?.[0]?.value).toBe("2.0");
    expect(result.result?.[0]?.media_asset?.picture_1).toContain("picture_1.png");
    expect(result.result?.[0]?.reference?.[0]?.reference_type).toBe("Compatible");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/products/get-products-info");
    expect(url.searchParams.get("include_reference")).toBe("true");
  });

  test("getOrderingInfo requests ordering attributes for a product id", async () => {
    const mock = makeFetch([jsonResponse(ORDERING_INFO_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOrderingInfo({ productId: '["123003"]', localeGeoId: "en-US" });

    expect(result.result?.[0]?.attributes?.[0]?.highlight_key).toBe("OrderingCode");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/products/get-ordering-info");
    expect(url.searchParams.get("product_id")).toBe('["123003"]');
    expect(url.searchParams.get("locale_geo_id")).toBe("en-US");
  });

  test("getCodeName sends only the locale geo id", async () => {
    const mock = makeFetch([jsonResponse(CODENAME_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCodeName({ localeGeoId: "ja-JP" });

    expect(result.result?.[0]?.UrlText).toBe("Tunnel-Creek");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/products/get-codename");
    expect([...url.searchParams.keys()]).toEqual(["locale_geo_id"]);
    expect(url.searchParams.get("locale_geo_id")).toBe("ja-JP");
  });

  test("sends client_id and basic auth headers when configured", async () => {
    const mock = makeFetch([jsonResponse(CODENAME_SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      clientId: "my-client",
      basicAuth: { username: "user", password: "pass" },
    });
    await client.getCodeName({ localeGeoId: "en-US" });

    const headers = mock.calls[0]?.headers;
    expect(headers?.get("client_id")).toBe("my-client");
    expect(headers?.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("retries a 429 response honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error_code: "RATE_LIMIT" }, 429, { "Retry-After": "0" }),
      jsonResponse(CODENAME_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCodeName({ localeGeoId: "en-US" });

    expect(result.status).toBe("success");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error_code: "BAD_GATEWAY" }, 502),
      jsonResponse({ error_code: "UNAVAILABLE" }, 503),
      jsonResponse(ORDERING_INFO_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getOrderingInfo({ productId: '["123003"]', localeGeoId: "en-US" });

    expect(result.status).toBe("success");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed payload on a 500 response", async () => {
    const mock = makeFetch([
      jsonResponse({ error_code: "SERVICE_ERROR", message: "boom" }, 500),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    let caught: unknown;
    try {
      await client.getCodeName({ localeGeoId: "en-US" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(500);
    expect((caught as ApiError).body).toEqual({ error_code: "SERVICE_ERROR", message: "boom" });
    expect(mock.calls.length).toBe(1);
  });

  test("gives up after exhausting retries on repeated 503 responses", async () => {
    const mock = makeFetch([
      jsonResponse({ error_code: "UNAVAILABLE" }, 503),
      jsonResponse({ error_code: "UNAVAILABLE" }, 503),
      jsonResponse({ error_code: "UNAVAILABLE" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getCodeName({ localeGeoId: "en-US" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCodeName({ localeGeoId: "en-US" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing required parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CODENAME_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCodeName({ localeGeoId: "" })).rejects.toThrow("localeGeoId is required");
    await expect(
      client.getProductInfo({ localeGeoId: "en-US", productId: "" })
    ).rejects.toThrow("productId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks non-http protocols in a caller supplied base URL", async () => {
    const mock = makeFetch([jsonResponse(CODENAME_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getCodeName({ localeGeoId: "en-US" })).rejects.toThrow(
      "Unsupported protocol: file:"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(CODENAME_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getCodeName({ localeGeoId: "en-US" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_product_list handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT_LIST_SAMPLE)]);
    const tool = createProductListTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ localeGeoId: "en-US", categoryId: '["873"]', pageNo: 2 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe("success");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("category_id")).toBe('["873"]');
    expect(url.searchParams.get("page_no")).toBe("2");
  });

  test("get_product_info handler passes product ids through", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT_INFO_SAMPLE)]);
    const tool = createProductInfoTool({ fetch: mock.fetch });
    const result = await tool.handler({ localeGeoId: "fr-FR", productId: '["223","224"]' });

    expect(result.total_count).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("product_id")).toBe('["223","224"]');
    expect(url.searchParams.get("locale_geo_id")).toBe("fr-FR");
  });

  test("get_ordering_info handler returns ordering attributes", async () => {
    const mock = makeFetch([jsonResponse(ORDERING_INFO_SAMPLE)]);
    const tool = createOrderingInfoTool({ fetch: mock.fetch });
    const result = await tool.handler({ productId: '["123003"]', localeGeoId: "en-US" });

    expect(result.result?.[0]?.product_id).toBe("123003");
    expect(mock.calls.length).toBe(1);
  });

  test("get_codename handler returns codename entries", async () => {
    const mock = makeFetch([jsonResponse(CODENAME_SAMPLE)]);
    const tool = createCodenameTool({ fetch: mock.fetch });
    const result = await tool.handler({ localeGeoId: "en-US" });

    expect(result.result?.[0]?.CodeNameType).toBe("CODENAME");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject unknown locale geo ids and empty values", () => {
    expect(CodenameInput.safeParse({ localeGeoId: "xx-XX" }).success).toBe(false);
    expect(CodenameInput.safeParse({}).success).toBe(false);
    expect(ProductInfoInput.safeParse({ localeGeoId: "en-US", productId: "" }).success).toBe(false);
    expect(ProductListInput.safeParse({ localeGeoId: "en-US", perPage: 0 }).success).toBe(false);
  });

  test("schemas reject unknown properties", () => {
    expect(CodenameInput.safeParse({ localeGeoId: "en-US", extra: true }).success).toBe(false);
    expect(ProductListInput.safeParse({ localeGeoId: "en-US", unexpected: "x" }).success).toBe(false);
  });

  test("tool handler rejects invalid input before calling fetch", async () => {
    const mock = makeFetch([jsonResponse(CODENAME_SAMPLE)]);
    const tool = createCodenameTool({ fetch: mock.fetch });
    const invalid = JSON.parse('{"localeGeoId":"not-a-locale"}') as CodenameInputType;

    await expect(tool.handler(invalid)).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});
