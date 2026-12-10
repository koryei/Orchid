import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetSignInSettingsInput,
  ListDelegationSettingsSecretsInput,
  ListPortalSettingsInput,
  MCP_TOOLS,
  UpdateSignInSettingsInput,
  createCreateOrUpdateDelegationSettingsTool,
  createGetDelegationSettingsEntityTagTool,
  createGetSignInSettingsTool,
  createListDelegationSettingsSecretsTool,
  createListPortalSettingsTool,
  createUpdateSignInSettingsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

const SERVICE_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SETTINGS_COLLECTION = {
  value: [
    { id: "signin", name: "signin", type: "Microsoft.ApiManagement/service/portalsettings" },
    { id: "signup", name: "signup", type: "Microsoft.ApiManagement/service/portalsettings" },
  ],
  nextLink: "https://management.azure.com/next",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 200, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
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
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: { code: "Unexpected" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all 14 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(14);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(sdkKeys).size).toBe(14);
    expect(sdkKeys).toContain(`GET ${SERVICE_PATH_TEMPLATE}/portalsettings`);
    expect(sdkKeys).toContain(`HEAD ${SERVICE_PATH_TEMPLATE}/portalsettings/signin`);
    expect(sdkKeys).toContain(`PATCH ${SERVICE_PATH_TEMPLATE}/portalsettings/signup`);
    expect(sdkKeys).toContain(`PUT ${SERVICE_PATH_TEMPLATE}/portalsettings/delegation`);
    expect(sdkKeys).toContain(`POST ${SERVICE_PATH_TEMPLATE}/portalsettings/delegation/listSecrets`);

    expect(MCP_TOOLS.length).toBe(14);
    for (const key of sdkKeys) {
      const [method, path] = key.split(" ");
      const tool = MCP_TOOLS.find((entry) => entry.method === method && entry.path === path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("portal_signin_settings_get")?.operationId).toBe("SignInSettings_Get");
    expect(findTool("portal_delegation_settings_list_secrets")?.method).toBe("POST");
  });
});

describe("ApiManagementClient", () => {
  test("listPortalSettings sends api-version and OData query parameters", async () => {
    const mock = makeFetch([jsonResponse(SETTINGS_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listPortalSettings({
      ...SCOPE,
      filter: "name eq 'signin'",
      top: 5,
      skiptoken: "token-1",
    });

    expect(result.value?.length).toBe(2);
    expect(result.nextLink).toBe("https://management.azure.com/next");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_PATH}/portalsettings`);
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'signin'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
  });

  test("path parameters are encoded and the base path prefix is preserved", async () => {
    const mock = makeFetch([jsonResponse({ properties: { enabled: true } })]);
    const client = new ApiManagementClient({ fetch: mock.fetch, baseUrl: "https://example.test/proxy/" });
    const result = await client.getSignInSettings({
      subscriptionId: "sub 1",
      resourceGroupName: "rg one",
      serviceName: "apim one",
    });

    expect(result.properties?.enabled).toBe(true);
    expect(mock.calls[0]?.url).toBe(
      "https://example.test/proxy/subscriptions/sub%201/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/apim%20one/portalsettings/signin?api-version=2021-01-01-preview"
    );
  });

  test("unsafe path parameters are rejected before any request is made", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getDelegationSettings({ ...SCOPE, serviceName: "../admin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getSignUpSettings({ ...SCOPE, subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("getSignInSettingsEntityTag returns the ETag header from a HEAD request", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: '"etag-signin"' })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSignInSettingsEntityTag(SCOPE);

    expect(result.status).toBe(200);
    expect(result.etag).toBe('"etag-signin"');
    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/portalsettings/signin`);
  });

  test("updateSignInSettings sends an If-Match header and a JSON body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch, getAccessToken: async () => "token-123" });
    await client.updateSignInSettings({
      ...SCOPE,
      ifMatch: '"etag-1"',
      body: { properties: { enabled: false } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("If-Match")).toBe('"etag-1"');
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { enabled: false } });
  });

  test("createOrUpdateDelegationSettings returns the parsed resource", async () => {
    const payload = { id: "delegation", properties: { url: "https://portal.test/delegation" } };
    const mock = makeFetch([jsonResponse(payload, 200, { ETag: '"etag-d"' })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateDelegationSettings({
      ...SCOPE,
      body: { properties: { url: "https://portal.test/delegation" } },
    });

    expect(result.properties?.url).toBe("https://portal.test/delegation");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("listDelegationSettingsSecrets posts to listSecrets and returns the validation key", async () => {
    const mock = makeFetch([jsonResponse({ validationKey: "secret-key" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listDelegationSettingsSecrets(SCOPE);

    expect(result.validationKey).toBe("secret-key");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_PATH}/portalsettings/delegation/listSecrets`
    );
  });

  test("a 429 response is retried honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listPortalSettings(SCOPE);

    expect(result.value).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("a 400 response throws ApiError without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "BadRequest" } }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSignUpSettings(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("malformed JSON in a successful response throws ApiError", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getDelegationSettings(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("portal_settings_list validates input and queries the collection endpoint", async () => {
    const mock = makeFetch([jsonResponse(SETTINGS_COLLECTION)]);
    const tool = createListPortalSettingsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...SCOPE, top: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.length).toBe(2);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("10");
  });

  test("portal_signin_settings_get resolves the signin path", async () => {
    const mock = makeFetch([jsonResponse({ properties: { enabled: true } })]);
    const tool = createGetSignInSettingsTool({ fetch: mock.fetch });
    const result = await tool.handler(SCOPE);

    expect(result.properties?.enabled).toBe(true);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/portalsettings/signin`);
  });

  test("portal_signin_settings_update forwards the ETag and reports the 204 result", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tool = createUpdateSignInSettingsTool({ fetch: mock.fetch });
    const result = await tool.handler({ ...SCOPE, ifMatch: '"etag-9"', body: { properties: { enabled: true } } });

    expect(result.status).toBe(204);
    expect(mock.calls[0]?.headers.get("If-Match")).toBe('"etag-9"');
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("portal_delegation_settings_entity_tag surfaces the ETag", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: '"etag-delegation"' })]);
    const tool = createGetDelegationSettingsEntityTagTool({ fetch: mock.fetch });
    const result = await tool.handler(SCOPE);

    expect(result.etag).toBe('"etag-delegation"');
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("portal_delegation_settings_create_or_update puts the delegation payload", async () => {
    const mock = makeFetch([jsonResponse({ properties: { url: "https://portal.test" } })]);
    const tool = createCreateOrUpdateDelegationSettingsTool({ fetch: mock.fetch });
    const result = await tool.handler({
      ...SCOPE,
      ifMatch: '"etag-x"',
      body: { properties: { url: "https://portal.test" } },
    });

    expect(result.properties?.url).toBe("https://portal.test");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe('"etag-x"');
  });

  test("portal_delegation_settings_list_secrets returns the validation key", async () => {
    const mock = makeFetch([jsonResponse({ validationKey: "abc123" })]);
    const tool = createListDelegationSettingsSecretsTool({ fetch: mock.fetch });
    const result = await tool.handler(SCOPE);

    expect(result.validationKey).toBe("abc123");
  });

  test("schemas reject empty identifiers and unknown properties", () => {
    expect(GetSignInSettingsInput.safeParse({ ...SCOPE, serviceName: "" }).success).toBe(false);
    expect(GetSignInSettingsInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
    expect(ListPortalSettingsInput.safeParse({ ...SCOPE, top: 0 }).success).toBe(false);
    expect(UpdateSignInSettingsInput.safeParse({ ...SCOPE, body: {} }).success).toBe(false);
    expect(ListDelegationSettingsSecretsInput.safeParse(SCOPE).success).toBe(true);
  });
});
