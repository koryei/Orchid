import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ProductClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ProductCollection,
  type ProductContract,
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

const PRODUCTS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products";
const PRODUCT_TEMPLATE = `${PRODUCTS_TEMPLATE}/{productId}`;
const APIS_TEMPLATE = `${PRODUCT_TEMPLATE}/apis`;
const API_TEMPLATE = `${APIS_TEMPLATE}/{apiId}`;
const GROUPS_TEMPLATE = `${PRODUCT_TEMPLATE}/groups`;
const GROUP_TEMPLATE = `${GROUPS_TEMPLATE}/{groupId}`;
const POLICIES_TEMPLATE = `${PRODUCT_TEMPLATE}/policies`;
const POLICY_TEMPLATE = `${POLICIES_TEMPLATE}/{policyId}`;
const SUBSCRIPTIONS_TEMPLATE = `${PRODUCT_TEMPLATE}/subscriptions`;
const TAGS_TEMPLATE = `${PRODUCT_TEMPLATE}/tags`;
const TAG_TEMPLATE = `${TAGS_TEMPLATE}/{tagId}`;

const PRODUCTS_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/products";
const PRODUCT_PATH = `${PRODUCTS_PATH}/testproduct`;

const EXPECTED_ENDPOINTS: readonly string[] = [
  `GET ${PRODUCTS_TEMPLATE}`,
  `DELETE ${PRODUCT_TEMPLATE}`,
  `GET ${PRODUCT_TEMPLATE}`,
  `HEAD ${PRODUCT_TEMPLATE}`,
  `PATCH ${PRODUCT_TEMPLATE}`,
  `PUT ${PRODUCT_TEMPLATE}`,
  `GET ${APIS_TEMPLATE}`,
  `DELETE ${API_TEMPLATE}`,
  `HEAD ${API_TEMPLATE}`,
  `PUT ${API_TEMPLATE}`,
  `GET ${GROUPS_TEMPLATE}`,
  `DELETE ${GROUP_TEMPLATE}`,
  `HEAD ${GROUP_TEMPLATE}`,
  `PUT ${GROUP_TEMPLATE}`,
  `GET ${POLICIES_TEMPLATE}`,
  `DELETE ${POLICY_TEMPLATE}`,
  `GET ${POLICY_TEMPLATE}`,
  `HEAD ${POLICY_TEMPLATE}`,
  `PUT ${POLICY_TEMPLATE}`,
  `GET ${SUBSCRIPTIONS_TEMPLATE}`,
  `GET ${TAGS_TEMPLATE}`,
  `DELETE ${TAG_TEMPLATE}`,
  `GET ${TAG_TEMPLATE}`,
  `HEAD ${TAG_TEMPLATE}`,
  `PUT ${TAG_TEMPLATE}`,
];

const EXPECTED_OPERATIONS: readonly string[] = [
  "Product_ListByService",
  "Product_Delete",
  "Product_Get",
  "Product_GetEntityTag",
  "Product_Update",
  "Product_CreateOrUpdate",
  "ProductApi_ListByProduct",
  "ProductApi_Delete",
  "ProductApi_CheckEntityExists",
  "ProductApi_CreateOrUpdate",
  "ProductGroup_ListByProduct",
  "ProductGroup_Delete",
  "ProductGroup_CheckEntityExists",
  "ProductGroup_CreateOrUpdate",
  "ProductPolicy_ListByProduct",
  "ProductPolicy_Delete",
  "ProductPolicy_Get",
  "ProductPolicy_GetEntityTag",
  "ProductPolicy_CreateOrUpdate",
  "ProductSubscriptions_List",
  "Tag_ListByProduct",
  "Tag_DetachFromProduct",
  "Tag_GetByProduct",
  "Tag_GetEntityStateByProduct",
  "Tag_AssignToProduct",
];

const SAMPLE_PRODUCT: ProductContract = {
  id: PRODUCT_PATH,
  name: "testproduct",
  type: "Microsoft.ApiManagement/service/products",
  properties: { displayName: "Test Product", state: "published", subscriptionRequired: true },
};

const SAMPLE_PAGE: ProductCollection = { nextLink: "", value: [SAMPLE_PRODUCT] };

const BASE = { resourceGroupName: "rg1", serviceName: "apimService1", productId: "testproduct" };
const SERVICE = { resourceGroupName: "rg1", serviceName: "apimService1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([...EXPECTED_ENDPOINTS]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([...EXPECTED_OPERATIONS]);
  });
});

describe("ProductClient", () => {
  test("productListByService sends paging, expandGroups and tags", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new ProductClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.productListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'testproduct'",
      top: 10,
      skip: 5,
      expandGroups: true,
      tags: "tag1",
    });
    expect(page).toEqual(SAMPLE_PAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(PRODUCTS_PATH);
    expect(url.searchParams.get("$filter")).toBe("name eq 'testproduct'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(url.searchParams.get("tags")).toBe("tag1");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("product CRUD operations use the right verbs, headers and bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-1" } });
      }
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      return json(SAMPLE_PRODUCT);
    });
    const client = new ProductClient({ fetch, subscriptionId: "subid" });

    const got = await client.productGet(BASE);
    expect(got).toEqual(SAMPLE_PRODUCT);

    const etag = await client.productGetEntityTag(BASE);
    expect(etag).toEqual({ status: 200, etag: "etag-1" });

    const deleted = await client.productDelete({ ...BASE, ifMatch: "*", deleteSubscriptions: true });
    expect(deleted.status).toBe(204);

    const updated = await client.productUpdate({
      ...BASE,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(updated.status).toBe(204);

    const created = await client.productCreateOrUpdate({
      ...BASE,
      body: { properties: { displayName: "Test Product" } },
    });
    expect(created).toEqual(SAMPLE_PRODUCT);

    expect(calls.map((c) => c.method)).toEqual(["GET", "HEAD", "DELETE", "PATCH", "PUT"]);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.pathname).toBe(PRODUCT_PATH);
      expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    }
    expect(new URL(calls[2]?.url ?? "").searchParams.get("deleteSubscriptions")).toBe("true");
    expect(calls[2]?.headers.get("If-Match")).toBe("*");
    expect(calls[3]?.headers.get("If-Match")).toBe("*");
    expect(calls[3]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
    expect(calls[4]?.headers.get("If-Match")).toBeNull();
  });

  test("product API association operations use the nested paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json({ id: `${PRODUCT_PATH}/apis/echo-api`, properties: { path: "echo" } });
      }
      return json({ value: [{ id: `${PRODUCT_PATH}/apis/echo-api` }], nextLink: "" });
    });
    const client = createClient({ fetch, subscriptionId: "subid" });
    const apiParams = { ...BASE, apiId: "echo-api" };

    const listed = await client.productApiListByProduct({ ...BASE, top: 2 });
    expect(listed.value).toHaveLength(1);
    const added = await client.productApiCreateOrUpdate(apiParams);
    expect(added.id).toBe(`${PRODUCT_PATH}/apis/echo-api`);
    const exists = await client.productApiCheckEntityExists(apiParams);
    expect(exists.status).toBe(204);
    const removed = await client.productApiDelete(apiParams);
    expect(removed.status).toBe(200);

    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PRODUCT_PATH}/apis`);
    for (const call of calls.slice(1)) {
      expect(new URL(call.url).pathname).toBe(`${PRODUCT_PATH}/apis/echo-api`);
    }
  });

  test("product group association operations use the nested paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json({ id: `${PRODUCT_PATH}/groups/templateGroup`, properties: { type: "custom" } });
      }
      return json({ value: [{ id: `${PRODUCT_PATH}/groups/templateGroup` }], nextLink: "" });
    });
    const client = new ProductClient({ fetch, subscriptionId: "subid" });
    const groupParams = { ...BASE, groupId: "templateGroup" };

    await client.productGroupListByProduct({ ...BASE, skip: 1 });
    const assigned = await client.productGroupCreateOrUpdate(groupParams);
    expect(assigned.id).toBe(`${PRODUCT_PATH}/groups/templateGroup`);
    await client.productGroupCheckEntityExists(groupParams);
    await client.productGroupDelete(groupParams);

    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skip")).toBe("1");
    for (const call of calls.slice(1)) {
      expect(new URL(call.url).pathname).toBe(`${PRODUCT_PATH}/groups/templateGroup`);
    }
  });

  test("product policy operations handle list, get, head, put and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "p-etag" } });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json({ id: `${PRODUCT_PATH}/policies/policy`, properties: { policyContent: "<p/>" } });
      }
      if (url.pathname.endsWith("/policies")) {
        return json({ value: [{ id: `${PRODUCT_PATH}/policies/policy` }], nextLink: "" });
      }
      return json({ id: `${PRODUCT_PATH}/policies/policy`, properties: { policyContent: "<p/>" } });
    });
    const client = new ProductClient({ fetch, subscriptionId: "subid" });
    const policyParams = { ...BASE, policyId: "policy" };

    const listed = await client.productPolicyListByProduct(BASE);
    expect(listed.value).toHaveLength(1);
    const fetched = await client.productPolicyGet(policyParams);
    expect(fetched.properties?.policyContent).toBe("<p/>");
    const etag = await client.productPolicyGetEntityTag(policyParams);
    expect(etag.etag).toBe("p-etag");
    const created = await client.productPolicyCreateOrUpdate({
      ...policyParams,
      ifMatch: "*",
      body: { properties: { policyContent: "<p/>", contentFormat: "xml" } },
    });
    expect(created.id).toBe(`${PRODUCT_PATH}/policies/policy`);
    const deleted = await client.productPolicyDelete({ ...policyParams, ifMatch: "*" });
    expect(deleted.status).toBe(200);

    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "HEAD", "PUT", "DELETE"]);
    expect(calls[3]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({
      properties: { policyContent: "<p/>", contentFormat: "xml" },
    });
    expect(calls[4]?.headers.get("If-Match")).toBe("*");
  });

  test("subscription and tag operations use the nested paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "t" } });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json({ id: `${PRODUCT_PATH}/tags/tagId1`, properties: { displayName: "tag1" } });
      }
      if (url.pathname.endsWith("/subscriptions")) {
        return json({ value: [{ id: "sub-1", properties: { state: "active" } }], nextLink: "" });
      }
      if (url.pathname.endsWith("/tags")) {
        return json({ value: [{ id: "tag-1" }], nextLink: "" });
      }
      return json({ id: "tag-1", properties: { displayName: "tag1" } });
    });
    const client = new ProductClient({ fetch, subscriptionId: "subid" });
    const tagParams = { ...BASE, tagId: "tagId1" };

    const subs = await client.productSubscriptionsList({ ...BASE, top: 1 });
    expect(subs.value).toHaveLength(1);
    const tags = await client.tagListByProduct(BASE);
    expect(tags.value).toHaveLength(1);
    const fetchedTag = await client.tagGetByProduct(tagParams);
    expect(fetchedTag.id).toBe("tag-1");
    const state = await client.tagGetEntityStateByProduct(tagParams);
    expect(state.etag).toBe("t");
    const assigned = await client.tagAssignToProduct(tagParams);
    expect(assigned.properties?.displayName).toBe("tag1");
    const detached = await client.tagDetachFromProduct(tagParams);
    expect(detached.status).toBe(200);

    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "GET", "HEAD", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PRODUCT_PATH}/subscriptions`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${PRODUCT_PATH}/tags`);
    for (const call of calls.slice(2)) {
      expect(new URL(call.url).pathname).toBe(`${PRODUCT_PATH}/tags/tagId1`);
    }
  });

  test("productDelete requires an If-Match value", async () => {
    const client = new ProductClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.productDelete({ resourceGroupName: "rg1", serviceName: "svc", productId: "p1" })
    ).rejects.toThrow("If-Match header is required");
  });

  test("encodes path segments and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ProductClient({
      fetch,
      baseUrl: "https://example.test/",
      subscriptionId: "s/1",
    });
    await client.productGet({ resourceGroupName: "rg one", serviceName: "svc", productId: "a/b" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/products/a%2Fb")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new ProductClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    const page = await client.productListByService(SERVICE);
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ProductClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.productListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new ProductClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.productGet(BASE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ProductClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.productGet(BASE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ProductClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.productListByService(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new ProductClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/products")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new ProductClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.productListByService(SERVICE)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([...EXPECTED_ENDPOINTS]);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([...EXPECTED_OPERATIONS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls for every endpoint", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "e" } });
      }
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT" && url.pathname.endsWith("/policies/policy")) {
        return json({ id: "policy", properties: { policyContent: "<p/>" } });
      }
      if (init?.method === "PUT") {
        return json(SAMPLE_PRODUCT);
      }
      return json(SAMPLE_PAGE);
    });
    const tools = createMcpTools(new ProductClient({ fetch, subscriptionId: "subid" }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const call = async (name: string, input: unknown) => {
      const tool = byName.get(name);
      if (!tool) {
        throw new Error(`tool ${name} missing`);
      }
      return tool.handler(input);
    };
    const productInput = { ...BASE };
    const apiInput = { ...BASE, apiId: "echo-api" };
    const groupInput = { ...BASE, groupId: "templateGroup" };
    const policyInput = { ...BASE, policyId: "policy" };
    const tagInput = { ...BASE, tagId: "tagId1" };
    const body = { properties: { displayName: "Test Product" } };

    expect((await call("product_list_by_service", SERVICE)).isError).toBeUndefined();
    await call("product_get", productInput);
    await call("product_get_entity_tag", productInput);
    await call("product_update", { ...productInput, ifMatch: "*", body });
    await call("product_create_or_update", { ...productInput, body });
    await call("product_delete", { ...productInput, ifMatch: "*" });
    await call("product_api_list_by_product", productInput);
    await call("product_api_create_or_update", apiInput);
    await call("product_api_check_entity_exists", apiInput);
    await call("product_api_delete", apiInput);
    await call("product_group_list_by_product", productInput);
    await call("product_group_create_or_update", groupInput);
    await call("product_group_check_entity_exists", groupInput);
    await call("product_group_delete", groupInput);
    await call("product_policy_list_by_product", productInput);
    await call("product_policy_get", policyInput);
    await call("product_policy_get_entity_tag", policyInput);
    await call("product_policy_create_or_update", {
      ...policyInput,
      body: { properties: { policyContent: "<p/>" } },
    });
    await call("product_policy_delete", { ...policyInput, ifMatch: "*" });
    await call("product_subscriptions_list", productInput);
    await call("tag_list_by_product", productInput);
    await call("tag_get_by_product", tagInput);
    await call("tag_get_entity_state_by_product", tagInput);
    await call("tag_assign_to_product", tagInput);
    await call("tag_detach_from_product", tagInput);

    expect(calls.map((c) => c.method)).toEqual([
      "GET",
      "GET",
      "HEAD",
      "PATCH",
      "PUT",
      "DELETE",
      "GET",
      "PUT",
      "HEAD",
      "DELETE",
      "GET",
      "PUT",
      "HEAD",
      "DELETE",
      "GET",
      "GET",
      "HEAD",
      "PUT",
      "DELETE",
      "GET",
      "GET",
      "GET",
      "HEAD",
      "PUT",
      "DELETE",
    ]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new ProductClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("product_list_by_service", {
      resourceGroupName: "",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_list_by_service", SERVICE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ProductClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
  });
});
