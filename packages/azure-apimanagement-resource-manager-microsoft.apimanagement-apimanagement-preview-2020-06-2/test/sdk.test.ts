import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const ITEM_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/identityProviders/aad";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}/listSecrets",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("IdentityProvider_"))).toBe(
      true
    );
  });
});

describe("OrchidClient", () => {
  test("listIdentityProviders sends api-version and decodes the paged payload", async () => {
    const payload = { count: 1, value: [{ name: "aad", properties: { type: "aad" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listIdentityProviders({ ...scope, top: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/identityProviders"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getIdentityProvider returns the contract and getIdentityProviderEntityTag reads the ETag", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
        : json({ name: "aad", properties: { clientId: "cid" } })
    );
    const client = createClient({ fetch });
    const contract = await client.getIdentityProvider({ ...scope, identityProviderName: "aad" });
    expect(contract.name).toBe("aad");
    const etag = await client.getIdentityProviderEntityTag({
      ...scope,
      identityProviderName: "aad",
    });
    expect(etag).toBe('"etag-1"');
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("createOrUpdateIdentityProvider PUTs JSON and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "aad" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateIdentityProvider({
      ...scope,
      identityProviderName: "aad",
      ifMatch: "*",
      body: { properties: { clientId: "cid" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { clientId: "cid" } });
  });

  test("updateIdentityProvider PATCHes with a mandatory If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "aad" }));
    const client = new OrchidClient({ fetch });
    await client.updateIdentityProvider({
      ...scope,
      identityProviderName: "aad",
      ifMatch: '"etag-2"',
      body: { properties: { clientSecret: "secret" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-2"');
  });

  test("deleteIdentityProvider resolves on 204 and listIdentityProviderSecrets POSTs listSecrets", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets")
        ? json({ clientSecret: "top-secret" })
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteIdentityProvider({ ...scope, identityProviderName: "aad", ifMatch: "*" })
    ).resolves.toBeUndefined();
    const secrets = await client.listIdentityProviderSecrets({
      ...scope,
      identityProviderName: "aad",
    });
    expect(secrets).toEqual({ clientSecret: "top-secret" });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ITEM_PATH}/listSecrets`);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listIdentityProviders(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures and malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.getIdentityProvider({ ...scope, identityProviderName: "aad" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ message: "unauthorized" });
    }
    expect(calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(
      brokenClient.getIdentityProvider({ ...scope, identityProviderName: "aad" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects traversal path parameters and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/identityProviders/{identityProviderName}", { identityProviderName: "aad" })
    ).toThrow("Unsupported protocol");

    const httpClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      httpClient.buildUrl("/identityProviders/{identityProviderName}", {
        identityProviderName: "../../etc/passwd",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => httpClient.buildUrl("/identityProviders/{identityProviderName}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listIdentityProviders(scope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("identity_provider_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "aad", properties: { type: "aad" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_provider_get");
    if (!tool) {
      throw new Error("identity_provider_get tool missing");
    }
    const result = await tool.handler({ ...scope, identityProviderName: "aad" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "aad",
      properties: { type: "aad" },
    });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("identity_provider_delete", {
      ...scope,
      identityProviderName: "aad",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("identity_provider_delete", {
      ...scope,
      identityProviderName: "aad",
      ifMatch: "*",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("list and secrets tools run end to end and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets") ? json({ clientSecret: "s3cret" }) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: "tok" }));
    const listed = await server.callTool("identity_provider_list_by_service", scope);
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toBe('{"value":[]}');
    const secrets = await server.callTool("identity_provider_list_secrets", {
      ...scope,
      identityProviderName: "aad",
    });
    expect(secrets.content[0]?.text).toBe('{"clientSecret":"s3cret"}');
    expect(calls).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
