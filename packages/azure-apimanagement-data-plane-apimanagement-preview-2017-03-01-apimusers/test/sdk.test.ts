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
  UserListInput,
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

const USERS_PATH = "/users";
const USER_PATH = `${USERS_PATH}/{uid}`;
const UID = "5931a75ae4bbd512a88c680b";

const USER = {
  id: `/users/${UID}`,
  firstName: "foo",
  lastName: "bar",
  email: "foobar@outlook.com",
  identities: [{ id: "foobar@outlook.com", provider: "Basic" }],
  registrationDate: "2017-06-02T17:58:50.357Z",
  state: "active" as const,
};

const USER_COLLECTION = { nextLink: "", value: [USER], count: 1 };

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
  test("SDK_ENDPOINTS covers all 10 user operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const expected of [
      `GET ${USERS_PATH}`,
      `GET ${USER_PATH}`,
      `PUT ${USER_PATH}`,
      `PATCH ${USER_PATH}`,
      `DELETE ${USER_PATH}`,
      `POST ${USER_PATH}/generateSsoUrl`,
      `GET ${USER_PATH}/groups`,
      `GET ${USER_PATH}/subscriptions`,
      `GET ${USER_PATH}/identities`,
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
    expect(buildPath(USER_PATH, { uid: UID })).toBe(`/users/${UID}`);
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath(USER_PATH, {})).toThrow("Missing required path parameter: uid");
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
    const result = await client.listUsers({ top: 10, skip: 2, filter: "state eq 'active'" });

    expect(result.value?.[0]?.email).toBe("foobar@outlook.com");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/users");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
  });

  test("getUser returns the user contract", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getUser({ uid: UID });

    expect(result.email).toBe("foobar@outlook.com");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/users/${UID}`);
  });

  test("createOrUpdateUser PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(USER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { email: "a@b.com", firstName: "a", lastName: "b" };
    const result = await client.createOrUpdateUser({ uid: UID, body });

    expect(result.firstName).toBe("foo");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("updateUser PATCHes with an If-Match header", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateUser({ uid: UID, ifMatch: "*", body: { lastName: "baz" } });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("*");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ lastName: "baz" }));
  });

  test("updateUser rejects a missing body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const params = { uid: UID, ifMatch: "*" } as unknown as Parameters<typeof client.updateUser>[0];

    await expect(client.updateUser(params)).rejects.toThrow("body is required");
    expect(mock.calls.length).toBe(0);
  });

  test("deleteUser sends If-Match, deleteSubscriptions and notify", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteUser({ uid: UID, ifMatch: "*", deleteSubscriptions: "True", notify: "False" });

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(new URL(call?.url ?? "").searchParams.get("deleteSubscriptions")).toBe("True");
    expect(new URL(call?.url ?? "").searchParams.get("notify")).toBe("False");
  });

  test("generateSsoUrl POSTs to the generateSsoUrl sub-resource", async () => {
    const mock = makeFetch([jsonResponse({ value: "https://portal/signin-sso?token=abc" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.generateSsoUrl({ uid: UID });

    expect(result.value).toStartWith("https://portal/signin-sso");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/users/${UID}/generateSsoUrl`);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("listUserGroups, listUserSubscriptions and listUserIdentities hit their sub-resources", async () => {
    const mock = makeFetch([
      jsonResponse({ nextLink: "", value: [{ name: "g1" }] }),
      jsonResponse({ nextLink: "", value: [{ name: "s1", state: "active" }] }),
      jsonResponse({ count: 1, nextLink: "", value: [{ id: "x", provider: "Microsoft" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const groups = await client.listUserGroups({ uid: UID, top: 5 });
    const subscriptions = await client.listUserSubscriptions({ uid: UID });
    const identities = await client.listUserIdentities({ uid: UID });

    expect(groups.value?.[0]?.name).toBe("g1");
    expect(subscriptions.value?.[0]?.state).toBe("active");
    expect(identities.count).toBe(1);
    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(`/users/${UID}/groups`);
    expect(paths[1]).toBe(`/users/${UID}/subscriptions`);
    expect(paths[2]).toBe(`/users/${UID}/identities`);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("getSharedAccessToken POSTs the token parameters", async () => {
    const mock = makeFetch([jsonResponse({ value: "token==" })]);
    const client = createClient({ fetch: mock.fetch });
    const body = { keyType: "primary" as const, expiry: "2017-05-13T10:39:00Z" };
    const result = await client.getSharedAccessToken({ uid: UID, body });

    expect(result.value).toBe("token==");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/users/${UID}/token`);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(USER_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listUsers({});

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

    await expect(client.getUser({ uid: UID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getUser({ uid: UID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listUsers({})).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty uid before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getUser({ uid: "" })).rejects.toThrow("uid is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.getUser({ uid: UID })).rejects.toThrow("Invalid CRLF sequence in x-test header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(USER)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getUser({ uid: UID })).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom baseUrl and base path", async () => {
    const mock = makeFetch([jsonResponse(USER_COLLECTION)]);
    const client = new ApiManagementUsersClient({ fetch: mock.fetch, baseUrl: "https://example.test/azure" });
    await client.listUsers({});

    expect(mock.calls[0]?.url).toStartWith("https://example.test/azure/users");
  });
});

describe("MCP tool handlers", () => {
  test("apim_users_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(USER_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "apim_users_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ top: 3 });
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
    const entry = tools.find((candidate) => candidate.name === "apim_users_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ uid: UID });
    expect(result).toEqual(USER);
  });

  test("apim_users_create_or_update handler sends the create body", async () => {
    const mock = makeFetch([jsonResponse(USER, 200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "apim_users_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const body = { email: "a@b.com", firstName: "a", lastName: "b" };
    const result = await entry.handler({ uid: UID, body });
    expect(result).toBeDefined();
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("apim_users_update handler reports success and forwards If-Match", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "apim_users_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ uid: UID, ifMatch: '"etag"', body: { note: "n" } });
    expect(result).toEqual({ updated: true });
    expect(mock.calls[0]?.headers.get("If-Match")).toBe('"etag"');
  });

  test("apim_users_delete handler reports success", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "apim_users_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ uid: UID, ifMatch: "*" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("apim_users_get_shared_access_token handler POSTs to /token", async () => {
    const mock = makeFetch([jsonResponse({ value: "tok" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "apim_users_get_shared_access_token");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      uid: UID,
      body: { keyType: "secondary", expiry: "2017-05-13T10:39:00Z" },
    });
    expect(result).toEqual({ value: "tok" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/users/${UID}/token`);
  });

  test("MCP tool schemas enforce the documented required parameters", () => {
    const tools = createTools({ fetch: makeFetch([]).fetch });
    for (const entry of tools) {
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(entry.method);
      if (entry.path.includes("{uid}")) {
        expect(entry.inputSchema.safeParse({}).success).toBe(false);
      } else {
        expect(entry.inputSchema.safeParse({}).success).toBe(true);
      }
    }
  });
});

describe("Zod schemas", () => {
  test("UserListInput rejects unknown properties", () => {
    expect(UserListInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(UserListInput.safeParse({ top: 1 }).success).toBe(true);
  });

  test("UserListInput rejects a non-integer top", () => {
    expect(UserListInput.safeParse({ top: 1.5 }).success).toBe(false);
  });

  test("UserDeleteInput requires If-Match", () => {
    expect(UserDeleteInput.safeParse({ uid: UID }).success).toBe(false);
    expect(UserDeleteInput.safeParse({ uid: UID, ifMatch: "*" }).success).toBe(true);
  });

  test("UserUpdateInput requires the body", () => {
    expect(UserUpdateInput.safeParse({ uid: UID, ifMatch: "*" }).success).toBe(false);
    expect(UserUpdateInput.safeParse({ uid: UID, ifMatch: "*", body: {} }).success).toBe(true);
  });

  test("UserGetSharedAccessTokenInput validates keyType and expiry", () => {
    expect(
      UserGetSharedAccessTokenInput.safeParse({ uid: UID, body: { keyType: "primary" } }).success
    ).toBe(false);
    expect(
      UserGetSharedAccessTokenInput.safeParse({
        uid: UID,
        body: { keyType: "invalid", expiry: "2017-05-13T10:39:00Z" },
      }).success
    ).toBe(false);
    expect(
      UserGetSharedAccessTokenInput.safeParse({
        uid: UID,
        body: { keyType: "primary", expiry: "2017-05-13T10:39:00Z" },
      }).success
    ).toBe(true);
  });
});
