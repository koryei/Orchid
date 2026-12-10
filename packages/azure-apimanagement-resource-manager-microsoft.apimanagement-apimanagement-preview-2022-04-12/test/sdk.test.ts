import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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

const BASE = "https://management.azure.com";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDER_TEMPLATE = `${SERVICE_TEMPLATE}/authorizationProviders/{authorizationProviderId}`;
const AUTHORIZATION_TEMPLATE = `${PROVIDER_TEMPLATE}/authorizations/{authorizationId}`;
const POLICY_TEMPLATE = `${AUTHORIZATION_TEMPLATE}/accessPolicies/{authorizationAccessPolicyId}`;

const SERVICE_PREFIX =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const PROVIDER_PREFIX = `${SERVICE_PREFIX}/authorizationProviders/provider-1`;
const AUTHORIZATION_PREFIX = `${PROVIDER_PREFIX}/authorizations/auth-1`;
const POLICY_PREFIX = `${AUTHORIZATION_PREFIX}/accessPolicies/policy-1`;

const servicePath = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
} as const;
const providerPath = { ...servicePath, authorizationProviderId: "provider-1" } as const;
const authorizationPath = { ...providerPath, authorizationId: "auth-1" } as const;
const accessPolicyPath = { ...authorizationPath, authorizationAccessPolicyId: "policy-1" } as const;

describe("OpenAPI endpoint manifest", () => {
  test("declares all 13 operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(13);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(13);
    expect(keys).toEqual([
      `GET ${SERVICE_TEMPLATE}/authorizationProviders`,
      `GET ${PROVIDER_TEMPLATE}`,
      `PUT ${PROVIDER_TEMPLATE}`,
      `DELETE ${PROVIDER_TEMPLATE}`,
      `GET ${PROVIDER_TEMPLATE}/authorizations`,
      `GET ${AUTHORIZATION_TEMPLATE}`,
      `PUT ${AUTHORIZATION_TEMPLATE}`,
      `DELETE ${AUTHORIZATION_TEMPLATE}`,
      `POST ${AUTHORIZATION_TEMPLATE}/getLoginLinks`,
      `GET ${AUTHORIZATION_TEMPLATE}/accessPolicies`,
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
      `DELETE ${POLICY_TEMPLATE}`,
    ]);
  });

  test("expandPath substitutes and URL-encodes every placeholder", () => {
    expect(expandPath("/x/{a}/y/{b}", { a: "one two", b: "c/d" })).toBe("/x/one%20two/y/c%2Fd");
    expect(() => expandPath("/x/{missing}", {})).toThrow("Missing path parameter: missing");
  });
});

describe("OrchidClient", () => {
  test("lists authorization providers with OData query parameters", async () => {
    const payload = { value: [{ name: "provider-1" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.authorizationProviderListByService(servicePath, {
      filter: "name eq 'provider-1'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`${SERVICE_PREFIX}/authorizationProviders`);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'provider-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("creates a provider with a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "provider-1" }, 201, { ETag: '"abc"' }));
    const client = createClient({ fetch });
    const body = { properties: { oauth2: { redirectUrl: "https://example.test/cb" } } };
    const created = await client.authorizationProviderCreateOrUpdate(providerPath, body, {
      ifMatch: "*",
    });
    expect(created).toEqual({ name: "provider-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PROVIDER_PREFIX);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("get and delete handle empty response bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "auth-1" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.authorizationGet(authorizationPath)).resolves.toEqual({ name: "auth-1" });
    await expect(
      client.authorizationDelete(authorizationPath, { ifMatch: "etag" })
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(AUTHORIZATION_PREFIX);
  });

  test("posts login links for an authorization", async () => {
    const payload = { loginLink: "https://login.test", verificationLink: "https://verify.test" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const links = await client.authorizationLoginLinksPost(authorizationPath, {
      postLoginRedirectUrl: "https://example.test/after",
    });
    expect(links).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${AUTHORIZATION_PREFIX}/getLoginLinks`);
  });

  test("access policy operations hit the nested routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.authorizationAccessPolicyListByAuthorization(authorizationPath, { top: 1 });
    await client.authorizationAccessPolicyGet(accessPolicyPath);
    await client.authorizationAccessPolicyCreateOrUpdate(accessPolicyPath, { properties: {} });
    await client.authorizationAccessPolicyDelete(accessPolicyPath);
    const paths = calls.map((call) => new URL(call.url).pathname);
    const policyBase = `${AUTHORIZATION_PREFIX}/accessPolicies`;
    expect(paths).toEqual([
      policyBase,
      `${policyBase}/policy-1`,
      `${policyBase}/policy-1`,
      `${policyBase}/policy-1`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.authorizationProviderGet(providerPath)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .authorizationListByAuthorizationProvider(providerPath)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authorizationProviderGet(providerPath)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.authorizationProviderGet(providerPath)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.authorizationProviderGet(providerPath, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks CRLF header injection and non-http base URLs", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, accessToken: "token\r\nX-Evil: 1", maxRetries: 0 });
    await expect(injected.authorizationProviderGet(providerPath)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("provider list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "provider-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_provider_list_by_service");
    if (!tool) {
      throw new Error("authorization_provider_list_by_service tool missing");
    }
    const result = await tool.handler({ ...servicePath, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"provider-1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("authorization_provider_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authorization_provider_get", providerPath);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toBe(`401: HTTP 401 for GET ${PROVIDER_PREFIX}`);
  });

  test("mutating tools forward bodies and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "policy-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("authorization_access_policy_create_or_update", {
      ...accessPolicyPath,
      ifMatch: "etag-1",
      body: { properties: { tenantId: "tenant" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { tenantId: "tenant" } });
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POLICY_PREFIX);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
