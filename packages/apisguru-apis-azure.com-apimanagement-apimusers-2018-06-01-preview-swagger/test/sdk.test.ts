import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CREATE_BODY,
  GROUP_COLLECTION,
  IDENTITY_COLLECTION,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SSO_RESULT,
  SUBSCRIPTION_COLLECTION,
  TOKEN_BODY,
  TOKEN_RESULT,
  USER_COLLECTION,
  USER_CONTRACT,
  USER_PARAMS,
  USER_PATH,
  USERS_TEMPLATE,
  USER_TEMPLATE,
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
  `HEAD ${USER_TEMPLATE}`,
  `PATCH ${USER_TEMPLATE}`,
  `PUT ${USER_TEMPLATE}`,
  `POST ${USER_TEMPLATE}/confirmations/password/send`,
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
  test("userListByService sends paging query, expandGroups, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.userListByService(
      SERVICE_PARAMS,
      { top: 10, skip: 5, filter: "name eq 'a'", expandGroups: true }
    );
    expect(result).toEqual(USER_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`${SERVICE_PATH}/users`);
    expect(call?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.url.searchParams.get("expandGroups")).toBe("true");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("userGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.userGet({ ...USER_PARAMS, userId: "user id" });
    expect(result).toEqual(USER_CONTRACT);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${USER_PARAMS.subscriptionId}/resourceGroups/${USER_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${USER_PARAMS.serviceName}/users/user%20id`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("userCreateOrUpdate PUTs the JSON body with an optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT, 201));
    const client = new OrchidClient({ fetch });
    await client.userCreateOrUpdate(USER_PARAMS, CREATE_BODY, "*");
    await client.userCreateOrUpdate(USER_PARAMS, CREATE_BODY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
    expect(calls[1]?.headers.get("If-Match")).toBeNull();
  });

  test("userGetEntityTag issues a HEAD request and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = new OrchidClient({ fetch });
    await expect(client.userGetEntityTag(USER_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(USER_PATH);
  });

  test("userDelete forwards If-Match, deleteSubscriptions and notify", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.userDelete(USER_PARAMS, "*", { deleteSubscriptions: true, notify: false });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(calls[0]?.url.searchParams.get("notify")).toBe("false");
  });

  test("nested user routes hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/groups")) return json(GROUP_COLLECTION);
      if (url.pathname.endsWith("/identities")) return json(IDENTITY_COLLECTION);
      return json(SUBSCRIPTION_COLLECTION);
    });
    const client = new OrchidClient({ fetch });
    const groups = await client.userGroupList(USER_PARAMS, { top: 1 });
    const identities = await client.userIdentitiesList(USER_PARAMS);
    const subscriptions = await client.userSubscriptionList(USER_PARAMS, { skip: 2 });
    expect(groups).toEqual(GROUP_COLLECTION);
    expect(identities).toEqual(IDENTITY_COLLECTION);
    expect(subscriptions).toEqual(SUBSCRIPTION_COLLECTION);
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/groups`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("1");
    expect(calls[1]?.url.pathname).toBe(`${USER_PATH}/identities`);
    expect(calls[2]?.url.pathname).toBe(`${USER_PATH}/subscriptions`);
    expect(calls[2]?.url.searchParams.get("$skip")).toBe("2");
  });

  test("userGenerateSsoUrl and userGetSharedAccessToken POST to their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/token") ? json(TOKEN_RESULT) : json(SSO_RESULT)
    );
    const client = new OrchidClient({ fetch });
    const sso = await client.userGenerateSsoUrl(USER_PARAMS);
    const token = await client.userGetSharedAccessToken(USER_PARAMS, TOKEN_BODY);
    expect(sso.value).toBe(SSO_RESULT.value);
    expect(token).toEqual(TOKEN_RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/generateSsoUrl`);
    expect(calls[1]?.url.pathname).toBe(`${USER_PATH}/token`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(TOKEN_BODY);
  });

  test("userConfirmationPasswordSend posts without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.userConfirmationPasswordSend(USER_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/confirmations/password/send`);
    expect(calls[0]?.body).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(USER_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.userGet(USER_PARAMS)).resolves.toEqual(USER_CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.userGet(USER_PARAMS).catch((err: unknown) => err);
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
    await expect(client.userDelete(USER_PARAMS, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.userGet(USER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.userDelete(USER_PARAMS, "*")).resolves.toBeUndefined();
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
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(USER_CONTRACT));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.userGet(USER_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.userGet(USER_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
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

  test("user_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(USER_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "user_list_by_service");
    if (!tool) {
      throw new Error("user_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USER_COLLECTION));
  });

  test("user_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("user_get", { ...USER_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_get", USER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

    test("user_get_shared_access_token forwards the token body", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_get_shared_access_token", { ...USER_PARAMS, body: TOKEN_BODY });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${USER_PATH}/token`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(TOKEN_BODY);
  });

  test("user_update forwards the body and ifMatch header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_update", {
      ...USER_PARAMS,
      ifMatch: "*",
      body: { properties: { note: "updated note" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { note: "updated note" } });
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
