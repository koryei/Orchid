import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UserCollection,
  type UserContract,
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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const USER_ID = "5931a75ae4bbd512a88c680b";

const TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const TPL_USERS = `${TEMPLATE}/users`;
const TPL_USER = `${TPL_USERS}/{userId}`;

const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const USERS = `${BASE}/users`;
const USER = `${USERS}/${USER_ID}`;

const service = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const user = { ...service, userId: USER_ID };

const USER_CONTRACT: UserContract = {
  id: USER,
  name: USER_ID,
  type: "Microsoft.ApiManagement/service/users",
  properties: {
    email: "foobar@outlook.com",
    firstName: "foo",
    lastName: "bar",
    registrationDate: "2017-06-02T17:58:50.357Z",
    state: "active",
    identities: [{ id: "*************", provider: "Microsoft" }],
  },
};

const USER_PAGE: UserCollection = {
  value: [USER_CONTRACT],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TPL_USERS}`,
      `DELETE ${TPL_USER}`,
      `GET ${TPL_USER}`,
      `HEAD ${TPL_USER}`,
      `PATCH ${TPL_USER}`,
      `PUT ${TPL_USER}`,
      `POST ${TPL_USER}/confirmations/password/send`,
      `POST ${TPL_USER}/generateSsoUrl`,
      `GET ${TPL_USER}/groups`,
      `GET ${TPL_USER}/identities`,
      `GET ${TPL_USER}/subscriptions`,
      `POST ${TPL_USER}/token`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "User_ListByService",
      "User_Delete",
      "User_Get",
      "User_GetEntityTag",
      "User_Update",
      "User_CreateOrUpdate",
      "UserConfirmationPassword_Send",
      "User_GenerateSsoUrl",
      "UserGroup_List",
      "UserIdentities_List",
      "UserSubscription_List",
      "User_GetSharedAccessToken",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listUsers hits the users collection with api-version and OData params", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listUsers({
      ...service,
      filter: "name eq 'u'",
      top: 10,
      skip: 5,
      expandGroups: true,
    });
    expect(result.value?.[0]?.properties?.firstName).toBe("foo");
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(USERS);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'u'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUser reads a single user", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT, 200, { ETag: "etag-1" }));
    const client = createClient({ fetch });
    const result = await client.getUser(user);
    expect(result.properties?.email).toBe("foobar@outlook.com");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(USER);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getUserEntityTag issues a HEAD request and exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: 'W/"tag-9"' }));
    const result = await new OrchidClient({ fetch }).getUserEntityTag(user);
    expect(result.etag).toBe('W/"tag-9"');
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(USER);
  });

  test("deleteUser sends If-Match and query flags", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    await new OrchidClient({ fetch }).deleteUser({
      ...user,
      ifMatch: "*",
      deleteSubscriptions: true,
      notify: false,
      appType: "developerPortal",
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBeNull();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(url.searchParams.get("notify")).toBe("false");
    expect(url.searchParams.get("appType")).toBe("developerPortal");
  });

  test("updateUser PATCHes the JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    await new OrchidClient({ fetch }).updateUser({
      ...user,
      ifMatch: "*",
      body: { properties: { firstName: "renamed" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { firstName: "renamed" } });
  });

  test("createOrUpdateUser PUTs the body and omits If-Match when not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT, 201));
    const result = await new OrchidClient({ fetch }).createOrUpdateUser({
      ...user,
      body: {
        properties: { email: "a@b.com", firstName: "a", lastName: "b" },
      },
    });
    expect(result.name).toBe(USER_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { email: "a@b.com", firstName: "a", lastName: "b" },
    });
  });

  test("createOrUpdateUser forwards If-Match when supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT, 200));
    await new OrchidClient({ fetch }).createOrUpdateUser({
      ...user,
      ifMatch: "etag-2",
      notify: true,
      body: { properties: { email: "a@b.com", firstName: "a", lastName: "b" } },
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("notify")).toBe("true");
  });

  test("sendPasswordConfirmation POSTs to the confirmation path", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    await new OrchidClient({ fetch }).sendPasswordConfirmation({ ...user, appType: "portal" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${USER}/confirmations/password/send`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("appType")).toBe("portal");
  });

  test("generateSsoUrl returns the redirect value", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: "https://apimService1.portal.azure-api.net/signin-sso?token=abc" })
    );
    const result = await new OrchidClient({ fetch }).generateSsoUrl(user);
    expect(result.value).toBe("https://apimService1.portal.azure-api.net/signin-sso?token=abc");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${USER}/generateSsoUrl`);
  });

  test("listUserGroups pages groups of a user", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ properties: { displayName: "Developers", type: "system" } }], nextLink: "" })
    );
    const result = await new OrchidClient({ fetch }).listUserGroups({ ...user, top: 1 });
    expect(result.value?.[0]?.properties?.displayName).toBe("Developers");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${USER}/groups`);
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("listUserIdentities returns identity records", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ count: 1, value: [{ id: "086cf9", provider: "Microsoft" }] })
    );
    const result = await new OrchidClient({ fetch }).listUserIdentities(user);
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.provider).toBe("Microsoft");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${USER}/identities`);
  });

  test("listUserSubscriptions pages subscriptions of a user", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        value: [{ properties: { scope: "/products/1", state: "active", primaryKey: "k", secondaryKey: "s" } }],
      })
    );
    const result = await new OrchidClient({ fetch }).listUserSubscriptions({ ...user, skip: 2 });
    expect(result.value?.[0]?.properties?.state).toBe("active");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${USER}/subscriptions`);
    expect(url.searchParams.get("$skip")).toBe("2");
  });

  test("getSharedAccessToken POSTs the key type and expiry", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "userId1718&201904210044&token" }));
    const result = await new OrchidClient({ fetch }).getSharedAccessToken({
      ...user,
      body: { properties: { keyType: "primary", expiry: "2019-04-21T00:44:00Z" } },
    });
    expect(result.value).toBe("userId1718&201904210044&token");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { keyType: "primary", expiry: "2019-04-21T00:44:00Z" },
    });
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await new OrchidClient({ fetch }).listUsers(service, { apiVersion: "2020-06-01-preview" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe(
      "2020-06-01-preview"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(USER_PAGE)
    );
    const client = new OrchidClient({ fetch, baselineMs: 1, maxRetries: 2 });
    const result = await client.listUsers(service);
    expect(result).toEqual(USER_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baselineMs: 1, maxRetries: 1 });
    const error = await client.listUsers(service).catch((err: unknown) => err);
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
    await expect(client.listUsers(service)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listUsers(service)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getUser({ ...user, resourceGroupName: "../other" })).rejects.toThrow(
      "Invalid resourceGroupName"
    );
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listUsers({ ...service, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listUsers(service)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listUsers(service, { signal: controller.signal })).rejects.toThrow(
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
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call with paging", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "user_list_by_service");
    if (!tool) {
      throw new Error("user_list_by_service tool missing");
    }
    const result = await tool.handler({ ...service, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get handler returns the user contract", async () => {
    const { fetch } = mockFetch(() => json(USER_CONTRACT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_get", user);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(USER_ID);
  });

  test("create-or-update handler forwards properties and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_create_or_update", {
      ...user,
      ifMatch: "*",
      body: {
        properties: { email: "a@b.com", firstName: "a", lastName: "b", state: "active" },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { email: "a@b.com", firstName: "a", lastName: "b", state: "active" },
    });
  });

  test("delete handler returns a confirmation payload", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_delete", { ...user, ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      deleted: true,
      userId: USER_ID,
    });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("entity-tag and update handlers execute against the service", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD" ? empty(200, { ETag: "etag-7" }) : empty(204)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tag = await server.callTool("user_get_entity_tag", user);
    expect(JSON.parse(tag.content[0]?.text ?? "{}").etag).toBe("etag-7");
    const updated = await server.callTool("user_update", {
      ...user,
      ifMatch: "*",
      body: { properties: { firstName: "renamed" } },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}").updated).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "PATCH"]);
  });

  test("sso, confirmation, group, identity, subscription and token handlers execute", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "POST" && url.pathname.endsWith("/token")) {
        return json({ value: "token-value" });
      }
      if (init?.method === "POST" && url.pathname.endsWith("/generateSsoUrl")) {
        return json({ value: "https://portal/signin-sso?token=abc" });
      }
      if (init?.method === "POST") {
        return empty(204);
      }
      if (url.pathname.endsWith("/groups")) {
        return json({ value: [{ properties: { displayName: "Developers" } }] });
      }
      if (url.pathname.endsWith("/identities")) {
        return json({ count: 1, value: [{ id: "086cf9", provider: "Microsoft" }] });
      }
      return json({ value: [{ properties: { scope: "/apis", state: "active" } }] });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));

    const sso = await server.callTool("user_generate_sso_url", user);
    expect(JSON.parse(sso.content[0]?.text ?? "{}").value).toBe(
      "https://portal/signin-sso?token=abc"
    );

    const confirmation = await server.callTool("user_confirmation_password_send", user);
    expect(JSON.parse(confirmation.content[0]?.text ?? "{}").sent).toBe(true);

    const groups = await server.callTool("user_group_list", user);
    expect(JSON.parse(groups.content[0]?.text ?? "{}").value).toHaveLength(1);

    const identities = await server.callTool("user_identities_list", user);
    expect(JSON.parse(identities.content[0]?.text ?? "{}").count).toBe(1);

    const subscriptions = await server.callTool("user_subscription_list", user);
    expect(JSON.parse(subscriptions.content[0]?.text ?? "{}").value).toHaveLength(1);

    const token = await server.callTool("user_get_shared_access_token", {
      ...user,
      body: { properties: { keyType: "secondary", expiry: "2019-04-21T00:44:00Z" } },
    });
    expect(JSON.parse(token.content[0]?.text ?? "{}").value).toBe("token-value");

    expect(calls).toHaveLength(6);
  });

  test("handler validates input against the strict schema", async () => {
    const { fetch } = mockFetch(() => json(USER_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("user_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("user_get", user);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
