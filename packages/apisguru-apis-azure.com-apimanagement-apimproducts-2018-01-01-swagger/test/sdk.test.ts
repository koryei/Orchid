import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GroupContract,
  type PolicyContract,
  type ProductCollection,
  type ProductContract,
  type SubscriptionContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
      url: url.toString(),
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const PID = "testproduct";
const AID = "echo-api";
const GID = "templateGroup";
const UID = "5931a75ae4bbd512a88c680b";

const PRODUCTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products";
const PRODUCT = `${PRODUCTS}/{productId}`;
const PRODUCT_APIS = `${PRODUCT}/apis`;
const PRODUCT_API = `${PRODUCT_APIS}/{apiId}`;
const PRODUCT_GROUPS = `${PRODUCT}/groups`;
const PRODUCT_GROUP = `${PRODUCT_GROUPS}/{groupId}`;
const PRODUCT_POLICIES = `${PRODUCT}/policies`;
const PRODUCT_POLICY = `${PRODUCT_POLICIES}/{policyId}`;
const PRODUCT_SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;

const REAL_PRODUCTS = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/products`;
const REAL_PRODUCT = `${REAL_PRODUCTS}/${PID}`;

const PRODUCT_ENTITY: ProductContract = {
  id: REAL_PRODUCT,
  name: PID,
  type: "Microsoft.ApiManagement/service/products",
  properties: {
    displayName: "Test Template ProductName 4",
    description: "Subscribers will be able to run 5 calls/minute.",
    approvalRequired: false,
    subscriptionRequired: true,
    state: "notPublished",
  },
};

const PRODUCT_PAGE: ProductCollection = { nextLink: "", value: [PRODUCT_ENTITY] };

const GROUP_ENTITY: GroupContract = {
  id: `${REAL_PRODUCT}/groups/${GID}`,
  name: GID,
  type: "Microsoft.ApiManagement/service/products/groups",
  properties: { displayName: "Template Group", type: "custom", builtIn: false },
};

const POLICY_ENTITY: PolicyContract = {
  id: `${REAL_PRODUCT}/policies/policy`,
  name: "policy",
  type: "Microsoft.ApiManagement/service/products/policies",
  properties: { policyContent: "<policies><inbound><base /></inbound></policies>" },
};

const SUBSCRIPTION_ENTITY: SubscriptionContract = {
  id: `${REAL_PRODUCT}/subscriptions/5600b57e7e8880006a070002`,
  name: "5600b57e7e8880006a070002",
  type: "Microsoft.ApiManagement/service/products/subscriptions",
  properties: {
    state: "active",
    productId: REAL_PRODUCT,
    userId: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/users/1`,
    primaryKey: "primary",
    secondaryKey: "secondary",
  },
};

const SERVICE_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const PRODUCT_PARAMS = { ...SERVICE_PARAMS, productId: PID };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${PRODUCTS}`,
      `DELETE ${PRODUCT}`,
      `GET ${PRODUCT}`,
      `HEAD ${PRODUCT}`,
      `PATCH ${PRODUCT}`,
      `PUT ${PRODUCT}`,
      `GET ${PRODUCT_APIS}`,
      `DELETE ${PRODUCT_API}`,
      `HEAD ${PRODUCT_API}`,
      `PUT ${PRODUCT_API}`,
      `GET ${PRODUCT_GROUPS}`,
      `DELETE ${PRODUCT_GROUP}`,
      `HEAD ${PRODUCT_GROUP}`,
      `PUT ${PRODUCT_GROUP}`,
      `GET ${PRODUCT_POLICIES}`,
      `DELETE ${PRODUCT_POLICY}`,
      `GET ${PRODUCT_POLICY}`,
      `HEAD ${PRODUCT_POLICY}`,
      `PUT ${PRODUCT_POLICY}`,
      `GET ${PRODUCT_SUBSCRIPTIONS}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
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
    ]);
  });
});

describe("OrchidClient", () => {
  test("listByService hits the products collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listByService(SERVICE_PARAMS);
    expect(result.value?.[0]?.properties?.displayName).toBe("Test Template ProductName 4");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(REAL_PRODUCTS);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter, paging and expandGroups query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByService({
      ...SERVICE_PARAMS,
      filter: "name eq 'starter'",
      top: 10,
      skip: 5,
      expandGroups: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'starter'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("expandGroups")).toBe("true");
  });

  test("get retrieves a single product", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_ENTITY));
    const client = new OrchidClient({ fetch });
    const result = await client.get(PRODUCT_PARAMS);
    expect(result.name).toBe(PID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_PRODUCT);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEntityTag issues a HEAD request and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEntityTag(PRODUCT_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_PRODUCT);
  });

  test("delete sends If-Match and deleteSubscriptions, accepting 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.delete({ ...PRODUCT_PARAMS, ifMatch: "*", deleteSubscriptions: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("deleteSubscriptions")).toBe("true");
  });

  test("update sends PATCH with a JSON body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.update({
      ...PRODUCT_PARAMS,
      ifMatch: "*",
      body: { properties: { displayName: "updated" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "updated" } });
  });

  test("createOrUpdate sends PUT and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_ENTITY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      ...PRODUCT_PARAMS,
      body: { properties: { displayName: "Test Template ProductName 4" } },
    });
    expect(created.id).toBe(REAL_PRODUCT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Test Template ProductName 4" },
    });
  });

  test("product api operations hit the apis sub-resource", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ nextLink: "", value: [] })
        : call === 2
          ? json({ id: AID, name: AID }, 201)
          : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const params = { ...PRODUCT_PARAMS, apiId: AID };
    await client.listApis({ ...PRODUCT_PARAMS, top: 1 });
    await client.addApi(params);
    await client.checkApi(params);
    await client.removeApi(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REAL_PRODUCT}/apis`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${REAL_PRODUCT}/apis/${AID}`);
  });

  test("product group operations hit the groups sub-resource", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ nextLink: "", value: [GROUP_ENTITY] }) : json(GROUP_ENTITY, 201)
    );
    const client = new OrchidClient({ fetch });
    const params = { ...PRODUCT_PARAMS, groupId: GID };
    const page = await client.listGroups(PRODUCT_PARAMS);
    expect(page.value?.[0]?.properties?.displayName).toBe("Template Group");
    await client.addGroup(params);
    await client.checkGroup(params);
    await client.removeGroup(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REAL_PRODUCT}/groups`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${REAL_PRODUCT}/groups/${GID}`);
  });

  test("product policy operations cover list, get, head, put and delete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ nextLink: "", value: [POLICY_ENTITY] })
        : call === 2
          ? json(POLICY_ENTITY)
          : call === 3
            ? new Response(null, { status: 200 })
            : call === 4
              ? json(POLICY_ENTITY, 201)
              : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const params = { ...PRODUCT_PARAMS, policyId: "policy" as const };
    const page = await client.listPolicies(PRODUCT_PARAMS);
    expect(page.value).toHaveLength(1);
    await client.getPolicy(params);
    await client.getPolicyEntityTag(params);
    await client.createOrUpdatePolicy({ ...params, body: POLICY_ENTITY });
    await client.deletePolicy({ ...params, ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "HEAD", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REAL_PRODUCT}/policies`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${REAL_PRODUCT}/policies/policy`);
    expect(calls[4]?.headers.get("If-Match")).toBe("*");
  });

  test("listSubscriptions hits the subscriptions sub-resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nextLink: "", value: [SUBSCRIPTION_ENTITY] })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.listSubscriptions({ ...PRODUCT_PARAMS, skip: 2 });
    expect(page.value?.[0]?.properties?.state).toBe("active");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${REAL_PRODUCT}/subscriptions`);
    expect(url.searchParams.get("$skip")).toBe("2");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_PAGE));
    const client = new OrchidClient({ fetch });
    await client.listByService(SERVICE_PARAMS, { apiVersion: "2019-12-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PRODUCT_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByService(SERVICE_PARAMS);
    expect(result).toEqual(PRODUCT_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(PRODUCT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(PRODUCT_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({ ...SERVICE_PARAMS, resourceGroupName: "../other" })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(client.get({ ...PRODUCT_PARAMS, productId: "../../x" })).rejects.toThrow(
      "Invalid productId"
    );
    await expect(client.addApi({ ...PRODUCT_PARAMS, apiId: "../x" })).rejects.toThrow("Invalid apiId");
  });

  test("rejects values violating the OpenAPI patterns", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByService({ ...SERVICE_PARAMS, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
    await expect(client.checkGroup({ ...PRODUCT_PARAMS, groupId: "-bad-" })).rejects.toThrow(
      "Invalid groupId"
    );
    await expect(
      client.getPolicy({ ...PRODUCT_PARAMS, policyId: "other" as "policy" })
    ).rejects.toThrow("Invalid policyId");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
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
      client.listByService(SERVICE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PRODUCT_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the entity payload", async () => {
    const { fetch } = mockFetch(() => json(PRODUCT_ENTITY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_get", PRODUCT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(PID);
  });

  test("delete tool handler requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("product_delete", PRODUCT_PARAMS);
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("product_delete", { ...PRODUCT_PARAMS, ifMatch: "*" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("create_or_update and update tool handlers send bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PRODUCT_ENTITY, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("product_create_or_update", {
      ...PRODUCT_PARAMS,
      body: { properties: { displayName: "Test Template ProductName 4" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("product_update", {
      ...PRODUCT_PARAMS,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
  });

  test("api tools dispatch GET, PUT, HEAD and DELETE requests", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ nextLink: "", value: [] })
        : call === 2
          ? json({ id: AID, name: AID }, 201)
          : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const params = { ...PRODUCT_PARAMS, apiId: AID };
    expect((await server.callTool("product_api_list_by_product", PRODUCT_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("product_api_create_or_update", params)).isError).toBeUndefined();
    expect(
      (await server.callTool("product_api_check_entity_exists", params)).isError
    ).toBeUndefined();
    expect((await server.callTool("product_api_delete", params)).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
  });

  test("group tools dispatch GET, PUT, HEAD and DELETE requests", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ nextLink: "", value: [GROUP_ENTITY] }) : json(GROUP_ENTITY, 201)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const params = { ...PRODUCT_PARAMS, groupId: GID };
    expect(
      (await server.callTool("product_group_list_by_product", PRODUCT_PARAMS)).isError
    ).toBeUndefined();
    expect(
      (await server.callTool("product_group_create_or_update", params)).isError
    ).toBeUndefined();
    expect(
      (await server.callTool("product_group_check_entity_exists", params)).isError
    ).toBeUndefined();
    expect((await server.callTool("product_group_delete", params)).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
  });

  test("policy tools dispatch GET, HEAD, PUT and DELETE requests", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ nextLink: "", value: [POLICY_ENTITY] })
        : call === 2
          ? json(POLICY_ENTITY)
          : call === 3
            ? new Response(null, { status: 200 })
            : call === 4
              ? json(POLICY_ENTITY, 201)
              : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const params = { ...PRODUCT_PARAMS, policyId: "policy" };
    expect((await server.callTool("product_policy_list_by_product", PRODUCT_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("product_policy_get", params)).isError).toBeUndefined();
    expect((await server.callTool("product_policy_get_entity_tag", params)).isError).toBeUndefined();
    expect(
      (
        await server.callTool("product_policy_create_or_update", {
          ...params,
          body: { properties: { policyContent: "<policies />" } },
        })
      ).isError
    ).toBeUndefined();
    expect(
      (await server.callTool("product_policy_delete", { ...params, ifMatch: "*" })).isError
    ).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "HEAD", "PUT", "DELETE"]);
  });

  test("subscriptions list tool handler returns the subscriptions page", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nextLink: "", value: [SUBSCRIPTION_ENTITY] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_subscriptions_list", PRODUCT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REAL_PRODUCT}/subscriptions`);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("product_get", PRODUCT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
