import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IdentityToolkitClient,
  SDK_ENDPOINTS,
  createClient,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v2/accounts/mfaEnrollment:finalize",
      "POST /v2/accounts/mfaEnrollment:start",
      "POST /v2/accounts/mfaEnrollment:withdraw",
      "POST /v2/accounts/mfaSignIn:finalize",
      "POST /v2/accounts/mfaSignIn:start",
      "POST /v2/accounts:revokeToken",
      "GET /v2/defaultSupportedIdps",
      "GET /v2/passwordPolicy",
      "GET /v2/recaptchaConfig",
      "DELETE /v2/{name}",
      "GET /v2/{name}",
      "PATCH /v2/{name}",
      "GET /v2/{parent}/defaultSupportedIdpConfigs",
      "POST /v2/{parent}/defaultSupportedIdpConfigs",
      "GET /v2/{parent}/inboundSamlConfigs",
      "POST /v2/{parent}/inboundSamlConfigs",
      "GET /v2/{parent}/oauthIdpConfigs",
      "POST /v2/{parent}/oauthIdpConfigs",
      "GET /v2/{parent}/tenants",
      "POST /v2/{parent}/tenants",
      "POST /v2/{project}/identityPlatform:initializeAuth",
      "POST /v2/{resource}:getIamPolicy",
      "POST /v2/{resource}:setIamPolicy",
      "POST /v2/{resource}:testIamPermissions",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("IdentityToolkitClient", () => {
  test("listTenants sends GET with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ tenants: [{ name: "projects/p/tenants/t1" }] }));
    const client = new IdentityToolkitClient({ fetch });
    const result = await client.listTenants({ parent: "projects/demo", pageSize: 5, pageToken: "next" });
    expect(result).toEqual({ tenants: [{ name: "projects/p/tenants/t1" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://identitytoolkit.googleapis.com");
    expect(url.pathname).toBe("/v2/projects/demo/tenants");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("IAM calls map camelCase system parameters to Google wire names", async () => {
    const { fetch, calls } = mockFetch(() => json({ bindings: [] }));
    const client = createClient({ fetch });
    const policy = await client.getIamPolicy({
      resource: "projects/demo/tenants/t1",
      xgafv: "2",
      accessToken: "token-value",
      alt: "json",
      prettyPrint: true,
      body: { options: { requestedPolicyVersion: 3 } },
    });
    expect(policy).toEqual({ bindings: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v2/projects/demo/tenants/t1:getIamPolicy");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("access_token")).toBe("token-value");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ options: { requestedPolicyVersion: 3 } });
  });

  test("patchOAuthIdpConfig forwards the update mask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/oauthIdpConfigs/c", enabled: true }));
    const client = new IdentityToolkitClient({ fetch });
    const updated = await client.patchOAuthIdpConfig({
      name: "projects/p/oauthIdpConfigs/c",
      updateMask: "enabled",
      body: { enabled: true },
    });
    expect(updated).toEqual({ name: "projects/p/oauthIdpConfigs/c", enabled: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v2/projects/p/oauthIdpConfigs/c");
    expect(url.searchParams.get("updateMask")).toBe("enabled");
  });

  test("deleteOAuthIdpConfig and getRecaptchaConfig hit their declared paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("clientType") ? json({ recaptchaKey: "projects/p/keys/k" }) : json({})
    );
    const client = new IdentityToolkitClient({ fetch });
    await client.deleteOAuthIdpConfig({ name: "projects/p/oauthIdpConfigs/c" });
    const config = await client.getRecaptchaConfig({ clientType: "CLIENT_TYPE_WEB", tenantId: "t1" });
    expect(config).toEqual({ recaptchaKey: "projects/p/keys/k" });
    const urls = calls.map((call) => new URL(call.url));
    expect(calls[0]?.method).toBe("DELETE");
    expect(urls[0]?.pathname).toBe("/v2/projects/p/oauthIdpConfigs/c");
    expect(urls[1]?.pathname).toBe("/v2/recaptchaConfig");
    expect(urls[1]?.searchParams.get("clientType")).toBe("CLIENT_TYPE_WEB");
    expect(urls[1]?.searchParams.get("tenantId")).toBe("t1");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new IdentityToolkitClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listTenants({ parent: "../secret" })).rejects.toThrow("Unsafe path parameter");
    await expect(client.initializeAuth({ project: "projects/../secret" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getIamPolicy({ resource: "projects/p%2Fsecret" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v2/{name}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new IdentityToolkitClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/tenants")).toThrow(
      "Unsupported protocol"
    );
    const client = new IdentityToolkitClient({ baseUrl: "https://example.test/v2" });
    expect(client.buildUrl("/v2/passwordPolicy").toString()).toBe(
      "https://example.test/v2/v2/passwordPolicy"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate" } }, 429, { "Retry-After": "0" }) : json({ enabled: true })
    );
    const client = new IdentityToolkitClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPasswordPolicy({ tenantId: "t1" })).resolves.toEqual({ enabled: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new IdentityToolkitClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.startMfaSignIn({ body: { tenantId: "t1" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new IdentityToolkitClient({ fetch, maxRetries: 3 });
    await expect(client.getOAuthIdpConfig({ name: "projects/p/oauthIdpConfigs/x" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IdentityToolkitClient({ fetch, maxRetries: 0 });
    await expect(client.listDefaultSupportedIdps()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new IdentityToolkitClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.revokeToken({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new IdentityToolkitClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listTenants({ parent: "projects/p" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenants_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ tenants: [{ name: "projects/p/tenants/t1" }] }));
    const tools = createMcpTools(new IdentityToolkitClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenants_list");
    if (!tool) {
      throw new Error("tenants_list tool missing");
    }
    const result = await tool.handler({ parent: "projects/p" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"tenants\":[{\"name\":\"projects/p/tenants/t1\"}]}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new IdentityToolkitClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("tenants_get_iam_policy", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("oauth_idp_configs_get_by_name", { name: "../secret" });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("tenants_get_iam_policy", {
      resource: "projects/p/tenants/t1",
      body: { options: { requestedPolicyVersion: 3 } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new IdentityToolkitClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-identitytoolkit-v2-openapi");
  });
});
