import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementUsersClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  UserDeleteInput,
  UserGetSharedAccessTokenInput,
  UserListByServiceInput,
  UserUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER_PATH = `${USERS_PATH}/{uid}`;

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg1", serviceName: "apimService1" };
const USER_SCOPE = { ...SCOPE, uid: "5931a75ae4bbd512a88c680b" };

const USER = {
  id: `/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/users/${USER_SCOPE.uid}`,
  name: USER_SCOPE.uid,
  properties: {
    email: "foobar@outlook.com",
    firstName: "foo",
    identities: [{ id: "foobar@outlook.com", provider: "Basic" }],
    lastName: "bar",
    registrationDate: "2017-06-02T17:58:50.357Z",
    state: "active",
  },
  type: "Microsoft.ApiManagement/service/users",
};

const USER_COLLECTION = { nextLink: "", value: [USER] };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 user operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const expected of [
      `GET ${USERS_PATH}`,
      `DELETE ${USER_PATH}`,
      `GET ${USER_PATH}`,
      `HEAD ${USER_PATH}`,
      `PATCH ${USER_PATH}`,
      `PUT ${USER_PATH}`,
      `POST ${USER_PATH}/generateSsoUrl`,
      `GET ${USER_PATH}/groups`,
      `GET ${USER_PATH}/identities`,
      `GET ${USER_PATH}/subscriptions`,
      `POST ${USER_PATH}/token`,
    ]) {
      expect(keys.has(expected)).toBe(true);
    }
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const entry of MCP_TOOLS) {
      expect(sdkKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("apim_users_get")?.path).toBe(USER_PATH);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(USER_PATH, USER_SCOPE)).toBe(
      `/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/users/${USER_SCOPE.uid}`
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath(USER_PATH, SCOPE)).toThrow("Missing required path parameter: uid");
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("abc")).toBe("abc");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ApiManagementUsersClient", () => {
  test("listUsers calls the collection endpoint with api-version and paging", async () => {
    const mock = makeFetch([jsonResponse(USER_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsers({ ...SCOPE, top: 10, skip: 2, filter: "state eq 'active'" });

    expect(result.value?.[0]?.properties?.email).toBe("foobar@outlook.com");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/users`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
  });

  test("getUser returns the user contract", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getUser(USER_SCOPE);

    expect(result.name).toBe(USER_SCOPE.uid);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith(`/users/${USER_SCOPE.uid}`);
  });

  test("getUserEntityTag reads the ETag header from a HEAD response", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: '"abc123"' })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getUserEntityTag(USER_SCOPE);

    expect(result.etag).toBe('"abc123"');
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateUser PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(USER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { email: "a@b.com", firstName: "a", lastName: "b" } };
    const result = await client.createOrUpdateUser({ ...USER_SCOPE, body });

    expect(result.name).toBe(USER_SCOPE.uid);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("updateUser PATCHes with an If-Match header", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateUser({ ...USER_SCOPE, ifMatch: "*", body: { properties: { lastName: "baz" } } });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("updateUser rejects a missing body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const params = { ...USER_SCOPE, ifMatch: "*" } as unknown as Parameters<typeof client.updateUser>[0];

    await expect(client.updateUser(params)).rejects.toThrow("body is required");
    expect(mock.calls.length).toBe(0);
  });

  test("deleteUser sends If-Match and deleteSubscriptions", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteUser({ ...USER_SCOPE, ifMatch: "*", deleteSubscriptions: true });

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(new URL(call?.url ?? "").searchParams.get("deleteSubscriptions")).toBe("true");
  });

  test("generateSsoUrl POSTs to the generateSsoUrl sub-resource", async () => {
    const mock = makeFetch([jsonResponse({ value: "https://portal/signin-sso?token=abc" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.generateSsoUrl(USER_SCOPE);

    expect(result.value).toStartWith("https://portal/signin-sso");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith(`/users/${USER_SCOPE.uid}/generateSsoUrl`);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("listUserGroups, listUserIdentities and listUserSubscriptions hit their sub-resources", async () => {
    const mock = makeFetch([
      jsonResponse({ nextLink: "", value: [{ name: "g1", properties: { displayName: "Developers" } }] }),
      jsonResponse({ count: 1, nextLink: "", value: [{ id: "x", provider: "Microsoft" }] }),
      jsonResponse({ nextLink: "", value: [{ name: "s1", properties: { state: "active" } }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const groups = await client.listUserGroups({ ...USER_SCOPE, top: 5 });
    const identities = await client.listUserIdentities(USER_SCOPE);
    const subscriptions = await client.listUserSubscriptions(USER_SCOPE);

    expect(groups.value?.[0]?.properties?.displayName).toBe("Developers");
    expect(identities.count).toBe(1);
    expect(subscriptions.value?.[0]?.properties?.state).toBe("active");
    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toEndWith("/groups");
    expect(paths[1]).toEndWith("/identities");
    expect(paths[2]).toEndWith("/subscriptions");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("getSharedAccessToken POSTs the token parameters", async () => {
    const mock = makeFetch([jsonResponse({ value: "token==" })]);
    const client = createClient({ fetch: mock.fetch });
    const body = { keyType: "primary" as const, expiry: "2017-05-13T10:39:00Z" };
    const result = await client.getSharedAccessToken({ ...USER_SCOPE, body });

    expect(result.value).toBe("token==");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/token");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(USER_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listUsers(SCOPE);

    expect(result.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getUser(USER_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getUser(USER_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listUsers(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty uid before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getUser({ ...USER_SCOPE, uid: "" })).rejects.toThrow("uid is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.getUser(USER_SCOPE)).rejects.toThrow("Invalid CRLF sequence in x-test header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getUser(USER_SCOPE)).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom baseUrl and base path", async () => {
    const mock = makeFetch([jsonResponse(USER_COLLECTION)]);
    const client = new ApiManagementUsersClient({ fetch: mock.fetch, baseUrl: "https://example.test/azure" });
    await client.listUsers(SCOPE);

    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/azure/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/users"
    );
  });
});

describe("MCP tool handlers", () => {
  test("apim_users_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(USER_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_users_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("apim_users_get handler returns the user contract", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_users_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(USER_SCOPE);
    expect(result).toEqual(USER);
  });

  test("apim_users_create_or_update handler sends the create body", async () => {
    const mock = makeFetch([jsonResponse(USER, 200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_users_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const body = { properties: { email: "a@b.com", firstName: "a", lastName: "b" } };
    const result = await entry.handler({ ...USER_SCOPE, body });
    expect(result).toBeDefined();
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("apim_users_delete handler reports success", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_users_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...USER_SCOPE, ifMatch: "*" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("apim_users_get_shared_access_token handler POSTs to /token", async () => {
    const mock = makeFetch([jsonResponse({ value: "tok" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_users_get_shared_access_token");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      ...USER_SCOPE,
      body: { keyType: "secondary", expiry: "2017-05-13T10:39:00Z" },
    });
    expect(result).toEqual({ value: "tok" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/token");
  });

  test("every MCP tool handler is wired to the SDK", async () => {
    const tools = createTools({ fetch: makeFetch([]).fetch });
    for (const entry of tools) {
      expect(entry.method).toBeOneOf(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]);
      expect(entry.inputSchema.safeParse({}).success).toBe(false);
    }
  });
});

describe("Zod schemas", () => {
  test("UserListByServiceInput rejects unknown properties", () => {
    expect(UserListByServiceInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
  });

  test("UserListByServiceInput rejects an empty service name", () => {
    expect(UserListByServiceInput.safeParse({ ...SCOPE, serviceName: "" }).success).toBe(false);
  });

  test("UserDeleteInput requires If-Match", () => {
    expect(UserDeleteInput.safeParse(USER_SCOPE).success).toBe(false);
    expect(UserDeleteInput.safeParse({ ...USER_SCOPE, ifMatch: "*" }).success).toBe(true);
  });

  test("UserUpdateInput requires the body", () => {
    expect(UserUpdateInput.safeParse({ ...USER_SCOPE, ifMatch: "*" }).success).toBe(false);
    expect(UserUpdateInput.safeParse({ ...USER_SCOPE, ifMatch: "*", body: {} }).success).toBe(true);
  });

  test("UserGetSharedAccessTokenInput validates keyType and expiry", () => {
    expect(
      UserGetSharedAccessTokenInput.safeParse({ ...USER_SCOPE, body: { keyType: "primary" } }).success
    ).toBe(false);
    expect(
      UserGetSharedAccessTokenInput.safeParse({
        ...USER_SCOPE,
        body: { keyType: "invalid", expiry: "2017-05-13T10:39:00Z" },
      }).success
    ).toBe(false);
    expect(
      UserGetSharedAccessTokenInput.safeParse({
        ...USER_SCOPE,
        body: { keyType: "primary", expiry: "2017-05-13T10:39:00Z" },
      }).success
    ).toBe(true);
  });
});
