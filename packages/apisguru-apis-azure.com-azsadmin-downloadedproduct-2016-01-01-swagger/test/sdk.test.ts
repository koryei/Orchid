import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DownloadedProduct,
  type DownloadedProductResourcesPage,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/downloadedProducts";
const ITEM_TEMPLATE = `${LIST_TEMPLATE}/{productName}`;
const LIST_PATH =
  "/subscriptions/sub-1/resourcegroups/azurestack/providers/Microsoft.AzureBridge.Admin/activations/default/downloadedProducts";
const ITEM_PATH = `${LIST_PATH}/Canonical.UbuntuServer1710-ARM.1.0.6`;

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroup: "azurestack",
  activationName: "default",
};

const PAGE_BODY: DownloadedProductResourcesPage = {
  value: [
    {
      id: ITEM_PATH,
      name: "default/Canonical.UbuntuServer1710-ARM.1.0.6",
      properties: { provisioningState: "Downloading", productKind: "VirtualMachine" },
    },
  ],
  nextLink: `https://adminmanagement.local.azurestack.external${LIST_PATH}?page=2`,
};

const PRODUCT_BODY: DownloadedProduct = {
  id: ITEM_PATH,
  name: "default/Canonical.UbuntuServer1710-ARM.1.0.6",
  properties: {
    displayName: "Ubuntu Server 17.10",
    offer: "UbuntuServer",
    provisioningState: "Succeeded",
  },
  type: "Microsoft.AzureBridge.Admin/activations/downloadedProducts",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${LIST_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("downloadedProductsList hits the list path with api-version and Authorization", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE_BODY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.downloadedProductsList(SCOPE);
    expect(result).toEqual(PAGE_BODY);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("downloadedProductsGet expands productName and honours api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_BODY));
    const client = createClient({ fetch });
    const result = await client.downloadedProductsGet({
      ...SCOPE,
      productName: "Canonical.UbuntuServer1710-ARM.1.0.6",
      apiVersion: "2019-08-08",
    });
    expect(result).toEqual(PRODUCT_BODY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-08-08");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("downloadedProductsDelete issues DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.downloadedProductsDelete({
      ...SCOPE,
      productName: "Canonical.UbuntuServer1710-ARM.1.0.6",
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("downloadedProductsCreate sends the product envelope as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_BODY, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.downloadedProductsCreate({
      ...SCOPE,
      productName: "Canonical.UbuntuServer1710-ARM.1.0.6",
      body: PRODUCT_BODY,
    });
    expect(result).toEqual(PRODUCT_BODY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(PRODUCT_BODY));
  });

  test("supports a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.downloadedProductsList(SCOPE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(LIST_PATH);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PAGE_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.downloadedProductsList(SCOPE)).resolves.toEqual(PAGE_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .downloadedProductsGet({ ...SCOPE, productName: "p" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.downloadedProductsList(SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.downloadedProductsList(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.downloadedProductsList(SCOPE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "s" })
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.downloadedProductsList(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal attempts in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../../admin" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "%2e%2e%2fadmin" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${LIST_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("downloaded_products_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE_BODY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "downloaded_products_list");
    if (!tool) {
      throw new Error("downloaded_products_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE_BODY));
    expect(calls).toHaveLength(1);
  });

  test("downloaded_products_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_BODY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("downloaded_products_get", {
      ...SCOPE,
      productName: "Canonical.UbuntuServer1710-ARM.1.0.6",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRODUCT_BODY));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("downloaded_products_delete handler issues a DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("downloaded_products_delete", {
      ...SCOPE,
      productName: "Canonical.UbuntuServer1710-ARM.1.0.6",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("downloaded_products_create handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_BODY, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("downloaded_products_create", {
      ...SCOPE,
      productName: "Canonical.UbuntuServer1710-ARM.1.0.6",
      body: PRODUCT_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(PRODUCT_BODY));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("downloaded_products_list", {
      apiVersion: "not-a-date",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("downloaded_products_list", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
