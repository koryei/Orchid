import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementIdentityProviderClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CreateOrUpdateInput,
  MCP_TOOLS,
  UpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  ifMatch: string | null;
  body: string | null;
}

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
  identityProviderName: "aad",
};

const PROVIDER = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/identityProviders/aad",
  name: "aad",
  type: "Microsoft.ApiManagement/service/identityProviders",
  properties: { type: "aad", clientId: "client-id", allowedTenants: ["contoso.onmicrosoft.com"] },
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

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      ifMatch: headers.get("If-Match"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover all seven OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(sdkKeys).toContain("HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}");
    expect(sdkKeys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}/listSecrets");
  });

  test("every MCP tool exposes a Zod schema and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("ApiManagementIdentityProviderClient", () => {
  test("lists identity providers with the api-version query parameter", async () => {
    const mock = makeFetch([jsonResponse({ value: [PROVIDER], count: 1 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByService(SCOPE);

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("aad");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(url.pathname).toBe(
      `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SCOPE.serviceName}/identityProviders`
    );
  });

  test("gets one identity provider by name", async () => {
    const mock = makeFetch([jsonResponse(PROVIDER)]);
    const client = new ApiManagementIdentityProviderClient({ fetch: mock.fetch });
    const result = await client.get(SCOPE);

    expect(result.properties?.clientId).toBe("client-id");
    expect(mock.calls[0]?.url).toContain("/identityProviders/aad?");
  });

  test("reads the entity tag from the HEAD response headers", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: "\"etag-1\"" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEntityTag(SCOPE);

    expect(result.etag).toBe("\"etag-1\"");
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("creates or updates with If-Match and a JSON body", async () => {
    const mock = makeFetch([jsonResponse(PROVIDER, 201), jsonResponse(PROVIDER, 200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdate({
      ...SCOPE,
      body: { properties: { type: "aad", clientId: "client-id" } },
    });
    await client.createOrUpdate({
      ...SCOPE,
      ifMatch: "\"etag-1\"",
      body: { properties: { type: "aad", clientId: "client-id" } },
    });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.ifMatch).toBeNull();
    expect(mock.calls[0]?.body).toContain("client-id");
    expect(mock.calls[1]?.ifMatch).toBe("\"etag-1\"");
  });

  test("patches an identity provider and deletes it", async () => {
    const mock = makeFetch([jsonResponse(PROVIDER), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });

    await client.update({
      ...SCOPE,
      ifMatch: "\"etag-2\"",
      body: { properties: { clientSecret: "rotated" } },
    });
    await client.delete({ ...SCOPE, ifMatch: "\"etag-2\"" });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.ifMatch).toBe("\"etag-2\"");
    expect(mock.calls[1]?.method).toBe("DELETE");
  });

  test("lists client secrets over POST", async () => {
    const mock = makeFetch([jsonResponse({ clientSecret: "s3cret" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSecrets(SCOPE);

    expect(result.clientSecret).toBe("s3cret");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url).toContain("/listSecrets?api-version=2021-01-01-preview");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(PROVIDER),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.get(SCOPE);

    expect(result.name).toBe("aad");
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects path traversal in a path parameter", async () => {
    const mock = makeFetch([jsonResponse(PROVIDER)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.get({ ...SCOPE, identityProviderName: "../secrets" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in a header value", async () => {
    const mock = makeFetch([jsonResponse(PROVIDER)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-ms-client": "a\r\nb" } });

    await expect(client.get(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("identityProvider_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(PROVIDER)]);
    const tool = createTools({ fetch: mock.fetch }).find((entry) => entry.name === "identityProvider_get");
    expect(tool).toBeDefined();
    if (!tool) return;
    const parsed = tool.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("identityProvider_listSecrets and identityProvider_delete handlers execute", async () => {
    const mock = makeFetch([jsonResponse({ clientSecret: "s3cret" }), emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const secrets = tools.find((entry) => entry.name === "identityProvider_listSecrets");
    const remove = tools.find((entry) => entry.name === "identityProvider_delete");
    expect(secrets).toBeDefined();
    expect(remove).toBeDefined();
    if (!secrets || !remove) return;

    const secretsResult = await secrets.handler({ ...SCOPE });
    expect(secretsResult).toEqual({ clientSecret: "s3cret" });
    const deleteResult = await remove.handler({ ...SCOPE, ifMatch: "\"etag-1\"" });
    expect(deleteResult).toEqual({ deleted: true });
    expect(mock.calls[1]?.method).toBe("DELETE");
  });

  test("findTool resolves the createOrUpdate tool", () => {
    const tool = findTool("identityProvider_createOrUpdate");
    expect(tool?.method).toBe("PUT");
    expect(tool?.operationId).toBe("IdentityProvider_CreateOrUpdate");
  });

  test("schemas reject unknown properties and empty identifiers", () => {
    expect(CreateOrUpdateInput.safeParse({ ...SCOPE, properties: {}, unexpected: true }).success).toBe(false);
    expect(CreateOrUpdateInput.safeParse({ ...SCOPE, properties: {} }).success).toBe(true);
    expect(UpdateInput.safeParse({ ...SCOPE, properties: {} }).success).toBe(false);
    expect(CreateOrUpdateInput.safeParse({ ...SCOPE, subscriptionId: "", properties: {} }).success).toBe(false);
  });
});
