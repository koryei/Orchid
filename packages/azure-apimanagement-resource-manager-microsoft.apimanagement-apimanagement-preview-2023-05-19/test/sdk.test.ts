import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  UserClient,
  createClient,
  type ClientOptions,
  type UserContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string | undefined;
}

interface Mock {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

const USER_ID = "5931a75ae4bbd512288c680b";
const SID = "5a14c6b6e4bbd5e6c8c4a1c0";
const USERS_PREFIX =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/users";
const USERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER_TEMPLATE = `${USERS_TEMPLATE}/{userId}`;

const servers: Mock[] = [];

function startMock(handler: (call: Recorded, index: number) => Response): Mock {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const text = await request.text();
      const call: Recorded = {
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body: text.length > 0 ? text : undefined,
      };
      calls.push(call);
      return handler(call, calls.length);
    },
  });
  const mock: Mock = {
    baseUrl: `http://localhost:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function options(mock: Mock, overrides: Partial<ClientOptions> = {}): ClientOptions {
  return {
    baseUrl: mock.baseUrl,
    subscriptionId: "subid",
    resourceGroupName: "rg1",
    serviceName: "apimService1",
    maxRetries: 0,
    ...overrides,
  };
}

function client(mock: Mock, overrides: Partial<ClientOptions> = {}): UserClient {
  return new UserClient(options(mock, overrides));
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(`GET ${USERS_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${USER_TEMPLATE}`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}`);
    expect(keys).toContain(`PUT ${USER_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${USER_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${USER_TEMPLATE}`);
    expect(keys).toContain(`POST ${USER_TEMPLATE}/generateSsoUrl`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}/groups`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}/subscriptions`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}/subscriptions/{sid}`);
    expect(keys).toContain(`GET ${USER_TEMPLATE}/identities`);
    expect(keys).toContain(`POST ${USER_TEMPLATE}/token`);
    expect(keys).toContain(`POST ${USER_TEMPLATE}/confirmations/password/send`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP tools mirror the manifest with strict schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});

describe("UserClient against a live mock server", () => {
  test("listUsers forwards OData paging, expandGroups and api-version", async () => {
    const payload = { value: [{ name: "1", properties: { email: "admin@live.com" } }], nextLink: "" };
    const mock = startMock(() => json(payload));
    const result = await client(mock).listUsers({
      filter: "state eq 'active'",
      top: 5,
      skip: 2,
      expandGroups: true,
    });
    expect(result).toEqual(payload);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(USERS_PREFIX);
    expect(call?.search.get("$filter")).toBe("state eq 'active'");
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.search.get("expandGroups")).toBe("true");
    expect(call?.search.get("api-version")).toBe("2023-05-01-preview");
  });

  test("getUser, getUserEntityTag and createOrUpdateUser hit the user resource", async () => {
    const user: UserContract = { name: USER_ID, properties: { email: "foobar@outlook.com", state: "active" } };
    const mock = startMock((call) => {
      if (call.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"5d1b1c40"' } });
      }
      return json(user, call.method === "PUT" ? 201 : 200);
    });
    const sdk = client(mock, { accessToken: "static-token" });
    const fetched = await sdk.getUser(USER_ID);
    const tag = await sdk.getUserEntityTag(USER_ID);
    const created = await sdk.createOrUpdateUser(
      USER_ID,
      { properties: { email: "foobar@outlook.com", firstName: "foo", lastName: "bar" } },
      { ifMatch: "*", notify: true }
    );
    expect(fetched).toEqual(user);
    expect(tag.etag).toBe('"5d1b1c40"');
    expect(created).toEqual(user);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
    expect(mock.calls[1]?.method).toBe("HEAD");
    expect(mock.calls[2]?.method).toBe("PUT");
    expect(mock.calls[2]?.headers.get("If-Match")).toBe("*");
    expect(mock.calls[2]?.headers.get("Content-Type")).toBe("application/json");
    expect(mock.calls[2]?.search.get("notify")).toBe("true");
  });

  test("updateUser and deleteUser send If-Match plus query flags", async () => {
    const mock = startMock((call) =>
      call.method === "DELETE" ? new Response(null, { status: 204 }) : new Response(null, { status: 200 })
    );
    const sdk = client(mock);
    await sdk.updateUser(USER_ID, { properties: { firstName: "foo" } }, "*");
    await sdk.deleteUser(USER_ID, { ifMatch: "*", deleteSubscriptions: true, notify: false });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("*");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ properties: { firstName: "foo" } }));
    expect(mock.calls[1]?.method).toBe("DELETE");
    expect(mock.calls[1]?.search.get("deleteSubscriptions")).toBe("true");
    expect(mock.calls[1]?.search.get("notify")).toBe("false");
  });

  test("subscription, identity, group and token operations resolve their sub-paths", async () => {
    const mock = startMock((call) => {
      if (call.pathname.endsWith("/identities")) {
        return json({ count: 1, value: [{ id: "admin@live.com", provider: "Azure" }] });
      }
      if (call.pathname.endsWith("/groups")) {
        return json({ value: [{ name: "g1", properties: { displayName: "Developers" } }] });
      }
      if (call.pathname.endsWith("/token")) {
        return json({ value: "token-value" });
      }
      if (call.pathname.endsWith(`/${SID}`)) {
        return json({ name: SID, properties: { scope: "/apis", state: "active" } });
      }
      return json({ value: [{ name: "s1" }] });
    });
    const sdk = client(mock);
    const identities = await sdk.listUserIdentities(USER_ID);
    const groups = await sdk.listUserGroups(USER_ID, { top: 1 });
    const subscriptions = await sdk.listUserSubscriptions(USER_ID);
    const subscription = await sdk.getUserSubscription(USER_ID, SID);
    const token = await sdk.getSharedAccessToken(USER_ID, {
      properties: { keyType: "primary", expiry: "2024-04-21T00:44:00Z" },
    });
    expect(identities.value?.[0]?.provider).toBe("Azure");
    expect(groups.value?.[0]?.properties?.displayName).toBe("Developers");
    expect(subscriptions.value?.[0]?.name).toBe("s1");
    expect(subscription.properties?.state).toBe("active");
    expect(token.value).toBe("token-value");
    expect(mock.calls[3]?.pathname).toBe(`${USERS_PREFIX}/${USER_ID}/subscriptions/${SID}`);
    expect(mock.calls[4]?.body).toContain('"keyType":"primary"');
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const mock = startMock((_call, index) =>
      index === 1 ? json({ error: { message: "throttled" } }, 429, { "Retry-After": "0" }) : json({ name: USER_ID })
    );
    const result = await client(mock, { maxRetries: 2, baseDelayMs: 1 }).getUser(USER_ID);
    expect(result.name).toBe(USER_ID);
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and parsed body after retries", async () => {
    const mock = startMock(() => json({ error: { code: "Unavailable" } }, 503));
    const error = await client(mock, { maxRetries: 1, baseDelayMs: 1 })
      .getUser(USER_ID)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("blocks path traversal, CRLF injection and unsupported protocols", async () => {
    const mock = startMock(() => json({}));
    const sdk = client(mock);
    expect(() => sdk.buildUrl(`${USERS_PREFIX}/{userId}`, { userId: "../../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => sdk.buildUrl(`${USERS_PREFIX}/{userId}`)).toThrow("Missing required path parameter");
    expect(() => client(mock, { baseUrl: "ftp://example.test" }).buildUrl(USERS_PREFIX)).toThrow(
      "Unsupported protocol"
    );
    await expect(sdk.deleteUser(USER_ID, { ifMatch: "*\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(createClient(options(mock))).toBeInstanceOf(UserClient);
  });
});

describe("MCP server handlers", () => {
  test("user_get executes the SDK call and returns JSON text", async () => {
    const mock = startMock(() => json({ name: USER_ID, properties: { email: "foobar@outlook.com" } }));
    const tools = createMcpTools(client(mock));
    const tool = tools.find((entry) => entry.name === "user_get");
    if (!tool) {
      throw new Error("user_get tool missing");
    }
    const result = await tool.handler({ userId: USER_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("foobar@outlook.com");
  });

  test("user_create_or_update validates input and reports HTTP failures", async () => {
    const mock = startMock(() => json({ error: { message: "conflict" } }, 409));
    const server = createMcpServer(client(mock));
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

  test("user_subscription_get handler returns the subscription entity", async () => {
    const mock = startMock(() => json({ name: SID, properties: { scope: "/apis", state: "active" } }));
    const server = createMcpServer(client(mock));
    const result = await server.callTool("user_subscription_get", { userId: USER_ID, sid: SID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain('"state":"active"');
    expect(mock.calls[0]?.pathname).toBe(`${USERS_PREFIX}/${USER_ID}/subscriptions/${SID}`);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const mock = startMock(() => json({}));
    const server = createMcpServer(client(mock));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-19"
    );
  });
});
