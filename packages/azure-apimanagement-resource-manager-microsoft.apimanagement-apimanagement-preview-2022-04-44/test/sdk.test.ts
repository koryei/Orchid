import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_COLLECTION,
  API_CONTRACT,
  API_PARAMS,
  API_PATH,
  API_TEMPLATE,
  APIS_TEMPLATE,
  GROUP_COLLECTION,
  GROUP_CONTRACT,
  GROUP_PARAMS,
  GROUP_PATH,
  GROUP_TEMPLATE,
  GROUPS_TEMPLATE,
  POLICY_CONTRACT,
  POLICY_PARAMS,
  POLICY_PATH,
  POLICY_TEMPLATE,
  POLICY_XML,
  POLICIES_TEMPLATE,
  PRODUCT_COLLECTION,
  PRODUCT_CONTRACT,
  PRODUCT_PARAMS,
  PRODUCT_PATH,
  PRODUCT_TEMPLATE,
  PRODUCTS_PATH,
  PRODUCTS_TEMPLATE,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SUBSCRIPTIONS_PATH,
  SUBSCRIPTIONS_TEMPLATE,
  TAG_COLLECTION,
  TAG_CONTRACT,
  TAG_PARAMS,
  TAG_PATH,
  TAG_TEMPLATE,
  TAGS_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const EXPECTED_ENDPOINTS = [
  `GET ${PRODUCTS_TEMPLATE}`,
  `GET ${PRODUCT_TEMPLATE}`,
  `HEAD ${PRODUCT_TEMPLATE}`,
  `PUT ${PRODUCT_TEMPLATE}`,
  `PATCH ${PRODUCT_TEMPLATE}`,
  `DELETE ${PRODUCT_TEMPLATE}`,
  `GET ${APIS_TEMPLATE}`,
  `HEAD ${API_TEMPLATE}`,
  `PUT ${API_TEMPLATE}`,
  `DELETE ${API_TEMPLATE}`,
  `GET ${GROUPS_TEMPLATE}`,
  `HEAD ${GROUP_TEMPLATE}`,
  `PUT ${GROUP_TEMPLATE}`,
  `DELETE ${GROUP_TEMPLATE}`,
  `GET ${SUBSCRIPTIONS_TEMPLATE}`,
  `GET ${POLICIES_TEMPLATE}`,
  `HEAD ${POLICY_TEMPLATE}`,
  `GET ${POLICY_TEMPLATE}`,
  `PUT ${POLICY_TEMPLATE}`,
  `DELETE ${POLICY_TEMPLATE}`,
  `GET ${TAGS_TEMPLATE}`,
  `HEAD ${TAG_TEMPLATE}`,
  `GET ${TAG_TEMPLATE}`,
  `PUT ${TAG_TEMPLATE}`,
  `DELETE ${TAG_TEMPLATE}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("productListByService sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.productListByService(SERVICE_PARAMS, {
      top: 10,
      skip: 5,
      filter: "name eq 'a'",
      expandGroups: true,
      tags: "tag1",
    });
    expect(result).toEqual(PRODUCT_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(PRODUCTS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.url.searchParams.get("expandGroups")).toBe("true");
    expect(call?.url.searchParams.get("tags")).toBe("tag1");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("productGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.productGet({ ...PRODUCT_PARAMS, productId: "starter product" });
    expect(result).toEqual(PRODUCT_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCTS_PATH}/starter%20product`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("productCreateOrUpdate PUTs the JSON body with an optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_CONTRACT, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { displayName: "Starter" } };
    const created = await client.productCreateOrUpdate(PRODUCT_PARAMS, body, "*");
    await client.productCreateOrUpdate(PRODUCT_PARAMS, body);
    expect(created).toEqual(PRODUCT_CONTRACT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_PATH);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("productUpdate PATCHes the body with a required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_CONTRACT));
    const client = new OrchidClient({ fetch });
    const body = { properties: { displayName: "Renamed" } };
    const updated = await client.productUpdate(PRODUCT_PARAMS, body, "etag-1");
    expect(updated).toEqual(PRODUCT_CONTRACT);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_PATH);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("productDelete sends If-Match and the deleteSubscriptions flag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.productDelete(PRODUCT_PARAMS, "*", true)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_PATH);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.searchParams.get("deleteSubscriptions")).toBe("true");
  });

  test("HEAD operations return undefined for empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-1" } }));
    const client = new OrchidClient({ fetch });
    await expect(client.productGetEntityTag(PRODUCT_PARAMS)).resolves.toBeUndefined();
    await expect(client.tagGetEntityStateByProduct(TAG_PARAMS)).resolves.toBeUndefined();
    await expect(client.productApiCheckEntityExists(API_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[1]?.url.pathname).toBe(TAG_PATH);
    expect(calls[2]?.url.pathname).toBe(API_PATH);
  });

  test("productApi routes hit the nested API paths", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/apis") ? json(API_COLLECTION) : json(API_CONTRACT, 201)));
    const client = new OrchidClient({ fetch });
    const apis = await client.productApiListByProduct(PRODUCT_PARAMS, { top: 2 });
    const added = await client.productApiCreateOrUpdate(API_PARAMS);
    await client.productApiDelete(API_PARAMS);
    expect(apis).toEqual(API_COLLECTION);
    expect(added).toEqual(API_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/apis`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.url.pathname).toBe(API_PATH);
    expect(calls[1]?.body).toBeNull();
    expect(calls[2]?.method).toBe("DELETE");
    expect(calls[2]?.url.pathname).toBe(API_PATH);
  });

  test("productGroup routes hit the nested group paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/groups") ? json(GROUP_COLLECTION) : json(GROUP_CONTRACT)
    );
    const client = new OrchidClient({ fetch });
    const groups = await client.productGroupListByProduct(PRODUCT_PARAMS, { top: 1 });
    const group = await client.productGroupCreateOrUpdate(GROUP_PARAMS);
    await client.productGroupDelete(GROUP_PARAMS);
    expect(groups).toEqual(GROUP_COLLECTION);
    expect(group).toEqual(GROUP_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/groups`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("1");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.url.pathname).toBe(GROUP_PATH);
    expect(calls[2]?.method).toBe("DELETE");
    expect(calls[2]?.url.pathname).toBe(GROUP_PATH);
  });

  test("productSubscriptionsList maps onto the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextLink: "", value: [] }));
    const client = new OrchidClient({ fetch });
    await client.productSubscriptionsList(PRODUCT_PARAMS, { filter: "state eq 'active'" });
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTIONS_PATH);
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("state eq 'active'");
  });

  test("productPolicy routes carry the policyId, format and JSON policy body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_CONTRACT));
    const client = new OrchidClient({ fetch });
    await client.productPolicyListByProduct(PRODUCT_PARAMS);
    const policy = await client.productPolicyGet(POLICY_PARAMS, "rawxml");
    await client.productPolicyCreateOrUpdate(POLICY_PARAMS, { properties: { value: POLICY_XML } }, "*");
    await client.productPolicyDelete(POLICY_PARAMS, "etag-2");
    expect(policy).toEqual(POLICY_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/policies`);
    expect(calls[1]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[1]?.url.searchParams.get("format")).toBe("rawxml");
    expect(calls[2]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { value: POLICY_XML } });
    expect(calls[3]?.method).toBe("DELETE");
    expect(calls[3]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("tag routes use the tag scoped path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/tags") ? json(TAG_COLLECTION) : json(TAG_CONTRACT)
    );
    const client = new OrchidClient({ fetch });
    const tags = await client.tagListByProduct(PRODUCT_PARAMS, { filter: "displayName eq 'tag1'" });
    const tag = await client.tagGetByProduct(TAG_PARAMS);
    await client.tagAssignToProduct(TAG_PARAMS);
    await client.tagDetachFromProduct(TAG_PARAMS);
    expect(tags).toEqual(TAG_COLLECTION);
    expect(tag).toEqual(TAG_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/tags`);
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("displayName eq 'tag1'");
    expect(calls[1]?.url.pathname).toBe(TAG_PATH);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[3]?.method).toBe("DELETE");
    expect(calls[3]?.url.pathname).toBe(TAG_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(PRODUCT_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productGet(PRODUCT_PARAMS)).resolves.toEqual(PRODUCT_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productGet(PRODUCT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.productGet(PRODUCT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.productGet(PRODUCT_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/products")).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl("/products").pathname).toBe("/products");
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => json(PRODUCT_CONTRACT));
    const client = new OrchidClient({ fetch, headers: { "x-test": "value\r\nInjected: 1" } });
    await expect(client.productGet(PRODUCT_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.productGet(PRODUCT_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("honours an api-version override per call", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_CONTRACT));
    const client = new OrchidClient({ fetch });
    await client.productGet(PRODUCT_PARAMS, { apiVersion: "2023-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-01-01");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_PATH);
    expect(SERVICE_PATH.length).toBeGreaterThan(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PRODUCT_COLLECTION));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "product_list_by_service"
    );
    if (!tool) {
      throw new Error("product_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRODUCT_COLLECTION));
  });

  test("product_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("product_get", { ...PRODUCT_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_get", PRODUCT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("product_policy_create_or_update forwards the policy value and ifMatch", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_CONTRACT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_policy_create_or_update", {
      ...POLICY_PARAMS,
      ifMatch: "*",
      value: POLICY_XML,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { value: POLICY_XML, format: "xml" } });
  });

  test("product_update handler PATCHes with the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_CONTRACT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_update", {
      ...PRODUCT_PARAMS,
      ifMatch: "etag-9",
      body: { properties: { displayName: "Updated" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Updated" } });
  });

  test("tag and group handlers reach the product-scoped routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("/tags/") ? json(TAG_CONTRACT) : json(GROUP_CONTRACT)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tag = await server.callTool("tag_assign_to_product", TAG_PARAMS);
    const group = await server.callTool("product_group_create_or_update", GROUP_PARAMS);
    expect(tag.isError).toBeUndefined();
    expect(group.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(TAG_PATH);
    expect(calls[1]?.url.pathname).toBe(GROUP_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools().every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(true);
  });
});
