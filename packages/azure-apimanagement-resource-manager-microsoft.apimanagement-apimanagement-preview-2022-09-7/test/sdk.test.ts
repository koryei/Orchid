import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const subscriptionId = "sub-123";
const resourceGroupName = "rg-orchid";
const serviceName = "apim-orchid";
const authorizationProviderId = "aad";
const authorizationId = "auth-1";
const authorizationAccessPolicyId = "policy-1";

const servicePath = `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.ApiManagement/service/${serviceName}`;
const providerPath = `${servicePath}/authorizationProviders/${authorizationProviderId}`;
const authorizationPath = `${providerPath}/authorizations/${authorizationId}`;
const accessPolicyPath = `${authorizationPath}/accessPolicies/${authorizationAccessPolicyId}`;

const serviceTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const providerTemplate = `${serviceTemplate}/authorizationProviders/{authorizationProviderId}`;

const baseParams = { subscriptionId, resourceGroupName, serviceName };
const providerParams = { ...baseParams, authorizationProviderId };
const authorizationParams = { ...providerParams, authorizationId };
const accessPolicyParams = { ...authorizationParams, authorizationAccessPolicyId };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain(`GET ${providerTemplate}`);
  });
});

describe("OrchidClient", () => {
  test("listAuthorizationProviders sends GET with api-version, OData params and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "aad" }], nextLink: "next" }));
    const client = new OrchidClient({ fetch, getToken: () => "token-abc" });
    const page = await client.listAuthorizationProviders({
      ...baseParams,
      filter: "name eq 'aad'",
      top: 5,
      skip: 10,
    });
    expect(page.value).toEqual([{ name: "aad" }]);
    expect(page.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(`${servicePath}/authorizationProviders`);
    expect(call?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'aad'");
    expect(call?.url.searchParams.get("$top")).toBe("5");
    expect(call?.url.searchParams.get("$skip")).toBe("10");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getAuthorizationProvider targets the provider path and resolves an async token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "aad", properties: { identityProvider: "aad" } }));
    const client = createClient({ fetch, getToken: async () => "async-token" });
    const provider = await client.getAuthorizationProvider(providerParams);
    expect(provider.name).toBe("aad");
    expect(calls[0]?.url.pathname).toBe(providerPath);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
  });

  test("createOrUpdateAuthorizationProvider PUTs a JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "aad" }, 201));
    const client = new OrchidClient({ fetch });
    const body: JsonObject = { properties: { identityProvider: "aad" } };
    await client.createOrUpdateAuthorizationProvider({
      ...providerParams,
      body,
      ifMatch: "W/\"etag-1\"",
    });
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.url.pathname).toBe(providerPath);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("If-Match")).toBe("W/\"etag-1\"");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("deleteAuthorizationProvider sends DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteAuthorizationProvider({ ...providerParams, ifMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(providerPath);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("listAuthorizations and listAuthorizationAccessPolicies use their nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listAuthorizations({ ...providerParams, top: 1 });
    await client.listAuthorizationAccessPolicies({ ...authorizationParams });
    expect(calls[0]?.url.pathname).toBe(`${providerPath}/authorizations`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("1");
    expect(calls[1]?.url.pathname).toBe(`${authorizationPath}/accessPolicies`);
  });

  test("getAuthorization, createOrUpdateAuthorization and deleteAuthorization hit the authorization path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json({ name: "auth-1" })
    );
    const client = new OrchidClient({ fetch });
    await client.getAuthorization(authorizationParams);
    await client.createOrUpdateAuthorization({ ...authorizationParams, body: { properties: {} } });
    await client.deleteAuthorization({ ...authorizationParams, ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === authorizationPath)).toBe(true);
  });

  test("postAuthorizationLoginLinks and confirmConsentCode POST their bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ postLoginRedirectUri: "https://example.test/redirect" }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const links = await client.postAuthorizationLoginLinks({
      ...authorizationParams,
      body: { postLoginRedirectUri: "https://example.test/redirect" },
    });
    expect(links.postLoginRedirectUri).toBe("https://example.test/redirect");
    await client.confirmConsentCode({ ...authorizationParams, body: { consentCode: "123" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${authorizationPath}/getLoginLinks`);
    expect(calls[1]?.url.pathname).toBe(`${authorizationPath}/confirmConsentCode`);
    expect(calls[1]?.body).toBe(JSON.stringify({ consentCode: "123" }));
  });

  test("getAuthorizationAccessPolicy, createOrUpdate and delete hit the access policy path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 200 }) : json({ name: "policy-1" })
    );
    const client = new OrchidClient({ fetch });
    await client.getAuthorizationAccessPolicy(accessPolicyParams);
    await client.createOrUpdateAuthorizationAccessPolicy({ ...accessPolicyParams, body: { properties: {} } });
    await client.deleteAuthorizationAccessPolicy({ ...accessPolicyParams, ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === accessPolicyPath)).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ name: "aad" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAuthorizationProvider(providerParams)).resolves.toEqual({ name: "aad" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAuthorization(authorizationParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAuthorizationProvider(providerParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAuthorizationProvider(providerParams)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing, traversal and separator-smuggling path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(providerTemplate, { ...baseParams })).toThrow(
      "Missing path parameter: authorizationProviderId"
    );
    expect(() => client.buildUrl(providerTemplate, { ...providerParams, resourceGroupName: ".." })).toThrow(
      "Invalid path parameter: resourceGroupName"
    );
    expect(() => client.buildUrl(providerTemplate, { ...providerParams, serviceName: "a/b" })).toThrow(
      "Invalid path parameter: serviceName"
    );
  });

  test("encodes path parameters and rejects unsupported base protocols", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl(providerTemplate, { ...providerParams, serviceName: "svc name" });
    expect(url.pathname).toContain("svc%20name");
    expect(url.pathname.startsWith("/subscriptions/sub-123")).toBe(true);
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://management.azure.com" }).buildUrl(providerTemplate, providerParams)
    ).toThrow("Unsupported protocol");
  });

  test("aborts in-flight requests through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getAuthorizationProvider(providerParams, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("authorization_provider_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "aad" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_provider_get");
    if (!tool) {
      throw new Error("authorization_provider_get tool missing");
    }
    const result = await tool.handler(providerParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"aad\"}");
    expect(calls[0]?.url.pathname).toBe(providerPath);
  });

  test("authorization_provider_list_by_service forwards OData query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("authorization_provider_list_by_service", {
      ...baseParams,
      top: 2,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
  });

  test("mutating handlers send the expected method and body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("authorization_access_policy_create_or_update", {
      ...accessPolicyParams,
      body: { properties: { roleDefinitionId: "role-1" } },
    });
    expect(created.isError).toBeUndefined();
    const removed = await server.callTool("authorization_access_policy_delete", {
      ...accessPolicyParams,
      ifMatch: "*",
    });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("ok");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { roleDefinitionId: "role-1" } }));
  });

  test("invalid input is rejected by the strict Zod schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("authorization_provider_get", {
      ...providerParams,
      extraField: true,
    });
    expect(result.isError).toBe(true);
  });

  test("HTTP failures surface as tool errors prefixed with the status code", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("authorization_get", authorizationParams);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});
