import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  PRODUCT_PATH_TEMPLATE,
  PRODUCTS_PATH_TEMPLATE,
  SDK_ENDPOINTS,
  createClient,
  type DownloadedProductResource,
  type FetchLike,
  type ProductResource,
  type ProductResourcesPage,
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

const PRODUCT: ProductResource = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.AzureBridge.Admin/activations/default/products/Canonical.UbuntuServer1710-ARM.1.0.6",
  location: "local",
  name: "default/Canonical.UbuntuServer1710-ARM.1.0.6",
  type: "Microsoft.AzureBridge.Admin/activations/products",
  properties: {
    billingPartNumber: "",
    description: "Ubuntu Server 17.10",
    displayName: "Ubuntu Server 17.10",
    galleryItemIdentity: "Canonical.UbuntuServer1710-ARM.1.0.6",
    offer: "UbuntuServer",
    offerVersion: "1.0.6",
    payloadLength: 32212288186,
    productKind: "VirtualMachine",
    productProperties: { version: "17.10.201801090" },
    provisioningState: "Downloading",
    publisherDisplayName: "Canonical",
    publisherIdentifier: "Canonical",
    sku: "17.10",
  },
};

const PAGE: ProductResourcesPage = { value: [PRODUCT], nextLink: undefined };

const PARAMS = {
  subscriptionId: "sub",
  resourceGroup: "azurestack",
  activationName: "default",
  productName: "Canonical.UbuntuServer1710-ARM.1.0.6",
};

const ITEM_PATHNAME =
  "/subscriptions/sub/resourcegroups/azurestack/providers/Microsoft.AzureBridge.Admin/activations/default/products/Canonical.UbuntuServer1710-ARM.1.0.6";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      `GET ${PRODUCTS_PATH_TEMPLATE}`,
      `GET ${PRODUCT_PATH_TEMPLATE}`,
      `POST ${PRODUCT_PATH_TEMPLATE}/download`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("productsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.productsList({
      subscriptionId: "sub",
      resourceGroup: "rg name",
      activationName: "default",
    });
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg%20name/providers/Microsoft.AzureBridge.Admin/activations/default/products"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("productsList follows nextLink and forwards $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = createClient({ fetch });
    await client.productsList({
      subscriptionId: "sub",
      resourceGroup: "rg",
      activationName: "default",
      nextLink: "https://adminmanagement.local.azurestack.external/subscriptions/sub/next?page=2",
      filter: "name eq 'default'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub/next");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("name eq 'default'");
  });

  test("productsGet uses GET on the item path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.productsGet(PARAMS);
    expect(result).toEqual(PRODUCT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATHNAME);
  });

  test("productsDownload issues POST on the download path", async () => {
    const downloaded: DownloadedProductResource = {
      ...PRODUCT,
      properties: { ...PRODUCT.properties, provisioningState: "Downloading" },
    };
    const { fetch, calls } = mockFetch(() => json(downloaded, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.productsDownload(PARAMS);
    expect(result.properties?.provisioningState).toBe("Downloading");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ITEM_PATHNAME}/download`);
    expect(url.searchParams.get("api-version")).toBe("2016-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PRODUCT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productsGet(PARAMS)).resolves.toEqual(PRODUCT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .productsList({ subscriptionId: "s", resourceGroup: "rg", activationName: "default" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.productsGet(PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.productsGet(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.productsGet({ ...PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
    expect(() => client.productsGet({ ...PARAMS, productName: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.productsList({ subscriptionId: "sub", resourceGroup: "rg", activationName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects off-origin URLs and unsupported base protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://evil.test/products")).toThrow("URL origin mismatch");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/products")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.productsGet(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.productsGet(PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${PRODUCTS_PATH_TEMPLATE}`,
      `GET ${PRODUCT_PATH_TEMPLATE}`,
      `POST ${PRODUCT_PATH_TEMPLATE}/download`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("products_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "products_list");
    if (!tool) {
      throw new Error("products_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroup: "rg",
      activationName: "default",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE));
    expect(calls[0]?.method).toBe("GET");
  });

  test("products_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("products_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("products_get", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("products_download posts and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT, 202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("products_download", PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PRODUCT));
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
