import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly pathname: string;
  readonly search: URLSearchParams;
  readonly headers: Headers;
  readonly body: string | null;
}

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const RESOURCE_GROUP = "rg1";
const SERVICE_NAME = "apimService1";
const PRODUCT_ID = "testproduct";
const API_ID = "echo-api";
const GROUP_ID = "templateGroup";
const TAG_ID = "tagId1";

const SERVICE_PREFIX = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
const PRODUCTS_PATH = `${SERVICE_PREFIX}/products`;
const PRODUCT_PATH = `${PRODUCTS_PATH}/${PRODUCT_ID}`;

const SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;
const PRODUCT_SCOPE = { ...SCOPE, productId: PRODUCT_ID } as const;

const PRODUCT = {
  id: PRODUCT_PATH,
  name: PRODUCT_ID,
  properties: { displayName: "Test Product", state: "published", description: "Test product" },
  type: "Microsoft.ApiManagement/service/products",
};

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const headers = new Headers(request.headers);
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers,
        body: null,
      });
      const path = url.pathname;

      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-42" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (request.method === "PUT" || request.method === "PATCH") {
        return jsonResponse(PRODUCT, 201);
      }
      if (path.endsWith("/fail")) {
        return jsonResponse({ error: { code: "NotFound" } }, 404);
      }
      if (path.endsWith("/retry-once")) {
        return jsonResponse(PRODUCT);
      }
      if (path.endsWith("/policies")) {
        return jsonResponse({ value: [{ name: "policy", properties: { value: "<policies />" } }] });
      }
      if (path.endsWith("/subscriptions")) {
        return jsonResponse({ value: [{ name: "sub-1", properties: { state: "active", scope: PRODUCT_PATH } }] });
      }
      if (path.endsWith("/groups")) {
        return jsonResponse({ value: [{ name: GROUP_ID, properties: { displayName: "Template Group" } }] });
      }
      if (path.endsWith("/tags")) {
        return jsonResponse({ value: [{ name: TAG_ID, properties: { displayName: "tag1" } }] });
      }
      if (path.endsWith("/apis")) {
        return jsonResponse({ value: [{ name: API_ID, properties: { displayName: "Echo API", path: "echo" } }] });
      }
      if (path.endsWith("/wikis")) {
        return jsonResponse({ value: [{ name: "default", properties: { documents: [] } }] });
      }
      if (path.endsWith("/apiLinks")) {
        return jsonResponse({ value: [{ name: "link-1", properties: { apiId: API_ID } }] });
      }
      if (path.endsWith("/groupLinks")) {
        return jsonResponse({ value: [{ name: "link-1", properties: { groupId: GROUP_ID } }] });
      }
      if (path === PRODUCTS_PATH) {
        return jsonResponse({ value: [PRODUCT] });
      }
      return jsonResponse(PRODUCT);
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function newClient(overrides: { accessToken?: string; maxRetries?: number; headers?: Record<string, string> } = {}) {
  return new OrchidClient({ baseUrl, baseDelayMs: 1, timeoutMs: 2_000, ...overrides });
}

describe("OrchidClient", () => {
  test("listProducts hits the products path with api-version, auth and accept headers", async () => {
    calls.length = 0;
    const client = newClient({ accessToken: "token-123" });
    const page = await client.listProducts(SCOPE);
    expect(page.value?.[0]?.name).toBe(PRODUCT_ID);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.pathname).toBe(PRODUCTS_PATH);
    expect(calls[0]?.search.get("api-version")).toBe("2023-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards paging query parameters and omits undefined ones", async () => {
    calls.length = 0;
    const client = createClient({ baseUrl, apiVersion: "custom-version" });
    await client.listProducts({ ...SCOPE, filter: "name eq 'x'", top: 10, skip: 5, expandGroups: true, tags: "t1" });
    const params = calls[0]?.search;
    expect(params?.get("$filter")).toBe("name eq 'x'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
    expect(params?.get("expandGroups")).toBe("true");
    expect(params?.get("tags")).toBe("t1");
    expect(params?.get("api-version")).toBe("custom-version");

    await client.listProducts(SCOPE);
    const second = calls[1]?.search;
    expect(second?.has("$filter")).toBe(false);
    expect(second?.has("$top")).toBe(false);
    expect(second?.has("$skip")).toBe(false);
  });

  test("createOrUpdateProduct sends a JSON body with If-Match and updateProduct uses PATCH", async () => {
    calls.length = 0;
    const client = newClient();
    const created = await client.createOrUpdateProduct(
      { ...PRODUCT_SCOPE, ifMatch: "*" },
      { displayName: "Test Product", state: "published" }
    );
    expect(created.name).toBe(PRODUCT_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.pathname).toBe(PRODUCT_PATH);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");

    await client.updateProduct({ ...PRODUCT_SCOPE, ifMatch: "etag-1" }, { displayName: "Renamed" });
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("head operations return ETag and delete operations resolve void", async () => {
    calls.length = 0;
    const client = newClient();
    await expect(client.getProductEntityTag(PRODUCT_SCOPE)).resolves.toBe("etag-42");
    await expect(client.getProductTagEntityState({ ...PRODUCT_SCOPE, tagId: TAG_ID })).resolves.toBe("etag-42");
    await expect(client.checkProductApiExists({ ...PRODUCT_SCOPE, apiId: API_ID })).resolves.toBe("etag-42");
    await expect(
      client.deleteProduct({ ...PRODUCT_SCOPE, ifMatch: "*", deleteSubscriptions: true })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "HEAD", "HEAD", "DELETE"]);
    expect(calls[1]?.pathname).toBe(`${PRODUCT_PATH}/tags/${TAG_ID}`);
    expect(calls[3]?.search.get("deleteSubscriptions")).toBe("true");
  });

  test("sub-resource list endpoints build the correct paths", async () => {
    calls.length = 0;
    const client = newClient();
    const apis = await client.listProductApis(PRODUCT_SCOPE);
    const groups = await client.listProductGroups(PRODUCT_SCOPE);
    const policies = await client.listProductPolicies(PRODUCT_SCOPE);
    const subs = await client.listProductSubscriptions(PRODUCT_SCOPE);
    const tags = await client.listProductTags(PRODUCT_SCOPE);
    const wikis = await client.listProductWikis(PRODUCT_SCOPE);
    const apiLinks = await client.listProductApiLinks(PRODUCT_SCOPE);
    const groupLinks = await client.listProductGroupLinks(PRODUCT_SCOPE);

    expect(apis.value?.[0]?.name).toBe(API_ID);
    expect(groups.value?.[0]?.name).toBe(GROUP_ID);
    expect(policies.value?.[0]?.name).toBe("policy");
    expect(subs.value?.[0]?.name).toBe("sub-1");
    expect(tags.value?.[0]?.name).toBe(TAG_ID);
    expect(wikis.value?.[0]?.name).toBe("default");
    expect(apiLinks.value?.[0]?.name).toBe("link-1");
    expect(groupLinks.value?.[0]?.name).toBe("link-1");
    expect(calls.map((call) => call.pathname)).toEqual([
      `${PRODUCT_PATH}/apis`,
      `${PRODUCT_PATH}/groups`,
      `${PRODUCT_PATH}/policies`,
      `${PRODUCT_PATH}/subscriptions`,
      `${PRODUCT_PATH}/tags`,
      `${PRODUCT_PATH}/wikis`,
      `${PRODUCT_PATH}/apiLinks`,
      `${PRODUCT_PATH}/groupLinks`,
    ]);
  });

  test("policy operations default policyId to policy", async () => {
    calls.length = 0;
    const client = newClient();
    await client.getProductPolicy(PRODUCT_SCOPE);
    await client.createOrUpdateProductPolicy(PRODUCT_SCOPE, { value: "<policies />" });
    await client.deleteProductPolicy({ ...PRODUCT_SCOPE, ifMatch: "*" });
    expect(calls.map((call) => `${call.method} ${call.pathname}`)).toEqual([
      `GET ${PRODUCT_PATH}/policies/policy`,
      `PUT ${PRODUCT_PATH}/policies/policy`,
      `DELETE ${PRODUCT_PATH}/policies/policy`,
    ]);
  });

  test("wiki and link operations use the default wiki and link identifiers", async () => {
    calls.length = 0;
    const client = newClient();
    await client.getProductWiki(PRODUCT_SCOPE);
    await client.createOrUpdateProductWiki(PRODUCT_SCOPE, { documents: [] });
    await client.updateProductWiki({ ...PRODUCT_SCOPE, ifMatch: "*" }, { documents: [] });
    await client.deleteProductWiki({ ...PRODUCT_SCOPE, ifMatch: "*" });
    await client.getProductApiLink({ ...PRODUCT_SCOPE, apiLinkId: "link-1" });
    await client.createOrUpdateProductGroupLink({ ...PRODUCT_SCOPE, groupLinkId: "link-1" }, { groupId: GROUP_ID });
    await client.deleteProductGroupLink({ ...PRODUCT_SCOPE, groupLinkId: "link-1" });
    expect(calls.map((call) => `${call.method} ${call.pathname}`)).toEqual([
      `GET ${PRODUCT_PATH}/wikis/default`,
      `PUT ${PRODUCT_PATH}/wikis/default`,
      `PATCH ${PRODUCT_PATH}/wikis/default`,
      `DELETE ${PRODUCT_PATH}/wikis/default`,
      `GET ${PRODUCT_PATH}/apiLinks/link-1`,
      `PUT ${PRODUCT_PATH}/groupLinks/link-1`,
      `DELETE ${PRODUCT_PATH}/groupLinks/link-1`,
    ]);
  });

  test("resolves a function access token lazily on each request", async () => {
    calls.length = 0;
    let refreshes = 0;
    const client = newClient({
      accessToken: undefined,
    });
    const tokenClient = new OrchidClient({
      baseUrl,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await tokenClient.getProduct(PRODUCT_SCOPE);
    await tokenClient.getProduct(PRODUCT_SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(refreshes).toBe(2);
    expect(client.baseUrl).toBe(baseUrl);
  });

  test("surfaces ApiError for non-2xx responses without retrying 404", async () => {
    calls.length = 0;
    const client = newClient({ maxRetries: 3 });
    const error = await client
      .getProduct({ ...PRODUCT_SCOPE, productId: "fail" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF header injection and path traversal", async () => {
    const client = newClient({ headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getProduct(PRODUCT_SCOPE)).rejects.toThrow("Invalid CRLF sequence");

    const safeClient = newClient();
    await expect(
      safeClient.getProduct({ ...PRODUCT_SCOPE, productId: "../../escape" })
    ).rejects.toThrow("Unsafe path parameter");
  });

  test("buildUrl rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.com" });
    expect(() => client.buildUrl(PRODUCTS_PATH, SCOPE)).toThrow("Unsupported protocol");
    const safe = newClient();
    const url = safe.buildUrl(PRODUCT_PATH, PRODUCT_SCOPE, { "api-version": "x" });
    expect(url.origin).toBe(baseUrl);
    expect(url.searchParams.get("api-version")).toBe("x");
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
    calls.length = 0;
    const tools = createMcpTools(newClient());
    const tool = tools.find((entry) => entry.name === "product_get");
    if (!tool) {
      throw new Error("product_get tool missing");
    }
    const result = await tool.handler(PRODUCT_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRODUCT));
    expect(calls[0]?.pathname).toBe(PRODUCT_PATH);
  });

  test("product_list_by_service forwards paging query parameters", async () => {
    calls.length = 0;
    const server2 = createMcpServer(newClient());
    const result = await server2.callTool("product_list_by_service", { ...SCOPE, top: 5, skip: 2 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.search.get("$top")).toBe("5");
    expect(calls[0]?.search.get("$skip")).toBe("2");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const server2 = createMcpServer(newClient());
    const invalid = await server2.callTool("product_get", { ...SCOPE, productId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server2.callTool("product_get", { ...PRODUCT_SCOPE, productId: "fail" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error and listTools enumerates every endpoint", () => {
    const server2 = createMcpServer(newClient());
    const result = server2.callTool("does_not_exist", {});
    expect(result).resolves.toMatchObject({ isError: true });
    expect(server2.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server2.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-49"
    );
  });
});
