import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  PRODUCT_PACKAGES_PATH,
  PRODUCT_PACKAGE_PATH,
  ProductPackageClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ProductPackage,
  type ProductPackagesList,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "be8b2e19-7f92-4644-b808-a18283aebb01";
const PRODUCT_ID = "Microsoft.NullProvider.1.1";

const PACKAGE: ProductPackage = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/${PRODUCT_ID}`,
  name: `global/${PRODUCT_ID}`,
  type: "Microsoft.Deployment.Admin/locations/productPackages",
  properties: {
    fileContainerId: PRODUCT_ID,
    isDeployable: true,
    isUpdatable: true,
    provisioningState: "Succeeded",
  },
};

const PACKAGE_LIST: ProductPackagesList = {
  value: [PACKAGE],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${PRODUCT_PACKAGES_PATH}`,
      `DELETE ${PRODUCT_PACKAGE_PATH}`,
      `GET ${PRODUCT_PACKAGE_PATH}`,
      `PUT ${PRODUCT_PACKAGE_PATH}`,
    ]);
    expect(PRODUCT_PACKAGES_PATH).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages"
    );
    expect(PRODUCT_PACKAGE_PATH).toBe(`${PRODUCT_PACKAGES_PATH}/{productId}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ProductPackageClient", () => {
  test("productPackagesList sends subscription path and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PACKAGE_LIST));
    const client = new ProductPackageClient({ fetch });
    const result = await client.productPackagesList({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(PACKAGE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(PRODUCT_PACKAGES_PATH.replace("{subscriptionId}", SUBSCRIPTION));
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("productPackagesGet interpolates productId and honours api version override", async () => {
    const { fetch, calls } = mockFetch(() => json(PACKAGE));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.productPackagesGet({
      subscriptionId: SUBSCRIPTION,
      productId: PRODUCT_ID,
      apiVersion: "2019-02-02",
    });
    expect(result).toEqual(PACKAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${PRODUCT_PACKAGES_PATH.replace("{subscriptionId}", SUBSCRIPTION)}/${PRODUCT_ID}`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-02-02");
    await client.productPackagesGet({ subscriptionId: SUBSCRIPTION, productId: PRODUCT_ID });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("productPackagesCreate sends a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json(PACKAGE, 202));
    const client = new ProductPackageClient({ fetch, accessToken: "token-value" });
    await client.productPackagesCreate(
      { subscriptionId: SUBSCRIPTION, productId: PRODUCT_ID },
      { properties: { isDeployable: true } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { isDeployable: true } });
  });

  test("productPackagesDelete resolves on 200 and surfaces 404 as ApiError", async () => {
    const okMock = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ProductPackageClient({ fetch: okMock.fetch, maxRetries: 0 });
    await expect(
      client.productPackagesDelete({ subscriptionId: SUBSCRIPTION, productId: PRODUCT_ID })
    ).resolves.toBeUndefined();
    expect(okMock.calls[0]?.method).toBe("DELETE");

    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const failing = new ProductPackageClient({ fetch: notFound.fetch, maxRetries: 0 });
    const error = await failing
      .productPackagesDelete({ subscriptionId: SUBSCRIPTION, productId: PRODUCT_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(PACKAGE_LIST)
    );
    const client = new ProductPackageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productPackagesList({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(
      PACKAGE_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new ProductPackageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .productPackagesList({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new ProductPackageClient({ fetch, maxRetries: 3 });
    await expect(client.productPackagesGet({ subscriptionId: SUBSCRIPTION, productId: PRODUCT_ID })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ProductPackageClient({ fetch, maxRetries: 0 });
    await expect(client.productPackagesList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported protocols and unsafe path values", () => {
    const client = new ProductPackageClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/productPackages")).toThrow("Unsupported protocol");
    expect(() => new ProductPackageClient().buildPath("/locations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new ProductPackageClient().buildPath("/locations/{location}", { location: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      new ProductPackageClient().buildPath("/locations/{location}", { location: "a/b" })
    ).toThrow("Unsafe path parameter");
    expect(new ProductPackageClient().buildPath("/locations/{location}", { location: "local" })).toBe(
      "/locations/local"
    );
  });

  test("keeps protocol-relative paths on the configured origin (SSRF guard)", () => {
    const url = new ProductPackageClient().buildUrl("//evil.test/productPackages");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toBe("//evil.test/productPackages");
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(PACKAGE_LIST));
    const injected = new ProductPackageClient({
      fetch,
      headers: { "X-Trace": "bad\r\nInjected: 1" },
    });
    await expect(injected.productPackagesList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ProductPackageClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.productPackagesList({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out stalled requests through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new ProductPackageClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.productPackagesList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "timeout"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(
      [
        `GET ${PRODUCT_PACKAGES_PATH}`,
        `DELETE ${PRODUCT_PACKAGE_PATH}`,
        `GET ${PRODUCT_PACKAGE_PATH}`,
        `PUT ${PRODUCT_PACKAGE_PATH}`,
      ].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_packages_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PACKAGE_LIST));
    const tools = createMcpTools(new ProductPackageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_packages_list");
    if (!tool) {
      throw new Error("product_packages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PACKAGE_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      PRODUCT_PACKAGES_PATH.replace("{subscriptionId}", SUBSCRIPTION)
    );
  });

  test("product_packages_create and delete handlers reach the right methods", async () => {
    const { fetch, calls } = mockFetch(() => json(PACKAGE));
    const tools = createMcpTools(new ProductPackageClient({ fetch }));
    const create = tools.find((entry) => entry.name === "product_packages_create");
    const remove = tools.find((entry) => entry.name === "product_packages_delete");
    if (!create || !remove) {
      throw new Error("create/delete tools missing");
    }
    const created = await create.handler({
      subscriptionId: SUBSCRIPTION,
      productId: PRODUCT_ID,
      body: { properties: { isUpdatable: true } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const deleted = await remove.handler({ subscriptionId: SUBSCRIPTION, productId: PRODUCT_ID });
    expect(deleted.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new ProductPackageClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("product_packages_get", { subscriptionId: 5 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("product_packages_get", {
      subscriptionId: SUBSCRIPTION,
      productId: PRODUCT_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(PACKAGE));
    const server = createMcpServer(new ProductPackageClient({ fetch }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.tools).toHaveLength(MCP_TOOLS.length);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("product_packages_get", {
      subscriptionId: SUBSCRIPTION,
      productId: PRODUCT_ID,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PACKAGE));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(PACKAGE_LIST));
    const tools = createMcpTools(new ProductPackageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_packages_list");
    if (!tool) {
      throw new Error("product_packages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
