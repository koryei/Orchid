import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SERVICE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/products`,
      `DELETE ${SERVICE_TEMPLATE}/products/{productId}`,
      `GET ${SERVICE_TEMPLATE}/products/{productId}`,
      `PATCH ${SERVICE_TEMPLATE}/products/{productId}`,
      `PUT ${SERVICE_TEMPLATE}/products/{productId}`,
      `GET ${SERVICE_TEMPLATE}/products/{productId}/apis`,
      `DELETE ${SERVICE_TEMPLATE}/products/{productId}/apis/{apiId}`,
      `PUT ${SERVICE_TEMPLATE}/products/{productId}/apis/{apiId}`,
      `GET ${SERVICE_TEMPLATE}/products/{productId}/groups`,
      `DELETE ${SERVICE_TEMPLATE}/products/{productId}/groups/{groupId}`,
      `PUT ${SERVICE_TEMPLATE}/products/{productId}/groups/{groupId}`,
      `DELETE ${SERVICE_TEMPLATE}/products/{productId}/policy`,
      `GET ${SERVICE_TEMPLATE}/products/{productId}/policy`,
      `PUT ${SERVICE_TEMPLATE}/products/{productId}/policy`,
      `GET ${SERVICE_TEMPLATE}/products/{productId}/subscriptions`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("productsList forwards OData paging, expandGroups and api-version", async () => {
    const payload = { count: 1, nextLink: "", value: [{ id: "/products/p1", name: "p1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.productsList({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'p1'",
      top: 10,
      skip: 5,
      expandGroups: true,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/products`);
    expect(url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(url.searchParams.get("$filter")).toBe("name eq 'p1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("productGet encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/products/p1", name: "p1" }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.productGet({ ...SERVICE, productId: "p 1/2" });
    expect(result.name).toBe("p1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/products/p%201%2F2`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("productDelete resolves for 204 responses and sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.productDelete({ ...SERVICE, productId: "p1", ifMatch: "*", deleteSubscriptions: true })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("deleteSubscriptions")).toBe("true");
  });

  test("productUpdate sends a PATCH with the JSON body and If-Match header", async () => {
    const body = { name: "renamed", state: "Published" as const };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.productUpdate({ ...SERVICE, productId: "p1", ifMatch: "etag-1", body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("productCreateOrUpdate sends a PUT with the product body", async () => {
    const body = { name: "p1", description: "partner product", state: "NotPublished" as const };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.productCreateOrUpdate({ ...SERVICE, productId: "p1", body });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/products/p1`);
  });

  test("productApisList returns the paged APIs payload", async () => {
    const payload = {
      count: 1,
      value: [{ id: "/apis/a1", name: "a1", path: "a1", serviceUrl: "https://x", protocols: ["Https"] }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.productApisList({ ...SERVICE, productId: "p1", top: 2 });
    expect(result.value?.[0]?.name).toBe("a1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/products/p1/apis`);
    expect(url.searchParams.get("$top")).toBe("2");
  });

  test("productApiCreate and productApiDelete hit the API association path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.productApiCreate({ ...SERVICE, productId: "p1", apiId: "a1" });
    await client.productApiDelete({ ...SERVICE, productId: "p1", apiId: "a1" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/products/p1/apis/a1`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/products/p1/apis/a1`);
  });

  test("productGroupsList and group association operations use the groups path", async () => {
    const payload = { value: [{ id: "/groups/g1", name: "g1" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(payload) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.productGroupsList({ ...SERVICE, productId: "p1" });
    expect(listed.value?.[0]?.name).toBe("g1");
    await client.productGroupCreate({ ...SERVICE, productId: "p1", groupId: "g1" });
    await client.productGroupDelete({ ...SERVICE, productId: "p1", groupId: "g1" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/products/p1/groups/g1`);
  });

  test("productPolicyGet returns the raw XML document", async () => {
    const policy = '<policies><inbound><base /></inbound></policies>';
    const { fetch, calls } = mockFetch(
      () => new Response(policy, { status: 200, headers: { "Content-Type": "application/vnd.ms-azure-apim.policy+xml" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.productPolicyGet({ ...SERVICE, productId: "p1" })).resolves.toBe(policy);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/products/p1/policy`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.ms-azure-apim.policy+xml");
  });

  test("productPolicyCreateOrUpdate sends the XML body and productPolicyDelete sends If-Match", async () => {
    const policy = "<policies><inbound /></policies>";
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.productPolicyCreateOrUpdate({
      ...SERVICE,
      productId: "p1",
      ifMatch: "*",
      policy,
    });
    await client.productPolicyDelete({ ...SERVICE, productId: "p1", ifMatch: "*" });
    expect(calls[0]?.body).toBe(policy);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/vnd.ms-azure-apim.policy+xml");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("productSubscriptionsList returns the paged subscriptions payload", async () => {
    const payload = { count: 1, value: [{ id: "/subscriptions/s1", state: "Active" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.productSubscriptionsList({ ...SERVICE, productId: "p1", skip: 3 });
    expect(result.value?.[0]?.state).toBe("Active");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skip")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productsList(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .productGet({ ...SERVICE, productId: "p1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.productsList(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.productsList(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/products")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/products", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF injected header values", async () => {
    const crlfClient = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\nInjected: 1" },
    });
    await expect(crlfClient.productsList(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.productsList(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("products_list_by_service handler executes the SDK call", async () => {
    const payload = { value: [{ id: "/products/p1", name: "p1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "products_list_by_service");
    if (!tool) {
      throw new Error("products_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE, top: 1 });
    expect(result.isError, result.content[0]?.text).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("products_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("products_get", { productId: "p1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("products_get", { ...SERVICE, productId: "p1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("products_delete and products_update handlers return acknowledgements", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("products_delete", {
      ...SERVICE,
      productId: "p1",
      ifMatch: "*",
    });
    expect(deleted.isError, deleted.content[0]?.text).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const updated = await server.callTool("products_update", {
      ...SERVICE,
      productId: "p1",
      ifMatch: "*",
      body: { name: "renamed" },
    });
    expect(updated.isError, updated.content[0]?.text).toBeUndefined();
    expect(updated.content[0]?.text).toBe("updated");
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("products_create_or_update handler returns the acknowledgement", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("products_create_or_update", {
      ...SERVICE,
      productId: "p1",
      body: { name: "p1" },
    });
    expect(result.isError, result.content[0]?.text).toBeUndefined();
    expect(result.content[0]?.text).toBe("created-or-updated");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("product api tools list, add and remove APIs", async () => {
    const payload = { value: [{ id: "/apis/a1", name: "a1", path: "a1", serviceUrl: "https://x", protocols: ["Https"] }] };
    const { fetch, calls } = mockFetch((url, _init, call) =>
      url.pathname.endsWith("/apis") && call === 1 ? json(payload) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("product_apis_list_by_products", {
      ...SERVICE,
      productId: "p1",
    });
    expect(listed.isError, listed.content[0]?.text).toBeUndefined();
    expect(listed.content[0]?.text).toBe(JSON.stringify(payload));
    const added = await server.callTool("product_apis_create", {
      ...SERVICE,
      productId: "p1",
      apiId: "a1",
    });
    expect(added.content[0]?.text).toBe("added");
    const removed = await server.callTool("product_apis_delete", {
      ...SERVICE,
      productId: "p1",
      apiId: "a1",
    });
    expect(removed.content[0]?.text).toBe("removed");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("product group tools list, associate and disassociate groups", async () => {
    const payload = { value: [{ id: "/groups/g1", name: "g1" }] };
    const { fetch, calls } = mockFetch((url, _init, call) =>
      url.pathname.endsWith("/groups") && call === 1 ? json(payload) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("product_groups_list_by_products", {
      ...SERVICE,
      productId: "p1",
    });
    expect(listed.content[0]?.text).toBe(JSON.stringify(payload));
    const associated = await server.callTool("product_groups_create", {
      ...SERVICE,
      productId: "p1",
      groupId: "g1",
    });
    expect(associated.content[0]?.text).toBe("associated");
    const disassociated = await server.callTool("product_groups_delete", {
      ...SERVICE,
      productId: "p1",
      groupId: "g1",
    });
    expect(disassociated.content[0]?.text).toBe("disassociated");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("product policy tools get, write and delete the policy", async () => {
    const policy = "<policies><inbound /></policies>";
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(policy, { status: 200 }) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const fetched = await server.callTool("product_policy_get", { ...SERVICE, productId: "p1" });
    expect(fetched.content[0]?.text).toBe(policy);
    const written = await server.callTool("product_policy_create_or_update", {
      ...SERVICE,
      productId: "p1",
      ifMatch: "*",
      policy,
    });
    expect(written.content[0]?.text).toBe("policy-applied");
    const deleted = await server.callTool("product_policy_delete", {
      ...SERVICE,
      productId: "p1",
      ifMatch: "*",
    });
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("product subscriptions tool returns the paged payload", async () => {
    const payload = { value: [{ id: "/subscriptions/s1", state: "Active" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_subscriptions_list_by_products", {
      ...SERVICE,
      productId: "p1",
    });
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_PATH}/products/p1/subscriptions`
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
