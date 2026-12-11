import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://management.azure.test";
const SUB = "0000-sub";
const RG = "rg-1";
const SVC = "apim-1";
const UID = "user-1";

function makeClient(fetch: FetchLike): ApiManagementClient {
  return createClient({ baseUrl: BASE, fetch, subscriptionId: SUB, baseDelayMs: 1 });
}

describe("SDK endpoint manifest", () => {
  test("declares 13 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(13);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(13);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("covers every HTTP verb used by the OpenAPI document", () => {
    const methods = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "HEAD", "PATCH", "POST", "PUT"]);
  });
});

describe("ApiManagementClient", () => {
  test("lists users with OData query parameters and api-version", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [{ name: UID }, { name: "user-2" }], count: 2 }) },
    ]);
    const client = makeClient(fetch);
    const users = await client.listUsers(RG, SVC, { filter: "state eq 'active'", top: 5, skip: 0, expandGroups: true });
    expect(users.value?.length).toBe(2);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/users`
    );
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("reads the entity tag from a HEAD response", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, headers: { etag: "\"W/abc\"" } }]);
    const client = makeClient(fetch);
    const tag = await client.getUserEntityTag(RG, SVC, UID);
    expect(tag.etag).toBe("\"W/abc\"");
    expect(tag.status).toBe(200);
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.endsWith(`/users/${UID}?api-version=2023-03-01-preview`)).toBe(true);
  });

  test("creates or updates a user with a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch([
      {
        status: 201,
        body: JSON.stringify({ name: UID, email: "a@b.co" }),
        headers: { etag: "\"1\"", "content-type": "application/json" },
      },
    ]);
    const client = makeClient(fetch);
    const user = await client.createOrUpdateUser(
      RG,
      SVC,
      UID,
      { firstName: "Ada", lastName: "Lovelace", email: "a@b.co", password: "secret" },
      { notify: true, ifMatch: "\"0\"" }
    );
    expect(user.email).toBe("a@b.co");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.headers.get("if-match")).toBe("\"0\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "a@b.co",
      password: "secret",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("notify")).toBe("true");
  });

  test("patches and deletes a user with required If-Match headers", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: UID, note: "updated" }) },
      { status: 204, body: "" },
    ]);
    const client = makeClient(fetch);
    const updated = await client.updateUser(RG, SVC, UID, { note: "updated" }, "\"2\"");
    expect(updated.note).toBe("updated");
    await client.deleteUser(RG, SVC, UID, "\"3\"", { deleteSubscriptions: true, notify: false, appType: "portal" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("if-match")).toBe("\"3\"");
    const deleteUrl = new URL(calls[1]?.url ?? "");
    expect(deleteUrl.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(deleteUrl.searchParams.get("notify")).toBe("false");
    expect(deleteUrl.searchParams.get("appType")).toBe("portal");
  });

  test("generates an SSO url and a shared access token", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: "https://portal/sso?token=1" }) },
      { body: JSON.stringify({ value: "shared-token" }) },
    ]);
    const client = makeClient(fetch);
    const sso = await client.generateSsoUrl(RG, SVC, UID);
    expect(sso.value).toBe("https://portal/sso?token=1");
    const token = await client.getSharedAccessToken(RG, SVC, UID, {
      keyType: "primary",
      expiry: "2030-01-01T00:00:00Z",
    });
    expect(token.value).toBe("shared-token");
    expect(calls[0]?.url.endsWith(`/users/${UID}/generateSsoUrl?api-version=2023-03-01-preview`)).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}").keyType).toBe("primary");
  });

  test("lists groups, subscriptions, identities and a single subscription", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [{ displayName: "g1" }] }) },
      { body: JSON.stringify({ value: [{ displayName: "s1" }] }) },
      { body: JSON.stringify({ value: [{ provider: "Aad", id: "x" }] }) },
      { body: JSON.stringify({ name: "sid-1", state: "active" }) },
    ]);
    const client = makeClient(fetch);
    expect((await client.listUserGroups(RG, SVC, UID, { top: 1 })).value?.length).toBe(1);
    expect((await client.listUserSubscriptions(RG, SVC, UID, { filter: "state eq 'active'" })).value?.length).toBe(1);
    expect((await client.listUserIdentities(RG, SVC, UID)).value?.[0]?.provider).toBe("Aad");
    const subscription = await client.getUserSubscription(RG, SVC, UID, "sid-1");
    expect(subscription.state).toBe("active");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "GET"]);
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith(`/users/${UID}/subscriptions/sid-1`)).toBe(true);
  });

  test("sends the password confirmation notification", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const client = makeClient(fetch);
    await client.sendConfirmationPassword(RG, SVC, UID, { appType: "portal" });
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/users/${UID}/confirmations/password/send`)).toBe(true);
    expect(url.searchParams.get("appType")).toBe("portal");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "a b" }) }]);
    const client = makeClient(fetch);
    await client.getUser(RG, SVC, "a b");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/users/a%20b")).toBe(true);
    expect(() =>
      buildUrl(BASE, "/subscriptions/{subscriptionId}/users/{userId}", { subscriptionId: SUB, userId: "../admin" })
    ).toThrow();
    expect(() => buildUrl(BASE, "/users/{userId}", {})).toThrow("Missing path parameter");
  });

  test("retries 429 with Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ name: UID }) },
    ]);
    const client = makeClient(fetch);
    const user = await client.getUser(RG, SVC, UID);
    expect(user.name).toBe(UID);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch, calls } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) },
    ]);
    const client = makeClient(fetch);
    await expect(client.getUser(RG, SVC, "missing")).rejects.toBeInstanceOf(ApiError);
    expect(calls.length).toBe(1);
    try {
      await client.getUser(RG, SVC, "missing");
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: UID }) }]);
    const client = createClient({ baseUrl: BASE, fetch, subscriptionId: SUB, token: "abc.def" });
    await client.getUser(RG, SVC, UID);
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer abc.def");
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("requires a subscription id before issuing a request", () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    expect(() => client.getUser(RG, SVC, UID)).toThrow("Missing subscriptionId");
    expect(calls.length).toBe(0);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: BASE,
      fetch: hanging,
      subscriptionId: SUB,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getUser(RG, SVC, UID)).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: UID, email: "a@b.co" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch, subscriptionId: SUB });
    const result = await callTool("apim_getUser", { resourceGroupName: RG, serviceName: SVC, userId: UID }, context);
    expect(result).toEqual({ name: UID, email: "a@b.co" });
    expect(calls[0]?.url.endsWith(`/users/${UID}?api-version=2023-03-01-preview`)).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: BASE,
      fetch: mockFetch([{ body: "{}" }]).fetch,
      subscriptionId: SUB,
    });
    await expect(callTool("apim_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool("apim_getUser", { resourceGroupName: RG, serviceName: SVC, userId: "" }, context)
    ).rejects.toThrow();
    await expect(
      callTool("apim_getUser", { resourceGroupName: RG, serviceName: SVC, userId: UID, extra: 1 }, context)
    ).rejects.toThrow();
  });

  test("creates a user through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ name: UID }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch, subscriptionId: SUB });
    await callTool(
      "apim_createOrUpdateUser",
      {
        resourceGroupName: RG,
        serviceName: SVC,
        userId: UID,
        parameters: { firstName: "Ada", lastName: "Lovelace", email: "a@b.co" },
      },
      context
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").firstName).toBe("Ada");
  });

  test("lists tools for MCP discovery", async () => {
    const { listTools } = await import("../src/mcp.js");
    const listed = listTools();
    expect(listed.length).toBe(13);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
