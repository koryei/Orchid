import { describe, expect, test } from "bun:test";
import { ApiError, CdnClient, SDK_ENDPOINTS, buildPath, createClient, sanitizePathParam } from "../src/client.js";
import {
  MCP_TOOLS,
  NameAvailabilityInput,
  ProfilesCreateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const PROFILE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile-1",
  name: "profile-1",
  type: "Microsoft.Cdn/profiles",
  location: "westus",
  tags: { key: "value" },
  sku: { name: "Standard_Verizon" },
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
};

const ENDPOINT = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile-1/endpoints/endpoint-1",
  name: "endpoint-1",
  type: "Microsoft.Cdn/profiles/endpoints",
  location: "westus",
  tags: {},
  properties: {
    hostName: "endpoint-1.azureedge.net",
    isHttpAllowed: true,
    isHttpsAllowed: true,
    origins: [{ name: "origin-1", properties: { hostName: "www.example.com" } }],
    queryStringCachingBehavior: "IgnoreQueryString",
    resourceState: "Running",
  },
};

const ORIGIN = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile-1/endpoints/endpoint-1/origins/origin-1",
  name: "origin-1",
  type: "Microsoft.Cdn/profiles/endpoints/origins",
  properties: { hostName: "www.example.com", httpPort: 80, httpsPort: 443, resourceState: "Active" },
};

const CUSTOM_DOMAIN = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile-1/endpoints/endpoint-1/customDomains/domain-1",
  name: "domain-1",
  type: "Microsoft.Cdn/profiles/endpoints/customDomains",
  properties: { hostName: "cdn.example.com", resourceState: "Active" },
};

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg", profileName: "profile-1" };
const ENDPOINT_SCOPE = { ...SCOPE, endpointName: "endpoint-1" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 29 CDN operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(29);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("POST /providers/Microsoft.Cdn/checkNameAvailability")).toBe(true);
    expect(keys.has("GET /providers/Microsoft.Cdn/operations")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles")).toBe(true);
    expect(keys.has(`DELETE ${"/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}"}`)).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/generateSsoUri")).toBe(true);
    expect(keys.has("PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}")).toBe(true);
  });

  test("every endpoint entry is unique and fully populated", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("cdn_profiles_get")?.operationId).toBe("Profiles_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles", { subscriptionId: "sub-1" })).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Cdn/profiles"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("CdnClient", () => {
  test("checkNameAvailability posts the input body", async () => {
    const mock = makeFetch([jsonResponse({ NameAvailable: true, Reason: "None", Message: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkNameAvailability({ name: "endpoint-1", type: "Microsoft.Cdn/Profiles/Endpoints" });

    expect(result?.NameAvailable).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Cdn/checkNameAvailability");
    expect(url.searchParams.get("api-version")).toBe("2016-04-02");
    expect(call?.body).toBe(JSON.stringify({ name: "endpoint-1", type: "Microsoft.Cdn/Profiles/Endpoints" }));
  });

  test("listOperations returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Cdn/profiles/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Cdn/profiles/read");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Cdn/operations");
  });

  test("listProfilesBySubscriptionId targets the subscription scope", async () => {
    const mock = makeFetch([jsonResponse({ value: [PROFILE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listProfilesBySubscriptionId("sub-1");

    expect(result?.value?.[0]?.sku?.name).toBe("Standard_Verizon");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Cdn/profiles");
  });

  test("listProfilesByResourceGroup targets the resource group scope", async () => {
    const mock = makeFetch([jsonResponse({ value: [PROFILE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listProfilesByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Cdn/profiles"
    );
  });

  test("getProfile returns a single profile", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getProfile(SCOPE);

    expect(result?.name).toBe("profile-1");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("createProfile PUTs the JSON body and accepts 201", async () => {
    const body = { location: "westus", sku: { name: "Standard_Verizon" as const } };
    const mock = makeFetch([jsonResponse(PROFILE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createProfile({ ...SCOPE, body });

    expect(result?.location).toBe("westus");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updateProfile PATCHes the tags body", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateProfile({ ...SCOPE, body: { tags: { env: "test" } } });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { env: "test" } }));
  });

  test("deleteProfile accepts a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteProfile(SCOPE);

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("generateSsoUri posts and returns the sso uri", async () => {
    const mock = makeFetch([jsonResponse({ ssoUriValue: "https://portal.example.com/sso" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.generateSsoUri(SCOPE);

    expect(result?.ssoUriValue).toBe("https://portal.example.com/sso");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile-1/generateSsoUri"
    );
  });

  test("listEndpoints returns endpoints within a profile", async () => {
    const mock = makeFetch([jsonResponse({ value: [ENDPOINT] })]);
    const client = new CdnClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listEndpoints(SCOPE);

    expect(result?.value?.[0]?.properties?.hostName).toBe("endpoint-1.azureedge.net");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("getEndpoint returns a single endpoint", async () => {
    const mock = makeFetch([jsonResponse(ENDPOINT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEndpoint(ENDPOINT_SCOPE);

    expect(result?.name).toBe("endpoint-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Cdn/profiles/profile-1/endpoints/endpoint-1"
    );
  });

  test("createEndpoint PUTs the endpoint body", async () => {
    const body = { location: "westus", properties: { origins: [{ name: "origin-1", properties: { hostName: "www.example.com" } }] } };
    const mock = makeFetch([jsonResponse(ENDPOINT, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createEndpoint({ ...ENDPOINT_SCOPE, body });

    expect(result?.properties?.resourceState).toBe("Running");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updateEndpoint PATCHes the update body", async () => {
    const mock = makeFetch([jsonResponse(ENDPOINT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateEndpoint({ ...ENDPOINT_SCOPE, body: { tags: { a: "b" } } });

    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("deleteEndpoint accepts a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteEndpoint(ENDPOINT_SCOPE);

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("startEndpoint and stopEndpoint post to their subpaths", async () => {
    const mock = makeFetch([jsonResponse(ENDPOINT, 202), jsonResponse(ENDPOINT, 202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.startEndpoint(ENDPOINT_SCOPE);
    await client.stopEndpoint(ENDPOINT_SCOPE);

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/start");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/stop");
  });

  test("loadContent and purgeContent post their content path bodies", async () => {
    const mock = makeFetch([emptyResponse(202), emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.loadContent({ ...ENDPOINT_SCOPE, body: { contentPaths: ["/index.html"] } });
    await client.purgeContent({ ...ENDPOINT_SCOPE, body: { contentPaths: ["/images/*"] } });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/load");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ contentPaths: ["/index.html"] }));
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/purge");
    expect(mock.calls[1]?.body).toBe(JSON.stringify({ contentPaths: ["/images/*"] }));
  });

  test("validateCustomDomain returns the validation output", async () => {
    const mock = makeFetch([
      jsonResponse({ customDomainValidated: true, message: "", reason: "None" }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.validateCustomDomain({
      ...ENDPOINT_SCOPE,
      body: { hostName: "cdn.example.com" },
    });

    expect(result?.customDomainValidated).toBe(true);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/validateCustomDomain");
  });

  test("custom domain lifecycle covers list, get, create, update and delete", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [CUSTOM_DOMAIN] }),
      jsonResponse(CUSTOM_DOMAIN),
      jsonResponse(CUSTOM_DOMAIN, 201),
      jsonResponse(CUSTOM_DOMAIN),
      emptyResponse(204),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { ...ENDPOINT_SCOPE, customDomainName: "domain-1" };
    const body = { properties: { hostName: "cdn.example.com" } };

    expect((await client.listCustomDomains(ENDPOINT_SCOPE))?.value?.[0]?.name).toBe("domain-1");
    expect((await client.getCustomDomain(scope))?.properties?.hostName).toBe("cdn.example.com");
    expect((await client.createCustomDomain({ ...scope, body }))?.name).toBe("domain-1");
    expect((await client.updateCustomDomain({ ...scope, body }))?.name).toBe("domain-1");
    await client.deleteCustomDomain(scope);

    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("origin lifecycle covers list, get, create, update and delete", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [ORIGIN] }),
      jsonResponse(ORIGIN),
      jsonResponse(ORIGIN, 201),
      jsonResponse(ORIGIN),
      emptyResponse(204),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { ...ENDPOINT_SCOPE, originName: "origin-1" };
    const body = { properties: { hostName: "www.example.com" } };

    expect((await client.listOrigins(ENDPOINT_SCOPE))?.value?.[0]?.name).toBe("origin-1");
    expect((await client.getOrigin(scope))?.properties?.httpsPort).toBe(443);
    expect((await client.createOrigin({ ...scope, body }))?.name).toBe("origin-1");
    expect((await client.updateOrigin({ ...scope, body }))?.name).toBe("origin-1");
    await client.deleteOrigin(scope);

    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [PROFILE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listProfilesByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: "NotFound", message: "missing" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getProfile(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listProfilesBySubscriptionId("")).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });

  test("times out a hanging request through AbortController", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(client.listOperations()).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("cdn_profiles_list_by_resource_group handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [PROFILE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cdn_profiles_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Cdn/profiles"
    );
  });

  test("cdn_profiles_create handler sends the profile body", async () => {
    const mock = makeFetch([jsonResponse(PROFILE, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cdn_profiles_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...SCOPE,
      body: { location: "westus", sku: { name: "Premium_Verizon" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Premium_Verizon");
  });

  test("cdn_endpoints_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cdn_endpoints_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(ENDPOINT_SCOPE);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("cdn_origins_get handler returns the origin", async () => {
    const mock = makeFetch([jsonResponse(ORIGIN)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cdn_origins_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...ENDPOINT_SCOPE, originName: "origin-1" });
    expect(result).toEqual(ORIGIN);
  });

  test("cdn_endpoints_purge_content handler reports acceptance", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cdn_endpoints_purge_content");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...ENDPOINT_SCOPE, body: { contentPaths: ["/a.js"] } });
    expect(result).toEqual({ accepted: true });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/purge");
  });

  test("cdn_name_availability_check handler returns availability", async () => {
    const mock = makeFetch([jsonResponse({ NameAvailable: false, Reason: "AlreadyExists", Message: "taken" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cdn_name_availability_check");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ name: "endpoint-1", type: "Microsoft.Cdn/Profiles/Endpoints" });
    expect(result).toEqual({ NameAvailable: false, Reason: "AlreadyExists", Message: "taken" });
  });

  test("cdn_profiles_generate_sso_uri handler returns the sso uri", async () => {
    const mock = makeFetch([jsonResponse({ ssoUriValue: "https://portal.example.com/sso" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cdn_profiles_generate_sso_uri");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(SCOPE);
    expect(result).toEqual({ ssoUriValue: "https://portal.example.com/sso" });
  });
});

describe("Zod schemas", () => {
  test("ProfilesCreateInput rejects unknown properties", () => {
    const parsed = ProfilesCreateInput.safeParse({
      ...SCOPE,
      body: { location: "westus", sku: {} },
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });

  test("ProfilesCreateInput requires location and sku", () => {
    expect(ProfilesCreateInput.safeParse({ ...SCOPE, body: { sku: {} } }).success).toBe(false);
    expect(ProfilesCreateInput.safeParse({ ...SCOPE, body: { location: "westus" } }).success).toBe(false);
    expect(
      ProfilesCreateInput.safeParse({ ...SCOPE, body: { location: "westus", sku: { name: "Standard_Akamai" } } }).success
    ).toBe(true);
  });

  test("NameAvailabilityInput only accepts the supported resource type", () => {
    expect(NameAvailabilityInput.safeParse({ name: "n", type: "Microsoft.Cdn/Profiles/Endpoints" }).success).toBe(true);
    expect(NameAvailabilityInput.safeParse({ name: "n", type: "Microsoft.Cdn/Profiles" }).success).toBe(false);
  });
});
