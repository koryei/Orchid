import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  GROUP_COLLECTION,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SSO_URL_RESULT,
  SUBSCRIPTION_COLLECTION,
  TOKEN_PARAMS,
  TOKEN_RESULT,
  UID,
  USER_COLLECTION,
  USER_CONTRACT,
  USER_IDENTITY_COLLECTION,
  USER_PARAMS,
  USER_PATH,
  USER_TEMPLATE,
  USERS_TEMPLATE,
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
  `GET ${USERS_TEMPLATE}`,
  `DELETE ${USER_TEMPLATE}`,
  `GET ${USER_TEMPLATE}`,
  `PATCH ${USER_TEMPLATE}`,
  `PUT ${USER_TEMPLATE}`,
  `POST ${USER_TEMPLATE}/generateSsoUrl`,
  `GET ${USER_TEMPLATE}/groups`,
  `GET ${USER_TEMPLATE}/identities`,
  `GET ${USER_TEMPLATE}/subscriptions`,
  `POST ${USER_TEMPLATE}/token`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("usersListByService sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.usersListByService(SERVICE_PARAMS, { top: 10, skip: 5, filter: "state eq 'Active'" });
    expect(result).toEqual(USER_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`${SERVICE_PATH}/users`);
    expect(call?.url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("state eq 'Active'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("usersGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.usersGet(USER_PARAMS);
    expect(result).toEqual(USER_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(USER_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("usersDelete sends If-Match and the deleteSubscriptions flag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.usersDelete(USER_PARAMS, "*", true);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(USER_PATH);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.searchParams.get("deleteSubscriptions")).toBe("true");
  });

  test("usersUpdate PATCHes the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.usersUpdate(USER_PARAMS, { firstName: "Grace", state: "Blocked" }, "etag-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ firstName: "Grace", state: "Blocked" });
  });

  test("usersCreateOrUpdate PUTs the create parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.usersCreateOrUpdate(USER_PARAMS, {
      email: "ada@example.test",
      firstName: "Ada",
      lastName: "Lovelace",
      password: "s3cret",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(USER_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}").email).toBe("ada@example.test");
  });

  test("usersGenerateSsoUrl POSTs to the nested SSO path", async () => {
    const { fetch, calls } = mockFetch(() => json(SSO_URL_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.usersGenerateSsoUrl(USER_PARAMS);
    expect(result).toEqual(SSO_URL_RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/generateSsoUrl`);
  });

  test("userGroupsListByUsers and userSubscriptionsListByUsers hit their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/groups") ? json(GROUP_COLLECTION) : json(SUBSCRIPTION_COLLECTION)
    );
    const client = new OrchidClient({ fetch });
    const groups = await client.userGroupsListByUsers(USER_PARAMS);
    const subscriptions = await client.userSubscriptionsListByUsers(USER_PARAMS, { top: 1 });
    expect(groups).toEqual(GROUP_COLLECTION);
    expect(subscriptions).toEqual(SUBSCRIPTION_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/groups`);
    expect(calls[1]?.url.pathname).toBe(`${USER_PATH}/subscriptions`);
    expect(calls[1]?.url.searchParams.get("$top")).toBe("1");
  });

  test("userIdentitiesListByUsers returns the identity collection", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_IDENTITY_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.userIdentitiesListByUsers(USER_PARAMS);
    expect(result).toEqual(USER_IDENTITY_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/identities`);
  });

  test("usersGetSharedAccessToken POSTs the token parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.usersGetSharedAccessToken(USER_PARAMS, TOKEN_PARAMS);
    expect(result).toEqual(TOKEN_RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/token`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(TOKEN_PARAMS);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(USER_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.usersGet(USER_PARAMS)).resolves.toEqual(USER_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.usersGet(USER_PARAMS).catch((err: unknown) => err);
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
    await expect(client.usersDelete(USER_PARAMS, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.usersGet(USER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.usersDelete(USER_PARAMS, "*")).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(USER_CONTRACT));
    const client = new OrchidClient({ fetch });
    await expect(
      client.usersDelete(USER_PARAMS, "*\r\nX-Injected: 1")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.usersGet(USER_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("encodes the uid path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT));
    const client = new OrchidClient({ fetch });
    await client.usersGet({ ...USER_PARAMS, uid: "user with space" });
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/users/user%20with%20space`);
    expect(UID).toBe("57f2af53bb17172280f44057");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("users_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(USER_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "users_list_by_service");
    if (!tool) {
      throw new Error("users_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USER_COLLECTION));
  });

  test("users_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("users_get", { ...USER_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("users_get", USER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("users_get_shared_access_token forwards the token parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("users_get_shared_access_token", {
      ...USER_PARAMS,
      body: TOKEN_PARAMS,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/token`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(TOKEN_PARAMS);
  });

  test("users_delete forwards ifMatch and deleteSubscriptions", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("users_delete", {
      ...USER_PARAMS,
      ifMatch: "*",
      deleteSubscriptions: false,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.searchParams.get("deleteSubscriptions")).toBe("false");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
