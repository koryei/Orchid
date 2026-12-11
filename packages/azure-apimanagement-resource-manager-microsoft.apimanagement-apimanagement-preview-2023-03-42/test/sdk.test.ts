import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PortalSettingsClient,
  SDK_ENDPOINTS,
  createClient,
  portalSettingsPath,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

const SERVICE_PATH = `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SCOPE.serviceName}/portalsettings`;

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

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 14 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(14);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(`GET ${SERVICE_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${SERVICE_TEMPLATE}/signin`);
    expect(keys).toContain(`PATCH ${SERVICE_TEMPLATE}/signup`);
    expect(keys).toContain(`PUT ${SERVICE_TEMPLATE}/delegation`);
    expect(keys).toContain(`POST ${SERVICE_TEMPLATE}/delegation/listSecrets`);
  });

  test("MCP_TOOLS mirrors every SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(14);
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("delegation_settings_list_secrets")?.method).toBe("POST");
  });

  test("portalSettingsPath encodes scope segments and appends suffixes", () => {
    expect(portalSettingsPath(SCOPE)).toBe(SERVICE_PATH);
    expect(portalSettingsPath(SCOPE, "/signin")).toBe(`${SERVICE_PATH}/signin`);
    const encoded = portalSettingsPath({
      subscriptionId: "sub",
      resourceGroupName: "rg with space",
      serviceName: "svc/name",
    });
    expect(encoded).toContain("rg%20with%20space");
    expect(encoded).toContain("svc%2Fname");
  });
});

describe("PortalSettingsClient", () => {
  test("listPortalSettings sends api-version and parses the collection", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ properties: { enabled: true } }], nextLink: "https://next" }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listPortalSettings(SCOPE);

    expect(result.value?.length).toBe(1);
    expect(result.nextLink).toBe("https://next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SERVICE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("getSignInEntityTag issues HEAD and returns the ETag header", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: "\"etag-signin\"" })]);
    const client = createClient({ fetch: mock.fetch });
    const etag = await client.getSignInEntityTag(SCOPE, "2023-03-01-preview");

    expect(etag).toBe("\"etag-signin\"");
    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/signin`);
  });

  test("updateSignIn sends PATCH with If-Match and a JSON body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateSignIn(SCOPE, { properties: { enabled: false } }, "\"etag-1\"");

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { enabled: false } });
  });

  test("createOrUpdateSignUp sends PUT and parses the response body", async () => {
    const mock = makeFetch([jsonResponse({ properties: { enabled: true } })]);
    const client = new PortalSettingsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
    });
    const result = await client.createOrUpdateSignUp(SCOPE, { properties: { enabled: true } });

    expect(result.properties?.enabled).toBe(true);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.url).toStartWith(`https://example.test${SERVICE_PATH}/signup?`);
  });

  test("listDelegationSecrets issues POST and parses the validation key", async () => {
    const mock = makeFetch([jsonResponse({ validationKey: "super-secret" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listDelegationSecrets(SCOPE);

    expect(result.validationKey).toBe("super-secret");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_PATH}/delegation/listSecrets`
    );
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ properties: { url: "https://portal.example" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getDelegation(SCOPE);

    expect(result.properties?.url).toBe("https://portal.example");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ properties: { enabled: true } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getSignUp(SCOPE);

    expect(result.properties?.enabled).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSignIn(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getDelegation(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("sign_in_settings_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ properties: { enabled: true } })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "sign_in_settings_get");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    const result = await tool.handler(SCOPE);
    expect((result as { properties?: { enabled?: boolean } }).properties?.enabled).toBe(true);

    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/signin`);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("delegation_settings_update handler forwards If-Match", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "delegation_settings_update");
    expect(tool).toBeDefined();
    if (!tool) return;

    await tool.handler({
      ...SCOPE,
      ifMatch: "\"etag-del\"",
      body: { properties: { url: "https://portal.example" } },
    });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("\"etag-del\"");
  });

  test("scope schema rejects missing service name and unknown properties", () => {
    const tool = findTool("portal_settings_list");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(tool.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r" }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...SCOPE, serviceName: "" }).success).toBe(false);
    expect(tool.inputSchema.safeParse(SCOPE).success).toBe(true);
  });

  test("sign_in_settings_update schema requires an If-Match tag", () => {
    const tool = findTool("sign_in_settings_update");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(tool.inputSchema.safeParse({ ...SCOPE, body: {} }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ ...SCOPE, ifMatch: "\"e\"", body: { properties: {} } }).success
    ).toBe(true);
  });
});
