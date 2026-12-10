import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EanSearchClient,
  SDK_ENDPOINTS,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /barcode-image",
      "GET /barcode-lookup",
      "GET /barcode-prefix-search",
      "GET /category-search",
      "GET /issuing-country",
      "GET /product-search",
      "GET /verify-checksum",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("EanSearchClient", () => {
  test("barcodeLookup sends op, ean, language and token", async () => {
    const payload = [{ ean: "4000000000000", name: "Test", issuingCountry: "DE" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new EanSearchClient({ fetch, apiKey: "secret-token" });
    const products = await client.barcodeLookup({ ean: 4000000000000, language: 1 });
    expect(products).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.ean-search.org");
    expect(url.pathname).toBe("/barcode-lookup");
    expect(url.searchParams.get("op")).toBe("barcode-lookup");
    expect(url.searchParams.get("ean")).toBe("4000000000000");
    expect(url.searchParams.get("language")).toBe("1");
    expect(url.searchParams.get("token")).toBe("secret-token");
  });

  test("barcodePrefixSearch forwards prefix and page", async () => {
    const { fetch, calls } = mockFetch(() => json([{ ean: "4000000000001", name: "P", issuingCountry: "DE" }]));
    const client = createClient({ fetch });
    await client.barcodePrefixSearch({ prefix: "4000", page: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/barcode-prefix-search");
    expect(url.searchParams.get("op")).toBe("barcode-prefix-search");
    expect(url.searchParams.get("prefix")).toBe("4000");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("token")).toBe(false);
  });

  test("barcodeImage returns base64 PNG payloads", async () => {
    const payload = [{ ean: "4000000000000", barcode: "iVBORw0KGgo=" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new EanSearchClient({ fetch });
    const images = await client.barcodeImage({ ean: 4000000000000, width: 120, height: 60 });
    expect(images[0]?.barcode).toBe("iVBORw0KGgo=");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("width")).toBe("120");
    expect(url.searchParams.get("height")).toBe("60");
  });

  test("issuingCountry and verifyChecksum hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/issuing-country"
        ? json([{ ean: "4000000000000", issuingCountry: "DE" }])
        : json([{ ean: "4000000000000", valid: "1" }])
    );
    const client = new EanSearchClient({ fetch });
    const country = await client.issuingCountry({ ean: 4000000000000 });
    const checksum = await client.verifyChecksum({ ean: 4000000000000, format: "xml" });
    expect(country[0]?.issuingCountry).toBe("DE");
    expect(checksum[0]?.valid).toBe("1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/issuing-country");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/verify-checksum");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("format")).toBe("xml");
  });

  test("categorySearch and productSearch forward their filters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new EanSearchClient({ fetch });
    await client.categorySearch({ category: 7, name: "coffee", language: 99 });
    await client.productSearch({ name: "coffee", page: 1 });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/category-search");
    expect(first.searchParams.get("category")).toBe("7");
    expect(first.searchParams.get("name")).toBe("coffee");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/product-search");
    expect(second.searchParams.get("page")).toBe("1");
  });

  test("returns raw text for xml output", async () => {
    const { fetch } = mockFetch(() => new Response("<products/>", { status: 200 }));
    const client = new EanSearchClient({ fetch });
    const result = await client.productSearch({ name: "coffee", format: "xml" });
    expect(result as unknown as string).toBe("<products/>");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new EanSearchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productSearch({ name: "coffee" })).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new EanSearchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.issuingCountry({ ean: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 unauthorized responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new EanSearchClient({ fetch, maxRetries: 3 });
    await expect(client.barcodeLookup({ ean: 1 })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new EanSearchClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.verifyChecksum({ ean: 1 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new EanSearchClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/product-search")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new EanSearchClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.productSearch({ name: "x" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /barcode-image",
      "GET /barcode-lookup",
      "GET /barcode-prefix-search",
      "GET /category-search",
      "GET /issuing-country",
      "GET /product-search",
      "GET /verify-checksum",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("barcode_lookup tool executes the SDK call", async () => {
    const payload = [{ ean: "4000000000000", name: "Test", issuingCountry: "DE" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new EanSearchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "barcode_lookup");
    if (!tool) {
      throw new Error("barcode_lookup tool missing");
    }
    const result = await tool.handler({ ean: 4000000000000 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("ean")).toBe("4000000000000");
  });

  test("barcode_prefix_search validates input and forwards prefix", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new EanSearchClient({ fetch }));
    const invalid = await server.callTool("barcode_prefix_search", { prefix: "40" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("barcode_prefix_search", { prefix: "4000", page: 3 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("prefix")).toBe("4000");
    expect(url.searchParams.get("page")).toBe("3");
  });

  test("product_search reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new EanSearchClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("product_search", { name: "coffee" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new EanSearchClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
