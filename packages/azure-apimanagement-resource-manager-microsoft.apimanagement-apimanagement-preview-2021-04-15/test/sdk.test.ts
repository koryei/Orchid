import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  UserClient,
  createClient,
  type ClientOptions,
  type FetchLike,
  type UserContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const BASE_OPTIONS: ClientOptions = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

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

function client(fetchImpl: FetchLike, overrides: Partial<ClientOptions> = {}): UserClient {
  return new UserClient({ ...BASE_OPTIONS, fetch: fetchImpl, maxRetries: 0, ...overrides });
}

const USER_ID = "5931a75ae4bbd512288c680b";
const SID = "sub-1";
const USERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER_TEMPLATE = `${USERS_TEMPLATE}/{userId}`;
const USER_PREFIX =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/users";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(`GET ${USERS_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${USER_TEMPLATE}`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${USER_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${USER_TEMPLATE}`);
    expect(keys).toContain(`PUT ${USER_TEMPLATE}`);
    expect(keys).toContain(`POST ${USER_TEMPLATE}/confirmations/password/send`);
    expect(keys).toContain(`POST ${USER_TEMPLATE}/generateSsoUrl`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}/groups`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}/identities`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}/subscriptions`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}/subscriptions/{sid}`);
    expect(keys).toContain(`POST ${USER_TEMPLATE}/token`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("UserClient", () => {
  test("listUsers forwards OData paging, expandGroups and api-version", async () => {
    const payload = { value: [{ name: "1", properties: { email: "admin@live.com" } }], nextLink: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await client(fetch).listUsers({ filter: "state eq 'active'", top: 5, skip: 2, expandGroups: true });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(USER_PREFIX);
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
  });

  test("getUser resolves the userId path parameter", async () => {
    const user: UserContract = { name: USER_ID, properties: { email: "foobar@outlook.com", state: "active" } };
    const { fetch, calls } = mockFetch(() => json(user));
    const result = await client(fetch).getUser(USER_ID);
    expect(result).toEqual(user);
    expect(calls[0]?.url).toBe(`https://management.azure.com${USER_PREFIX}/${USER_ID}?api-version=2021-04-01-preview`);
  });

  test("createOrUpdateUser sends the JSON body, notify flag and optional If-Match header", async () => {
    const created: UserContract = { name: USER_ID, properties: { email: "foobar@outlook.com" } };
    const { fetch, calls } = mockFetch(() => json(created, 201, { ETag: "\"abc\"" }));
    const body = { properties: { email: "foobar@outlook.com", firstName: "foo", lastName: "bar" } };
    const result = await client(fetch).createOrUpdateUser(USER_ID, body, { ifMatch: "*", notify: true });
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(url.searchParams.get("notify")).toBe("true");
  });

  test("deleteUser sends If-Match, app-type header and query flags and tolerates empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    await client(fetch).deleteUser(USER_ID, {
      ifMatch: "*",
      deleteSubscriptions: true,
      notify: false,
      appType: "developerPortal",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("app-type")).toBe("developerPortal");
    expect(url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(url.searchParams.get("notify")).toBe("false");
  });

  test("getUserEntityTag reads the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"5d1b1c40\"" } }));
    const result = await client(fetch).getUserEntityTag(USER_ID);
    expect(result.etag).toBe("\"5d1b1c40\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("updateUser sends PATCH with If-Match and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: USER_ID }, 200));
    const result = await client(fetch).updateUser(USER_ID, { properties: { firstName: "foo" } }, "*");
    expect(result.name).toBe(USER_ID);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { firstName: "foo" } }));
  });

  test("getSharedAccessToken posts keyType and expiry", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "token-value" }));
    const result = await client(fetch).getSharedAccessToken(USER_ID, {
      properties: { keyType: "primary", expiry: "2019-04-21T00:44:00Z" },
    });
    expect(result.value).toBe("token-value");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain(`${USER_PREFIX}/${USER_ID}/token`);
    expect(calls[0]?.body).toContain("\"keyType\":\"primary\"");
  });

  test("generateSsoUrl and confirmation-send hit the right sub-paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: "https://portal/signin-sso?token=x" }) : new Response(null, { status: 204 })
    );
    const sdk = client(fetch);
    const sso = await sdk.generateSsoUrl(USER_ID);
    await sdk.sendUserConfirmationPassword(USER_ID);
    expect(sso.value).toBe("https://portal/signin-sso?token=x");
    expect(calls[0]?.url).toContain(`${USER_PREFIX}/${USER_ID}/generateSsoUrl`);
    expect(calls[1]?.url).toContain(`${USER_PREFIX}/${USER_ID}/confirmations/password/send`);
  });

  test("listUserGroups, listUserIdentities and listUserSubscriptions decode collections", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/groups")) {
        return json({ value: [{ name: "g1", properties: { displayName: "Developers" } }] });
      }
      if (url.pathname.endsWith("/identities")) {
        return json({ count: 1, value: [{ id: "admin@live.com", provider: "Azure" }] });
      }
      return json({ value: [{ name: "s1", properties: { scope: "/apis", state: "active" } }] });
    });
    const sdk = client(fetch);
    const groups = await sdk.listUserGroups(USER_ID, { top: 1 });
    const identities = await sdk.listUserIdentities(USER_ID);
    const subscriptions = await sdk.listUserSubscriptions(USER_ID);
    expect(groups.value?.[0]?.properties?.displayName).toBe("Developers");
    expect(identities.value?.[0]?.provider).toBe("Azure");
    expect(subscriptions.value?.[0]?.properties?.state).toBe("active");
    expect(calls).toHaveLength(3);
  });

  test("getUserSubscription resolves both userId and sid", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SID, properties: { scope: "/apis", state: "active" } }));
    const result = await client(fetch).getUserSubscription(USER_ID, SID);
    expect(result.name).toBe(SID);
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${USER_PREFIX}/${USER_ID}/subscriptions/${SID}?api-version=2021-04-01-preview`
    );
  });

  test("sends a bearer token from a static token or async provider", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await client(fetch, { accessToken: "static-token" }).getUser(USER_ID);
    await client(fetch, { getAccessToken: () => "dynamic-token" }).getUser(USER_ID);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "throttled" } }, 429, { "Retry-After": "0" }) : json({ name: USER_ID })
    );
    const result = await client(fetch, { maxRetries: 2, baseDelayMs: 1 }).getUser(USER_ID);
    expect(result.name).toBe(USER_ID);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const error = await client(fetch, { maxRetries: 1, baseDelayMs: 1 })
      .getUser(USER_ID)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    await expect(client(fetch, { maxRetries: 3 }).getUser(USER_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch).getUser(USER_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(client(fetchImpl).getUser(USER_ID, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const sdk = client(globalThis.fetch);
    expect(() => sdk.buildUrl(`${USER_PREFIX}/{userId}`, { userId: "../../secrets" })).toThrow("Unsafe path parameter");
    expect(() => sdk.buildUrl(`${USER_PREFIX}/{userId}`, { userId: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => sdk.buildUrl(`${USER_PREFIX}/{userId}`)).toThrow("Missing required path parameter");
    expect(() => client(globalThis.fetch, { baseUrl: "ftp://example.test" }).buildUrl(USER_PREFIX)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(client(fetch).deleteUser(USER_ID, { ifMatch: "*\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("createClient factory requires subscription, resource group and service", () => {
    expect(createClient({ ...BASE_OPTIONS, fetch: globalThis.fetch })).toBeInstanceOf(UserClient);
    expect(() => new UserClient({ subscriptionId: "", resourceGroupName: "rg", serviceName: "svc" })).toThrow(
      "subscriptionId, resourceGroupName and serviceName are required"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("user_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ name: USER_ID, properties: { email: "foobar@outlook.com" } }));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "user_get");
    if (!tool) {
      throw new Error("user_get tool missing");
    }
    const result = await tool.handler({ userId: USER_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("foobar@outlook.com");
  });

  test("user_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "conflict" } }, 409));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("user_create_or_update", {
      userId: USER_ID,
      properties: { email: "x@y.z" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_create_or_update", {
      userId: USER_ID,
      properties: { email: "x@y.z", firstName: "foo", lastName: "bar" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("user_get_shared_access_token handler returns the token", async () => {
    const { fetch } = mockFetch(() => json({ value: "token-value" }));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("user_get_shared_access_token", {
      userId: USER_ID,
      expiry: "2019-04-21T00:44:00Z",
      keyType: "secondary",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: "token-value" }));
  });

  test("user_subscription_get handler resolves sid", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SID, properties: { scope: "/apis", state: "active" } }));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("user_subscription_get", { userId: USER_ID, sid: SID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain(SID);
    expect(calls[0]?.url).toContain(`/subscriptions/${SID}`);
  });

  test("user_get_entity_tag handler returns the raw ETag text", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"tag\"" } }));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "user_get_entity_tag");
    if (!tool) {
      throw new Error("user_get_entity_tag tool missing");
    }
    const result = await tool.handler({ userId: USER_ID });
    expect(result.content[0]?.text).toBe("\"tag\"");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(client(globalThis.fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
    expect(server.name).toBe("azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-15");
  });
});
