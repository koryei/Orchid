import { describe, expect, test } from "bun:test";
import { ApiError, GoUpcClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createMcpServer, createTools, findTool, getProductInfoInput } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
  body: string | null;
}

const PRODUCT = {
  barcodeUrl: "https://go-upc.com/barcode/829576019311",
  codeType: "UPC",
  product: {
    name: "Blue Sage Tonka Texturizing Fiber",
    brand: "Goodfellow and Co",
    category: "Hair Care",
    description: "Gives you an easy way to achieve the hairstyle you love.",
    ean: 829576019311,
    upc: 829576019311,
    imageUrl: "http://go-upc.s3.amazonaws.com/images/54066938.jpeg",
    region: "USA or Canada",
    specs: [
      ["Item Form", "Clay"],
      ["Liquid Volume", "4 Fluid Ounces"],
    ],
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      accept: headers.get("Accept"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/code/{code}");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getProductInfo");
  });

  test("MCP_TOOLS covers the same operation with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/code/{code}");
    expect(tool?.operationId).toBe("getProductInfo");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description ?? "").length).toBeGreaterThan(0);
    expect(findTool("get_product_info")?.path).toBe("/code/{code}");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("GoUpcClient", () => {
  test("getProductInfo requests the code path and sends the API key as a query parameter", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.getProductInfo({ code: "829576019311" });

    expect(result.product?.name).toBe("Blue Sage Tonka Texturizing Fiber");
    expect(result.codeType).toBe("UPC");
    expect(result.product?.specs?.length).toBe(2);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("application/json");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://go-upc.com");
    expect(url.pathname).toBe("/api/v1/code/829576019311");
    expect(url.searchParams.get("key")).toBe("secret-key");
  });

  test("a per-call key overrides the client key and a custom base URL is honored", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const client = new GoUpcClient({ fetch: mock.fetch, apiKey: "client-key", baseUrl: "https://example.test/api" });
    await client.getProductInfo({ code: "9780262033848", key: "call-key" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/code/9780262033848");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("omits the key parameter when no API key is configured", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getProductInfo({ code: "123456" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("key")).toBe(false);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(PRODUCT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getProductInfo({ code: "829576019311" });

    expect(result.barcodeUrl).toBe("https://go-upc.com/barcode/829576019311");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(PRODUCT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getProductInfo({ code: "829576019311" });

    expect(result.product?.upc).toBe(829576019311);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError carrying the spec error body on 404 without retrying", async () => {
    const errorBody = { code: "329576019311", codeType: null, error: "The provided code is not in a recognized format." };
    const mock = makeFetch([jsonResponse(errorBody, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    let caught: unknown;
    try {
      await client.getProductInfo({ code: "329576019311" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: string }).error).toBe(
      "The provided code is not in a recognized format."
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getProductInfo({ code: "829576019311" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.getProductInfo({ code: "829576019311" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects path traversal in the code segment", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getProductInfo({ code: "../admin" })).rejects.toThrow("path traversal");
    await expect(client.getProductInfo({ code: "" })).rejects.toThrow("must not be empty");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getProductInfo({ code: "829576019311" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("the tool handler validates input and calls the SDK method", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const server = createMcpServer({ fetch: mock.fetch, apiKey: "k" });
    const result = (await server.callTool("get_product_info", { code: "829576019311" })) as typeof PRODUCT;

    expect(result.product?.brand).toBe("Goodfellow and Co");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(`${mock.calls[0]?.method} ${url.pathname}`).toBe("GET /api/v1/code/829576019311");
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const tools = createTools(new GoUpcClient({ fetch: mock.fetch }));
    const tool = tools[0];
    expect(tool).toBeDefined();

    await expect(tool?.handler({ code: "abc" })).rejects.toThrow();
    await expect(tool?.handler({})).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(PRODUCT)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("the code schema requires a digit-only barcode and rejects unknown properties", () => {
    expect(getProductInfoInput.safeParse({ code: "829576019311" }).success).toBe(true);
    expect(getProductInfoInput.safeParse({ code: "829576019311", extra: true }).success).toBe(false);
    expect(getProductInfoInput.safeParse({ code: "12-34" }).success).toBe(false);
    expect(getProductInfoInput.safeParse({ code: "12345" }).success).toBe(false);
  });
});
