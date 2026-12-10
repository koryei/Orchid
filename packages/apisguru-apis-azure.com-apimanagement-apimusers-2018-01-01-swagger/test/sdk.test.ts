import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CurrentUserIdentity,
  type FetchLike,
  type GroupContract,
  type SubscriptionContract,
  type UserCollection,
  type UserContract,
  type UserIdentityCollection,
  type UserTokenResult,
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
const UID = "5931a75ae4bbd512a88c680b";

const SERVICE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const IDENTITY = `${SERVICE_PATH}/identity`;
const USERS = `${SERVICE_PATH}/users`;
const USER = `${USERS}/${UID}`;

const SERVICE_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const USER_PARAMS = { ...SERVICE_PARAMS, uid: UID };

const USER_ENTITY: UserContract = {
  id: USER,
  name: UID,
  type: "Microsoft.ApiManagement/service/users",
  properties: {
    email: "foobar@outlook.com",
    firstName: "foo",
    lastName: "bar",
    registrationDate: "2017-06-02T17:58:50.357Z",
    state: "active",
    identities: [{ id: "foobar@outlook.com", provider: "Microsoft" }],
  },
};

const USER_PAGE: UserCollection = { nextLink: "", value: [USER_ENTITY] };

const GROUP_ENTITY: GroupContract = {
  id: `${USER}/groups/5600b57e7e8880006a020002`,
  name: "5600b57e7e8880006a020002",
  type: "Microsoft.ApiManagement/service/users/groups",
  properties: { displayName: "Developers", type: "system", builtIn: true },
};

const IDENTITIES: UserIdentityCollection = {
  count: 1,
  nextLink: "",
  value: [{ id: "086cf9********55ab", provider: "Microsoft" }],
};

const SUBSCRIPTION_ENTITY: SubscriptionContract = {
  id: `${USER}/subscriptions/57681850a40f7eb6c49f6ae3`,
  name: "57681850a40f7eb6c49f6ae3",
  type: "Microsoft.ApiManagement/service/users/subscriptions",
  properties: {
    state: "active",
    primaryKey: "primary",
    secondaryKey: "secondary",
    productId: `${SERVICE_PATH}/products/5768181ea40f7eb6c49f6ac7`,
    userId: USER,
  },
};

const TOKEN_RESULT: UserTokenResult = { value: "57f2af53bb17172280f44057&201705131039&token==" };

describe("OrchidClient", () => {
  test("getIdentity hits the identity resource with api-version", async () => {
    const identity: CurrentUserIdentity = { id: "1" };
    const { fetch, calls } = mockFetch(() => json(identity));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getIdentity(SERVICE_PARAMS);
    expect(result.id).toBe("1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(IDENTITY);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByService forwards OData filter and paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_PAGE));
    const client = createClient({ fetch });
    const page = await client.listByService({
      ...SERVICE_PARAMS,
      filter: "firstName eq 'foo'",
      top: 10,
      skip: 5,
    });
    expect(page.value?.[0]?.properties?.firstName).toBe("foo");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(USERS);
    expect(url.searchParams.get("$filter")).toBe("firstName eq 'foo'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get retrieves a single user", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_ENTITY));
    const client = new OrchidClient({ fetch });
    const result = await client.get(USER_PARAMS);
    expect(result.name).toBe(UID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(USER);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEntityTag issues a HEAD request and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEntityTag(USER_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(USER);
  });

  test("delete sends If-Match with deleteSubscriptions and notify, accepting 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.delete({ ...USER_PARAMS, ifMatch: "*", deleteSubscriptions: true, notify: false });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(url.searchParams.get("notify")).toBe("false");
  });

  test("update sends PATCH with a JSON body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.update({
      ...USER_PARAMS,
      ifMatch: "*",
      body: { properties: { firstName: "updated" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { firstName: "updated" } });
  });

  test("createOrUpdate sends PUT and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_ENTITY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      ...USER_PARAMS,
      body: { properties: { email: "foobar@outlook.com", firstName: "foo", lastName: "bar" } },
    });
    expect(created.id).toBe(USER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { email: "foobar@outlook.com", firstName: "foo", lastName: "bar" },
    });
  });

  test("createOrUpdate forwards If-Match when updating an existing user", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_ENTITY));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate({
      ...USER_PARAMS,
      ifMatch: "etag-1",
      body: { properties: { firstName: "foo" } },
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("generateSsoUrl posts to the generateSsoUrl sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "https://portal/signin-sso?token=abc" }));
    const client = new OrchidClient({ fetch });
    const result = await client.generateSsoUrl(USER_PARAMS);
    expect(result.value).toBe("https://portal/signin-sso?token=abc");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${USER}/generateSsoUrl`);
  });

  test("listGroups hits the groups sub-resource with paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextLink: "", value: [GROUP_ENTITY] }));
    const client = new OrchidClient({ fetch });
    const page = await client.listGroups({ ...USER_PARAMS, top: 1 });
    expect(page.value?.[0]?.properties?.displayName).toBe("Developers");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${USER}/groups`);
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("listIdentities returns the identity collection", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITIES));
    const client = new OrchidClient({ fetch });
    const result = await client.listIdentities(USER_PARAMS);
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.provider).toBe("Microsoft");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${USER}/identities`);
  });

  test("listSubscriptions hits the subscriptions sub-resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nextLink: "", value: [SUBSCRIPTION_ENTITY] })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.listSubscriptions({ ...USER_PARAMS, skip: 2 });
    expect(page.value?.[0]?.properties?.state).toBe("active");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${USER}/subscriptions`);
    expect(url.searchParams.get("$skip")).toBe("2");
  });

  test("getSharedAccessToken posts the token parameters and returns the token", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESULT));
    const client = new OrchidClient({ fetch });
    const body = { keyType: "primary" as const, expiry: "2017-05-13T10:39:00Z" };
    const result = await client.getSharedAccessToken({ ...USER_PARAMS, body });
    expect(result.value).toBe(TOKEN_RESULT.value);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${USER}/token`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_PAGE));
    const client = new OrchidClient({ fetch });
    await client.listByService(SERVICE_PARAMS, { apiVersion: "2019-12-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(USER_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByService(SERVICE_PARAMS);
    expect(result).toEqual(USER_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(USER_PARAMS).catch((err: unknown) => err);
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
    await expect(client.get(USER_PARAMS)).rejects.toThrow("HTTP 401");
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
    await expect(client.get({ ...USER_PARAMS, uid: "../../x" })).rejects.toThrow("Invalid uid");
    await expect(client.get({ ...USER_PARAMS, uid: "a/b" })).rejects.toThrow("Invalid uid");
  });

  test("rejects values violating the OpenAPI patterns", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listByService({ ...SERVICE_PARAMS, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
    await expect(client.listByService({ ...SERVICE_PARAMS, subscriptionId: "" })).rejects.toThrow(
      "Invalid subscriptionId"
    );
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
    await expect(client.listByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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

  test("identity and list tool handlers execute the SDK call", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: "1" }) : json(USER_PAGE)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const identityTool = tools.find((entry) => entry.name === "user_get_identity");
    const listTool = tools.find((entry) => entry.name === "user_list_by_service");
    if (!identityTool || !listTool) {
      throw new Error("tool missing");
    }
    const identity = await identityTool.handler(SERVICE_PARAMS);
    expect(identity.isError).toBeUndefined();
    expect(JSON.parse(identity.content[0]?.text ?? "{}").id).toBe("1");
    const page = await listTool.handler({ ...SERVICE_PARAMS, top: 1 });
    expect(page.isError).toBeUndefined();
    expect(JSON.parse(page.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the entity payload", async () => {
    const { fetch } = mockFetch(() => json(USER_ENTITY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_get", USER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(UID);
  });

  test("delete tool handler requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("user_delete", USER_PARAMS);
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("user_delete", { ...USER_PARAMS, ifMatch: "*" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("create_or_update and update tool handlers send bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(USER_ENTITY, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("user_create_or_update", {
      ...USER_PARAMS,
      body: { properties: { email: "a@b.c", firstName: "foo", lastName: "bar" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("user_update", {
      ...USER_PARAMS,
      ifMatch: "*",
      body: { properties: { firstName: "renamed" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { firstName: "renamed" } });
  });

  test("entity tag, sso and identity tools dispatch HEAD, POST and GET requests", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 2
        ? json({ value: "https://portal/signin-sso?token=abc" })
        : call === 3
          ? json(IDENTITIES)
          : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("user_get_entity_tag", USER_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("user_generate_sso_url", USER_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("user_identities_list", USER_PARAMS)).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "POST", "GET"]);
  });

  test("group and subscription list tools dispatch GET requests", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ nextLink: "", value: [GROUP_ENTITY] })
        : json({ nextLink: "", value: [SUBSCRIPTION_ENTITY] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("user_group_list", USER_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("user_subscription_list", USER_PARAMS)).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${USER}/groups`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${USER}/subscriptions`);
  });

  test("shared access token tool handler posts the token parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_get_shared_access_token", {
      ...USER_PARAMS,
      body: { keyType: "secondary", expiry: "2017-05-13T10:39:00Z" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toBe(TOKEN_RESULT.value);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${USER}/token`);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("user_get", USER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("invalid input is rejected before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_get", { ...USER_PARAMS, uid: "" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
