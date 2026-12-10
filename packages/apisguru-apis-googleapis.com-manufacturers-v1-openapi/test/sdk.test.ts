import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const CERT_NAME = "accounts/1/languages/en/productCertifications/abc";
const PRODUCT_NAME = "US:en:sku-1";
const ENCODED_PRODUCT_NAME = "US%3Aen%3Asku-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/productCertifications",
      "GET /v1/{parent}/products",
      "DELETE /v1/{parent}/products/{name}",
      "GET /v1/{parent}/products/{name}",
      "PUT /v1/{parent}/products/{name}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("manufacturers."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listProducts expands repeated include params and encodes the parent", async () => {
    const { fetch, calls } = mockFetch(() => json({ products: [{ name: PRODUCT_NAME }] }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listProducts({
      parent: "accounts/123",
      include: ["ATTRIBUTES", "ISSUES"],
      pageSize: 5,
    });
    expect(result.products?.[0]?.name).toBe(PRODUCT_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/accounts/123/products");
    expect(url.searchParams.getAll("include")).toEqual(["ATTRIBUTES", "ISSUES"]);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getProduct keeps slashes but percent-encodes the product name segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PRODUCT_NAME, productId: "sku-1" }));
    const client = new OrchidClient({ fetch });
    const product = await client.getProduct({ parent: "accounts/7", name: PRODUCT_NAME });
    expect(product.productId).toBe("sku-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/accounts/7/products/${ENCODED_PRODUCT_NAME}`);
    expect(url.pathname.split("/").length).toBe(6);
    expect(url.pathname.includes("/accounts/7/")).toBe(true);
  });

  test("updateProduct PUTs a JSON attributes body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.updateProduct({
      parent: "accounts/9",
      name: PRODUCT_NAME,
      body: { brand: "Acme", title: "Widget" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ brand: "Acme", title: "Widget" });
  });

  test("patchProductCertification PATCHes with the updateMask query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CERT_NAME, brand: "Acme" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.patchProductCertification({
      name: CERT_NAME,
      updateMask: "*",
      body: { brand: "Acme", title: "Widget" },
    });
    expect(updated.brand).toBe("Acme");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe(`/v1/${CERT_NAME}`);
    expect(url.searchParams.get("updateMask")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ brand: "Acme", title: "Widget" });
  });

  test("deleteProduct and deleteProductCertification issue DELETE requests", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteProduct({ parent: "accounts/2", name: PRODUCT_NAME });
    await client.deleteProductCertification({ name: CERT_NAME });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/v1/accounts/2/products/${ENCODED_PRODUCT_NAME}`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${CERT_NAME}`);
  });

  test("listProductCertifications forwards paging and common query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ productCertifications: [{ brand: "Acme" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listProductCertifications({
      parent: "accounts/3/languages/en",
      pageSize: 10,
      pageToken: "tok",
      alt: "json",
      prettyPrint: true,
    });
    expect(result.productCertifications).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/accounts/3/languages/en/productCertifications");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: CERT_NAME })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProductCertification({ name: CERT_NAME })).resolves.toEqual({
      name: CERT_NAME,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProducts({ parent: "accounts/1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listProductCertifications({ parent: "accounts/1" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listProducts({ parent: "accounts/1" })).rejects.toThrow(
      "Malformed JSON response"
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
    await expect(
      client.getProductCertification({ name: CERT_NAME }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("buildUrl rejects non-http protocols and keeps the documented origin", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/v1/accounts")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    const url = client.buildUrl("/v1/accounts/1/products");
    expect(url.origin).toBe("https://manufacturers.googleapis.com");
    expect(url.pathname).toBe("/v1/accounts/1/products");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nB: c" }, maxRetries: 0 });
    await expect(client.listProducts({ parent: "accounts/1" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation with handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_products handler executes the SDK call and serializes JSON", async () => {
    const { fetch } = mockFetch(() => json({ products: [{ name: PRODUCT_NAME }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_products");
    if (!tool) {
      throw new Error("list_products tool missing");
    }
    const result = await tool.handler({ parent: "accounts/1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ products: [{ name: PRODUCT_NAME }] }));
  });

  test("get_product handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_product", { parent: "accounts/1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_product", {
      parent: "accounts/1",
      name: PRODUCT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
