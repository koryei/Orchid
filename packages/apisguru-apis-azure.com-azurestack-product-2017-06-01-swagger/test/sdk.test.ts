import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  PRODUCT_PATH_TEMPLATE,
  PRODUCTS_PATH_TEMPLATE,
  SDK_ENDPOINTS,
  createClient,
  type ExtendedProduct,
  type FetchLike,
  type Product,
  type ProductList,
  type ProductLog,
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

const PRODUCT: Product = {
  etag: "W/\"etag\"",
  id: "/subscriptions/sub/resourceGroups/azurestack/providers/Microsoft.AzureStack/registrations/testregistration/products/dummysharepoint",
  name: "testregistration/dummysharepoint",
  type: "Microsoft.AzureStack/registrations/products",
  properties: {
    compatibility: { description: "", isCompatible: true, issues: [], message: "" },
    displayName: "Display name for dummy SharePoint",
    galleryItemIdentity: "Microsoft.SharePointServer2013Trial-ARM.1.0.3",
    iconUris: { medium: "https://extensions.azureedge.net/dummysharepoint/icons/Medium.png" },
    offer: "Dummy offer",
    offerVersion: "FakeProduct: offer version",
    payloadLength: 4682158,
    productKind: "virtualMachine",
    productProperties: { version: "1.0.1" },
    publisherDisplayName: "Publisher display name for dummy SharePoint",
    publisherIdentifier: "Katal",
    sku: "Dummy sku",
  },
};

const PAGE: ProductList = {
  value: [PRODUCT],
  nextLink: "https://management.azure.com/next?page=2",
};

const COLLECTION_PATHNAME =
  "/subscriptions/sub/resourceGroups/azurestack/providers/Microsoft.AzureStack/registrations/testregistration/products";

const ITEM_PATHNAME = `${COLLECTION_PATHNAME}/dummysharepoint`;

const DETAILS: ExtendedProduct = {
  galleryPackageBlobSasUri: "https://blob.example/package.azpkg?sig=abc",
  productKind: "virtualMachineExtension",
  properties: { computeRole: "IaaS", version: "1.4.7", vmOsType: "Linux" },
};

const LOG: ProductLog = {
  id: "log-1",
  operation: "Download",
  productId: "dummyProduct-1.1",
  registrationName: "TestCIRegistration007",
  resourceGroupName: "AzureStack007",
  status: "Failed",
  subscriptionId: "64D0A64B4F694EB4B0ED92BC34D98082",
};

const PARAMS = {
  subscriptionId: "sub",
  resourceGroup: "azurestack",
  registrationName: "testregistration",
  productName: "dummysharepoint",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      `GET ${PRODUCTS_PATH_TEMPLATE}`,
      `POST ${PRODUCTS_PATH_TEMPLATE}/_all/GetProducts`,
      `GET ${PRODUCT_PATH_TEMPLATE}`,
      `POST ${PRODUCT_PATH_TEMPLATE}/GetProduct`,
      `POST ${PRODUCT_PATH_TEMPLATE}/listDetails`,
      `POST ${PRODUCT_PATH_TEMPLATE}/uploadProductLog`,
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
      registrationName: "testregistration",
    });
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20name/providers/Microsoft.AzureStack/registrations/testregistration/products"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("productsGetProducts posts the device configuration body", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = createClient({ fetch });
    await client.productsGetProducts({
      ...PARAMS,
      body: { deviceVersion: "1.2.3", identitySystem: "AzureAD" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${COLLECTION_PATHNAME}/_all/GetProducts`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      deviceVersion: "1.2.3",
      identitySystem: "AzureAD",
    });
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

  test("productsGetProduct posts to the GetProduct path", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT));
    const client = new OrchidClient({ fetch });
    const result = await client.productsGetProduct({ ...PARAMS, body: { identitySystem: "ADFS" } });
    expect(result).toEqual(PRODUCT);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ITEM_PATHNAME}/GetProduct`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ identitySystem: "ADFS" });
  });

  test("productsListDetails returns extended properties", async () => {
    const { fetch, calls } = mockFetch(() => json(DETAILS));
    const client = new OrchidClient({ fetch });
    const result = await client.productsListDetails(PARAMS);
    expect(result.productKind).toBe("virtualMachineExtension");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ITEM_PATHNAME}/listDetails`);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
  });

  test("productsUploadLog posts the log update", async () => {
    const { fetch, calls } = mockFetch(() => json(LOG));
    const client = new OrchidClient({ fetch });
    const result = await client.productsUploadLog({
      ...PARAMS,
      body: { operation: "Download", status: "Failed", error: "boom", details: "more" },
    });
    expect(result.status).toBe("Failed");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ITEM_PATHNAME}/uploadProductLog`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      operation: "Download",
      status: "Failed",
      error: "boom",
      details: "more",
    });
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
    const error = await client.productsList(PARAMS).catch((err: unknown) => err);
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
    await expect(client.productsListDetails(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.productsGet({ ...PARAMS, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.productsGet({ ...PARAMS, productName: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.productsList({ subscriptionId: "sub", resourceGroup: "rg", registrationName: "" })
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
    await expect(client.productsGet(PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${PRODUCTS_PATH_TEMPLATE}`,
      `POST ${PRODUCTS_PATH_TEMPLATE}/_all/GetProducts`,
      `GET ${PRODUCT_PATH_TEMPLATE}`,
      `POST ${PRODUCT_PATH_TEMPLATE}/GetProduct`,
      `POST ${PRODUCT_PATH_TEMPLATE}/listDetails`,
      `POST ${PRODUCT_PATH_TEMPLATE}/uploadProductLog`,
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
      registrationName: "testregistration",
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

  test("runs every POST tool handler against the mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const registration = {
      subscriptionId: "sub",
      resourceGroup: "rg",
      registrationName: "testregistration",
    };
    const item = { ...registration, productName: "dummysharepoint" };
    const invocations: readonly (readonly [string, unknown])[] = [
      ["products_get_products", { ...registration, body: { identitySystem: "AzureAD" } }],
      ["products_get_product", { ...item, body: { deviceVersion: "2.0" } }],
      ["products_list_details", item],
      ["products_upload_log", { ...item, body: { operation: "Download", status: "Failed" } }],
    ];
    for (const [name, input] of invocations) {
      const result = await server.callTool(name, input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify({ ok: true }));
    }
    expect(calls).toHaveLength(4);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    const bodies = calls.map((call) => JSON.parse(call.body ?? "{}") as unknown);
    expect(bodies).toEqual([
      { identitySystem: "AzureAD" },
      { deviceVersion: "2.0" },
      {},
      { operation: "Download", status: "Failed" },
    ]);
  });

  test("unknown tools error and listTools returns the catalogue", async () => {
    const { fetch } = mockFetch(() => json(PRODUCT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toContain("azurestack-product");
    expect(server.version).toBe("0.0.1");
  });
});
