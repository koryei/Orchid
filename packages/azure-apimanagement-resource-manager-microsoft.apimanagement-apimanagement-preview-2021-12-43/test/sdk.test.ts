import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_ID,
  APIS,
  GROUP_ID,
  GROUPS,
  POLICY,
  POLICIES,
  PRODUCT,
  PRODUCT_API_TEMPLATE,
  PRODUCT_GROUP_TEMPLATE,
  PRODUCT_PARAMS,
  PRODUCT_PATH,
  PRODUCT_POLICY_TEMPLATE,
  PRODUCT_TAG_TEMPLATE,
  PRODUCT_TEMPLATE,
  PRODUCTS,
  PRODUCTS_TEMPLATE,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SUBSCRIPTIONS,
  TAG_ID,
  TAGS,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const PRODUCTS_PATH = `${SERVICE_PATH}/products`;

describe("SDK endpoint manifest", () => {
  test("covers all 25 OpenAPI operations with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${PRODUCTS_TEMPLATE}`,
      `HEAD ${PRODUCT_TEMPLATE}`,
      `GET ${PRODUCT_TEMPLATE}`,
      `PUT ${PRODUCT_TEMPLATE}`,
      `PATCH ${PRODUCT_TEMPLATE}`,
      `DELETE ${PRODUCT_TEMPLATE}`,
      `GET ${PRODUCT_TEMPLATE}/apis`,
      `HEAD ${PRODUCT_API_TEMPLATE}`,
      `PUT ${PRODUCT_API_TEMPLATE}`,
      `DELETE ${PRODUCT_API_TEMPLATE}`,
      `GET ${PRODUCT_TEMPLATE}/groups`,
      `HEAD ${PRODUCT_GROUP_TEMPLATE}`,
      `PUT ${PRODUCT_GROUP_TEMPLATE}`,
      `DELETE ${PRODUCT_GROUP_TEMPLATE}`,
      `GET ${PRODUCT_TEMPLATE}/subscriptions`,
      `GET ${PRODUCT_TEMPLATE}/policies`,
      `HEAD ${PRODUCT_POLICY_TEMPLATE}`,
      `GET ${PRODUCT_POLICY_TEMPLATE}`,
      `PUT ${PRODUCT_POLICY_TEMPLATE}`,
      `DELETE ${PRODUCT_POLICY_TEMPLATE}`,
      `GET ${PRODUCT_TEMPLATE}/tags`,
      `HEAD ${PRODUCT_TAG_TEMPLATE}`,
      `GET ${PRODUCT_TAG_TEMPLATE}`,
      `PUT ${PRODUCT_TAG_TEMPLATE}`,
      `DELETE ${PRODUCT_TAG_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("productListByService forwards OData query parameters and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCTS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.productListByService({
      ...SERVICE_PARAMS,
      filter: "state eq 'published'",
      top: 5,
      skip: 2,
      expandGroups: true,
      tags: "gold",
    });
    expect(result).toEqual(PRODUCTS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PRODUCTS_PATH);
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("state eq 'published'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.url.searchParams.get("expandGroups")).toBe("true");
    expect(calls[0]?.url.searchParams.get("tags")).toBe("gold");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCTS));
    const client = new OrchidClient({ fetch });
    await client.productListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.url.searchParams.has("expandGroups")).toBe(false);
    expect(calls[0]?.url.searchParams.has("tags")).toBe(false);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
  });

  test("productGetEntityTag performs a HEAD request and exposes the ETag", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: '"etag-1"' }));
    const client = new OrchidClient({ fetch });
    const state = await client.productGetEntityTag(PRODUCT_PARAMS);
    expect(state).toEqual({ status: 200, etag: '"etag-1"' });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_PATH);
  });

  test("productCreateOrUpdate serialises the body and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.productCreateOrUpdate(PRODUCT_PARAMS, PRODUCT, { ifMatch: '"abc"' });
    expect(result).toEqual(PRODUCT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(PRODUCT));
    expect(calls[0]?.headers.get("If-Match")).toBe('"abc"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("productUpdate uses PATCH and productDelete tolerates 204 responses", async () => {
    const patch = mockFetch(() => json(PRODUCT));
    const patchClient = new OrchidClient({ fetch: patch.fetch });
    await patchClient.productUpdate(PRODUCT_PARAMS, { properties: { displayName: "Renamed" } });
    expect(patch.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(patch.calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Renamed" } });

    const del = mockFetch(() => empty(204));
    const delClient = new OrchidClient({ fetch: del.fetch });
    await expect(
      delClient.productDelete({ ...PRODUCT_PARAMS, deleteSubscriptions: true })
    ).resolves.toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
    expect(del.calls[0]?.url.searchParams.get("deleteSubscriptions")).toBe("true");
  });

  test("association helpers hit the api, group, subscription, policy and tag routes", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/apis")) return json(APIS);
      if (url.pathname.endsWith("/groups")) return json(GROUPS);
      if (url.pathname.endsWith("/subscriptions")) return json(SUBSCRIPTIONS);
      if (url.pathname.endsWith("/policies")) return json(POLICIES);
      if (url.pathname.endsWith("/tags")) return json(TAGS);
      return json(PRODUCT);
    });
    const client = new OrchidClient({ fetch });
    await client.productApiListByProduct(PRODUCT_PARAMS);
    await client.productApiCreateOrUpdate({ ...PRODUCT_PARAMS, apiId: API_ID });
    await client.productGroupListByProduct(PRODUCT_PARAMS);
    await client.productGroupDelete({ ...PRODUCT_PARAMS, groupId: GROUP_ID });
    await client.productSubscriptionsList(PRODUCT_PARAMS);
    await client.productPolicyListByProduct(PRODUCT_PARAMS);
    await client.tagListByProduct(PRODUCT_PARAMS);
    await client.tagAssignToProduct({ ...PRODUCT_PARAMS, tagId: TAG_ID });
    expect(calls.map((call) => `${call.method} ${call.url.pathname.replace(SERVICE_PATH, "")}`)).toEqual([
      `GET /products/${PRODUCT_PARAMS.productId}/apis`,
      `PUT /products/${PRODUCT_PARAMS.productId}/apis/${API_ID}`,
      `GET /products/${PRODUCT_PARAMS.productId}/groups`,
      `DELETE /products/${PRODUCT_PARAMS.productId}/groups/${GROUP_ID}`,
      `GET /products/${PRODUCT_PARAMS.productId}/subscriptions`,
      `GET /products/${PRODUCT_PARAMS.productId}/policies`,
      `GET /products/${PRODUCT_PARAMS.productId}/tags`,
      `PUT /products/${PRODUCT_PARAMS.productId}/tags/${TAG_ID}`,
    ]);
  });

  test("productPolicyGet forwards the export format", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    await client.productPolicyGet({ ...PRODUCT_PARAMS, policyId: "policy", format: "rawxml" });
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/policies/policy`);
    expect(calls[0]?.url.searchParams.get("format")).toBe("rawxml");
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.productGet({ ...SERVICE_PARAMS, productId: "starter plan" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SERVICE_PARAMS.subscriptionId}/resourceGroups/${SERVICE_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SERVICE_PARAMS.serviceName}/products/starter%20plan`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(PRODUCT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productGet(PRODUCT_PARAMS)).resolves.toEqual(PRODUCT);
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
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "s" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: yes" }, maxRetries: 0 });
    await expect(client.productGet(PRODUCT_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.productGet(PRODUCT_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(25);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PRODUCTS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_list_by_service");
    if (!tool) {
      throw new Error("product_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRODUCTS));
  });

  test("product_delete handler reports success after a 200 response", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_delete", { ...PRODUCT_PARAMS, deleteSubscriptions: false });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("tool handlers validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("product_get", { ...PRODUCT_PARAMS, productId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_get", PRODUCT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PRODUCTS)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
