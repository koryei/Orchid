import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_ID,
  API_PAGE,
  GROUP,
  GROUP_ID,
  POLICY_PAGE,
  PRODUCT,
  PRODUCT_ID,
  PRODUCT_PAGE,
  PRODUCT_PATH,
  PRODUCT_SCOPE,
  PRODUCTS_PATH,
  SCOPE,
  SUBSCRIPTION_PAGE,
  TAG,
  TAG_ID,
  TAG_PAGE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

describe("OrchidClient", () => {
  test("listProducts hits the products path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listProducts(SCOPE);
    expect(result).toEqual(PRODUCT_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PRODUCTS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards paging and expand query parameters and omits undefined ones", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_PAGE));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.listProducts({ ...SCOPE, filter: "name eq 'x'", top: 10, skip: 5, expandGroups: true, tags: "t1" });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'x'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
    expect(params?.get("expandGroups")).toBe("true");
    expect(params?.get("tags")).toBe("t1");
    expect(params?.get("api-version")).toBe("custom-version");

    await client.listProducts(SCOPE);
    const second = calls[1]?.url.searchParams;
    expect(second?.has("$filter")).toBe(false);
    expect(second?.has("$top")).toBe(false);
    expect(second?.has("$skip")).toBe(false);
    expect(second?.has("expandGroups")).toBe(false);
  });

  test("createOrUpdateProduct sends a JSON body with If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateProduct(
      { ...PRODUCT_SCOPE, ifMatch: "*" },
      { displayName: "Test Product", state: "published" }
    );
    expect(result).toEqual(PRODUCT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_PATH);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Test Product", state: "published" },
    });
  });

  test("updateProduct uses PATCH and deleteProduct uses DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.updateProduct({ ...PRODUCT_SCOPE, ifMatch: "etag-1" }, { displayName: "Renamed" });
    await client.deleteProduct({ ...PRODUCT_SCOPE, ifMatch: "*", deleteSubscriptions: true });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("head operations return the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-42" } }));
    const client = new OrchidClient({ fetch });
    await expect(client.getProductEntityTag(PRODUCT_SCOPE)).resolves.toBe("etag-42");
    await expect(client.getProductTagEntityState({ ...PRODUCT_SCOPE, tagId: TAG_ID })).resolves.toBe("etag-42");
    await expect(client.checkProductApiExists({ ...PRODUCT_SCOPE, apiId: API_ID })).resolves.toBe("etag-42");
    await expect(client.getProductPolicyEntityTag(PRODUCT_SCOPE)).resolves.toBe("etag-42");
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "HEAD", "HEAD", "HEAD"]);
    expect(calls[1]?.url.pathname).toBe(`${PRODUCT_PATH}/tags/${TAG_ID}`);
    expect(calls[3]?.url.pathname).toBe(`${PRODUCT_PATH}/policies/policy`);
  });

  test("product api, group, policy, subscription and tag endpoints build correct paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/policies")) return json(POLICY_PAGE);
      if (url.pathname.endsWith("/subscriptions")) return json(SUBSCRIPTION_PAGE);
      if (url.pathname.endsWith("/groups")) return json({ value: [GROUP] });
      if (url.pathname.endsWith("/tags")) return json(TAG_PAGE);
      if (url.pathname.endsWith("/apis")) return json(API_PAGE);
      return json(TAG);
    });
    const client = new OrchidClient({ fetch });
    const apis = await client.listProductApis(PRODUCT_SCOPE);
    const groups = await client.listProductGroups(PRODUCT_SCOPE);
    const policies = await client.listProductPolicies(PRODUCT_SCOPE);
    const subs = await client.listProductSubscriptions(PRODUCT_SCOPE);
    const tags = await client.listProductTags(PRODUCT_SCOPE);
    await client.assignTagToProduct({ ...PRODUCT_SCOPE, tagId: TAG_ID });
    await client.addGroupToProduct({ ...PRODUCT_SCOPE, groupId: GROUP_ID });
    await client.addApiToProduct({ ...PRODUCT_SCOPE, apiId: API_ID });
    await client.detachTagFromProduct({ ...PRODUCT_SCOPE, tagId: TAG_ID });
    await client.deleteProductGroup({ ...PRODUCT_SCOPE, groupId: GROUP_ID });
    await client.deleteProductApi({ ...PRODUCT_SCOPE, apiId: API_ID });
    await client.checkProductGroupExists({ ...PRODUCT_SCOPE, groupId: GROUP_ID });
    await client.getProductTag({ ...PRODUCT_SCOPE, tagId: TAG_ID });

    expect(apis).toEqual(API_PAGE);
    expect(groups.value?.[0]).toEqual(GROUP);
    expect(policies).toEqual(POLICY_PAGE);
    expect(subs).toEqual(SUBSCRIPTION_PAGE);
    expect(tags).toEqual(TAG_PAGE);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PRODUCT_PATH}/apis`,
      `GET ${PRODUCT_PATH}/groups`,
      `GET ${PRODUCT_PATH}/policies`,
      `GET ${PRODUCT_PATH}/subscriptions`,
      `GET ${PRODUCT_PATH}/tags`,
      `PUT ${PRODUCT_PATH}/tags/${TAG_ID}`,
      `PUT ${PRODUCT_PATH}/groups/${GROUP_ID}`,
      `PUT ${PRODUCT_PATH}/apis/${API_ID}`,
      `DELETE ${PRODUCT_PATH}/tags/${TAG_ID}`,
      `DELETE ${PRODUCT_PATH}/groups/${GROUP_ID}`,
      `DELETE ${PRODUCT_PATH}/apis/${API_ID}`,
      `HEAD ${PRODUCT_PATH}/groups/${GROUP_ID}`,
      `GET ${PRODUCT_PATH}/tags/${TAG_ID}`,
    ]);
  });

  test("product policy operations default policyId to policy", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_PAGE.value?.[0] ?? {}));
    const client = new OrchidClient({ fetch });
    await client.getProductPolicy(PRODUCT_SCOPE);
    await client.createOrUpdateProductPolicy(PRODUCT_SCOPE, { value: "<policies />" });
    await client.deleteProductPolicy({ ...PRODUCT_SCOPE, ifMatch: "*" });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PRODUCT_PATH}/policies/policy`,
      `PUT ${PRODUCT_PATH}/policies/policy`,
      `DELETE ${PRODUCT_PATH}/policies/policy`,
    ]);
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getProduct(PRODUCT_SCOPE);
    await client.getProduct(PRODUCT_SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 honouring Retry-After, then 503 exhaustion surfaces ApiError", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PRODUCT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProduct(PRODUCT_SCOPE)).resolves.toEqual(PRODUCT);
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const errorClient = new OrchidClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await errorClient.getProduct(PRODUCT_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.getProduct(PRODUCT_SCOPE)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const badClient = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(badClient.getProduct(PRODUCT_SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in header values, unsafe path params and forwards caller aborts", async () => {
    const { fetch } = mockFetch(() => json(PRODUCT));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getProduct(PRODUCT_SCOPE)).rejects.toThrow("Invalid CRLF sequence");

    const safeClient = new OrchidClient({ fetch });
    await expect(safeClient.getProduct({ ...PRODUCT_SCOPE, productId: "../escape" })).rejects.toThrow(
      "Unsafe path parameter"
    );

    const controller = new AbortController();
    const abortingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortClient = new OrchidClient({ fetch: abortingFetch, maxRetries: 0 });
    await expect(abortClient.getProduct(PRODUCT_SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_get handler executes the SDK call with validated input", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_get");
    if (!tool) {
      throw new Error("product_get tool missing");
    }
    const result = await tool.handler(PRODUCT_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRODUCT));
    expect(calls[0]?.url.pathname).toBe(PRODUCT_PATH);
  });

  test("product_list_by_service forwards paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_list_by_service", { ...SCOPE, top: 5, skip: 2 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("2");
  });

  test("product_create_or_update and tag_assign_to_product handlers reach the wire", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("product_create_or_update", {
      ...PRODUCT_SCOPE,
      body: { displayName: "MCP Product" },
    });
    expect(created.isError).toBeUndefined();
    const tagged = await server.callTool("tag_assign_to_product", { ...PRODUCT_SCOPE, tagId: TAG_ID });
    expect(tagged.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `PUT ${PRODUCT_PATH}`,
      `PUT ${PRODUCT_PATH}/tags/${TAG_ID}`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "MCP Product" } });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("product_get", { ...SCOPE, productId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_get", PRODUCT_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(TAG)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-35"
    );
    expect(PRODUCT.name).toBe(PRODUCT_ID);
  });
});
