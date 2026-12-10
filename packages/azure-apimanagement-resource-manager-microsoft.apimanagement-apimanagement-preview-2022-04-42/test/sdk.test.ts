import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const scope = { resourceGroupName: "rg-orchid", serviceName: "apim-orchid" };
const withSub = { ...scope, subscriptionId: "sub-123" };
const settingsPath =
  "/subscriptions/sub-123/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/portalsettings";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/delegation/listSecrets");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("portalSettingsListByService builds the ARM URL with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "signin" }], count: 1 }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.portalSettingsListByService(withSub);
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(settingsPath);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("signInSettingsGetEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } }));
    const client = createClient({ fetch, subscriptionId: "sub-123" });
    const etag = await client.signInSettingsGetEntityTag(scope);
    expect(etag).toBe("\"abc123\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${settingsPath}/signin`);
  });

  test("signInSettingsCreateOrUpdate sends a JSON body and honours If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "signin", properties: { enabled: true } }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const body = { properties: { enabled: true } };
    const created = await client.signInSettingsCreateOrUpdate(scope, body, { ifMatch: "\"etag-1\"" });
    expect(created.name).toBe("signin");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("signUpSettingsUpdate decodes an empty 204 response as undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const updated = await client.signUpSettingsUpdate(scope, { properties: {} });
    expect(updated).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${settingsPath}/signup`);
  });

  test("delegationSettingsListSecrets posts and returns the validation key", async () => {
    const { fetch, calls } = mockFetch(() => json({ validationKey: "secret-key" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const result = await client.delegationSettingsListSecrets(scope);
    expect(result.validationKey).toBe("secret-key");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${settingsPath}/delegation/listSecrets`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "delegation" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", baseDelayMs: 1, maxRetries: 2 });
    const settings = await client.delegationSettingsGet(scope);
    expect(settings.name).toBe("delegation");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.delegationSettingsGet(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", maxRetries: 3 });
    await expect(client.delegationSettingsGet(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", maxRetries: 0 });
    await expect(client.signUpSettingsGet(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id and escapes path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "sub-123" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", {})).toThrow("Missing path parameter");
    const url = client.buildUrl("/subscriptions/{subscriptionId}/rg/{name}", {
      subscriptionId: "sub-123",
      name: "a b/c",
    });
    expect(url.pathname).toBe("/subscriptions/sub-123/rg/a%20b%2Fc");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/x", {}, {})).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ ...withSub, unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("portal_settings_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "signup" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "portal_settings_list_by_service");
    if (!tool) {
      throw new Error("portal_settings_list_by_service tool missing");
    }
    const result = await tool.handler(withSub);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"signup\"}]}");
  });

  test("write tool validates its body and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sign_in_settings_update", withSub);
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sign_in_settings_update", {
      ...withSub,
      ifMatch: "\"etag\"",
      body: { properties: {} },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
    expect(server.name).toContain("azure-apimanagement");
  });
});
