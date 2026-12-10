import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  REGENERATE_PRIMARY_KEY_PATH,
  REGENERATE_SECONDARY_KEY_PATH,
  SDK_ENDPOINTS,
  SUBSCRIPTIONS_PATH,
  SUBSCRIPTION_PATH,
  createClient,
  type FetchLike,
  type SubscriptionContract,
  type SubscriptionList,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const COLLECTION =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/subscriptions";
const ENTITY = `${COLLECTION}/testsub`;

const SAMPLE_SUBSCRIPTION: SubscriptionContract = {
  id: ENTITY,
  name: "testsub",
  type: "Microsoft.ApiManagement/service/subscriptions",
  properties: {
    createdDate: "2017-06-02T23:34:03.1055076Z",
    displayName: "testsub",
    ownerId:
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/users/57127d485157a511ace86ae7",
    primaryKey: "06c34e1a9d394412b292e0611e73d417",
    scope:
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/products/5600b59475ff190048060002",
    secondaryKey: "1e756a7705364c529e8d1760190f47b3",
    state: "submitted",
  },
};

const SAMPLE_PAGE: SubscriptionList = { value: [SAMPLE_SUBSCRIPTION], nextLink: "" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SUBSCRIPTIONS_PATH}`,
      `DELETE ${SUBSCRIPTION_PATH}`,
      `GET ${SUBSCRIPTION_PATH}`,
      `HEAD ${SUBSCRIPTION_PATH}`,
      `PATCH ${SUBSCRIPTION_PATH}`,
      `PUT ${SUBSCRIPTION_PATH}`,
      `POST ${REGENERATE_PRIMARY_KEY_PATH}`,
      `POST ${REGENERATE_SECONDARY_KEY_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Subscription_List",
      "Subscription_Delete",
      "Subscription_Get",
      "Subscription_GetEntityTag",
      "Subscription_Update",
      "Subscription_CreateOrUpdate",
      "Subscription_RegeneratePrimaryKey",
      "Subscription_RegenerateSecondaryKey",
    ]);
  });
});

describe("OrchidClient", () => {
  test("subscriptionsList decodes the paged payload and forwards $filter/$top/$skip", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.subscriptionsList({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "state eq 'submitted'",
      top: 10,
      skip: 5,
    });
    expect(page).toEqual(SAMPLE_PAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("$filter")).toBe("state eq 'submitted'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("subscriptionsGet returns one subscription and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SUBSCRIPTION));
    const client = createClient({ fetch, subscriptionId: "subid", baseUrl: "https://example.test/" });
    const entity = await client.subscriptionsGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      sid: "testsub",
    });
    expect(entity).toEqual(SAMPLE_SUBSCRIPTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/svc/subscriptions/testsub"
    );
  });

  test("subscriptionsGetEntityTag exposes the ETag response header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"AAAA"' } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const tag = await client.subscriptionsGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "svc",
      sid: "testsub",
    });
    expect(tag).toEqual({ etag: '"AAAA"' });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/subscriptions/testsub")).toBe(true);
  });

  test("subscriptionsCreateOrUpdate sends the JSON body, If-Match and notify", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SUBSCRIPTION, 201, { ETag: '"BBBB"' }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.subscriptionsCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      sid: "testsub",
      ifMatch: "*",
      notify: true,
      body: { properties: { displayName: "testsub", scope: "/apis" } },
    });
    expect(created).toEqual(SAMPLE_SUBSCRIPTION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("notify")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "testsub", scope: "/apis" },
    });
  });

  test("subscriptionsUpdate and subscriptionsDelete use PATCH and DELETE on the entity path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.subscriptionsUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      sid: "testsub",
      ifMatch: "*",
      notify: false,
      body: { properties: { displayName: "renamed" } },
    });
    await client.subscriptionsDelete({
      resourceGroupName: "rg1",
      serviceName: "svc",
      sid: "testsub",
      ifMatch: "*",
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/svc/subscriptions/testsub"
    );
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("key regeneration posts to the primary and secondary key paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const params = { resourceGroupName: "rg1", serviceName: "svc", sid: "testsub" };
    await client.subscriptionsRegeneratePrimaryKey(params);
    await client.subscriptionsRegenerateSecondaryKey(params);
    const serviceCollection = COLLECTION.replace("apimService1", "svc");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${serviceCollection}/testsub/regeneratePrimaryKey`,
      `${serviceCollection}/testsub/regenerateSecondaryKey`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.subscriptionsList({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .subscriptionsGet({ resourceGroupName: "rg1", serviceName: "svc", sid: "testsub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.subscriptionsList({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.subscriptionsGet({ resourceGroupName: "rg1", serviceName: "svc", sid: "testsub" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, path traversal and CRLF header injection", async () => {
    const proto = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => proto.buildUrl("/subscriptions")).toThrow("Unsupported protocol");

    const traversal = new OrchidClient({ subscriptionId: "subid" });
    expect(() =>
      traversal.resolvePath(SUBSCRIPTION_PATH, {
        subscriptionId: "subid",
        resourceGroupName: "../evil",
        serviceName: "svc",
        sid: "testsub",
      })
    ).toThrow("Unsafe path parameter");

    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.subscriptionsList({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "subscription_list");
    if (!tool) {
      throw new Error("subscription_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
  });

  test("subscription_get_entity_tag handler returns the ETag payload", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"CCCC"' } })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("subscription_get_entity_tag", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      sid: "testsub",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ etag: '"CCCC"' });
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("subscription_get", {
      resourceGroupName: "",
      serviceName: "svc",
      sid: "x",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscription_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      sid: "testsub",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(SAMPLE_PAGE)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
