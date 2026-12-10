import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_COLLECTION,
  API_ID,
  GROUP_COLLECTION,
  GROUP_ID,
  POLICY_COLLECTION,
  POLICY_CONTRACT,
  POLICY_ID,
  PRODUCT_API_PATH,
  PRODUCT_API_TEMPLATE,
  PRODUCT_APIS_TEMPLATE,
  PRODUCT_COLLECTION,
  PRODUCT_CONTRACT,
  PRODUCT_GROUP_PATH,
  PRODUCT_GROUP_TEMPLATE,
  PRODUCT_GROUPS_TEMPLATE,
  PRODUCT_ID,
  PRODUCT_PATH,
  PRODUCT_POLICIES_TEMPLATE,
  PRODUCT_POLICY_PATH,
  PRODUCT_POLICY_TEMPLATE,
  PRODUCT_SUBSCRIPTIONS_TEMPLATE,
  PRODUCT_TEMPLATE,
  PRODUCTS_TEMPLATE,
  SUBSCRIPTION_COLLECTION,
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
  `DELETE ${PRODUCT_TEMPLATE}`,
  `GET ${PRODUCT_TEMPLATE}`,
  `PATCH ${PRODUCT_TEMPLATE}`,
  `PUT ${PRODUCT_TEMPLATE}`,
  `GET ${PRODUCT_APIS_TEMPLATE}`,
  `DELETE ${PRODUCT_API_TEMPLATE}`,
  `PUT ${PRODUCT_API_TEMPLATE}`,
  `GET ${PRODUCT_GROUPS_TEMPLATE}`,
  `DELETE ${PRODUCT_GROUP_TEMPLATE}`,
  `PUT ${PRODUCT_GROUP_TEMPLATE}`,
  `GET ${PRODUCT_POLICIES_TEMPLATE}`,
  `DELETE ${PRODUCT_POLICY_TEMPLATE}`,
  `GET ${PRODUCT_POLICY_TEMPLATE}`,
  `PUT ${PRODUCT_POLICY_TEMPLATE}`,
  `GET ${PRODUCT_SUBSCRIPTIONS_TEMPLATE}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("productList sends paging query, api-version, expandGroups and the auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "key-123" });
    const result = await client.productList({ top: 10, skip: 5, filter: "name eq 'a'", expandGroups: true });
    expect(result).toEqual(PRODUCT_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://azure.local");
    expect(call?.url.pathname).toBe(PRODUCTS_TEMPLATE);
    expect(call?.url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.url.searchParams.get("expandGroups")).toBe("true");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("key-123");
  });

  test("productGet interpolates and encodes the product id and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `key-${refreshes}`;
      },
    });
    const result = await client.productGet({ productId: "starter tier" });
    expect(result).toEqual(PRODUCT_CONTRACT);
    expect(calls[0]?.url.pathname).toBe("/products/starter%20tier");
    expect(calls[0]?.headers.get("Authorization")).toBe("key-1");
    expect(refreshes).toBe(1);
  });

  test("productCreateOrUpdate PUTs the JSON body and productUpdate PATCHes with If-Match", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PRODUCT_CONTRACT, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.productCreateOrUpdate({ productId: PRODUCT_ID }, PRODUCT_CONTRACT);
    await client.productUpdate({ productId: PRODUCT_ID }, { name: "Renamed" }, "*");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(PRODUCT_CONTRACT);
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "Renamed" });
  });

  test("productApiListByProduct and productApiCreateOrUpdate hit the nested API paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${API_ID}`) ? json(API_COLLECTION.value?.[0]) : json(API_COLLECTION)
    );
    const client = new OrchidClient({ fetch });
    const apis = await client.productApiListByProduct({ productId: PRODUCT_ID }, { top: 1 });
    const api = await client.productApiCreateOrUpdate({ productId: PRODUCT_ID, apiId: API_ID });
    expect(apis).toEqual(API_COLLECTION);
    expect(api.id).toBe(`/apis/${API_ID}`);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/apis`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("1");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.url.pathname).toBe(PRODUCT_API_PATH);
  });

  test("productApiDelete issues a DELETE on the association path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.productApiDelete({ productId: PRODUCT_ID, apiId: API_ID })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_API_PATH);
  });

  test("productGroupListByProduct and productGroupCreateOrUpdate use the group routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${GROUP_ID}`) ? json(GROUP_COLLECTION.value?.[0]) : json(GROUP_COLLECTION)
    );
    const client = new OrchidClient({ fetch });
    const groups = await client.productGroupListByProduct({ productId: PRODUCT_ID });
    const group = await client.productGroupCreateOrUpdate({ productId: PRODUCT_ID, groupId: GROUP_ID });
    expect(groups).toEqual(GROUP_COLLECTION);
    expect(group.name).toBe("Developers");
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/groups`);
    expect(calls[1]?.url.pathname).toBe(PRODUCT_GROUP_PATH);
  });

  test("productGroupDelete removes the group association", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.productGroupDelete({ productId: PRODUCT_ID, groupId: GROUP_ID });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_GROUP_PATH);
  });

  test("productPolicyListByProduct and productPolicyGet read the policy endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${POLICY_ID}`) ? json(POLICY_CONTRACT) : json(POLICY_COLLECTION)
    );
    const client = new OrchidClient({ fetch });
    const policies = await client.productPolicyListByProduct({ productId: PRODUCT_ID });
    const policy = await client.productPolicyGet({ productId: PRODUCT_ID, policyId: POLICY_ID });
    expect(policies).toEqual(POLICY_COLLECTION);
    expect(policy.policyContent).toBe(POLICY_CONTRACT.policyContent);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/policies`);
    expect(calls[1]?.url.pathname).toBe(PRODUCT_POLICY_PATH);
  });

  test("productPolicyCreateOrUpdate sends the policy body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_CONTRACT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.productPolicyCreateOrUpdate(
      { productId: PRODUCT_ID, policyId: POLICY_ID },
      POLICY_CONTRACT
    );
    expect(result).toEqual(POLICY_CONTRACT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_POLICY_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(POLICY_CONTRACT);
  });

  test("productPolicyDelete requires and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.productPolicyDelete({ productId: PRODUCT_ID, policyId: POLICY_ID }, "*");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("productSubscriptionsList lists subscriptions for the product", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.productSubscriptionsList({ productId: PRODUCT_ID }, { skip: 2 });
    expect(result).toEqual(SUBSCRIPTION_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${PRODUCT_PATH}/subscriptions`);
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("2");
  });

  test("productDelete forwards deleteSubscriptions and returns undefined for 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.productDelete({ productId: PRODUCT_ID, deleteSubscriptions: true }, "*")
    ).resolves.toBeUndefined();
    expect(calls[0]?.url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(PRODUCT_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productGet({ productId: PRODUCT_ID })).resolves.toEqual(PRODUCT_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productGet({ productId: PRODUCT_ID }).catch((err: unknown) => err);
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
    await expect(client.productDelete({ productId: PRODUCT_ID }, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.productGet({ productId: PRODUCT_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/products/{productId}", { productId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/products/{productId}")).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/products")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(PRODUCT_CONTRACT));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.productGet({ productId: PRODUCT_ID })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.productGet({ productId: PRODUCT_ID }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_list");
    if (!tool) {
      throw new Error("product_list tool missing");
    }
    const result = await tool.handler({ top: 3, expandGroups: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRODUCT_COLLECTION));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("3");
    expect(calls[0]?.url.searchParams.get("expandGroups")).toBe("true");
  });

  test("product_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("product_get", { productId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_get", { productId: PRODUCT_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("product_policy_create_or_update forwards the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_CONTRACT, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_policy_create_or_update", {
      productId: PRODUCT_ID,
      policyId: POLICY_ID,
      body: POLICY_CONTRACT,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(PRODUCT_POLICY_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(POLICY_CONTRACT);
  });

  test("product_policy_delete requires If-Match and rejects an unknown policy id", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("product_policy_delete", {
      productId: PRODUCT_ID,
      policyId: "other",
      ifMatch: "*",
    });
    expect(rejected.isError).toBe(true);
    const done = await server.callTool("product_policy_delete", {
      productId: PRODUCT_ID,
      policyId: POLICY_ID,
      ifMatch: "*",
    });
    expect(done.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.pathname).toBe(PRODUCT_POLICY_PATH);
  });

  test("product_delete forwards deleteSubscriptions from the tool input", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_delete", {
      productId: PRODUCT_ID,
      ifMatch: "*",
      deleteSubscriptions: true,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("api-version overrides flow from the tool input into the request", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("product_subscriptions_list", { productId: PRODUCT_ID, apiVersion: "2019-12-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
