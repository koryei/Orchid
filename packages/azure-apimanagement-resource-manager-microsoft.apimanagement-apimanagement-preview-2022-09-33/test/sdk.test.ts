import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type AuthorizationServerContract,
} from "../src/client.js";
import {
  CreateOrUpdateInput,
  DeleteInput,
  GetInput,
  ListByServiceInput,
  ListSecretsInput,
  MCP_TOOLS,
  UpdateInput,
  createGetTool,
  createListByServiceTool,
  createListSecretsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE = "apim-orchid";
const AUTHSID = "auth-server-1";

const SERVER: AuthorizationServerContract = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/authorizationServers/${AUTHSID}`,
  name: AUTHSID,
  type: "Microsoft.ApiManagement/service/authorizationServers",
  properties: {
    displayName: "Contoso OAuth",
    description: "OAuth2 server for developer portal",
    clientId: "client-id",
    authorizationEndpoint: "https://login.contoso.test/authorize",
    tokenEndpoint: "https://login.contoso.test/token",
    grantTypes: ["authorizationCode"],
    authorizationMethods: ["GET"],
    supportState: true,
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers ?? {}).forEach((value, key) => {
      headers[key] = value;
    });
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers,
    };
    if (typeof init?.body === "string") {
      call.body = init.body;
    }
    calls.push(call);
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function scope() {
  return {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceName: SERVICE,
  };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all seven authorization server operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers`
    );
    expect(keys).toContain(
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}/listSecrets`
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers the same method/path pairs as SDK_ENDPOINTS", () => {
    expect(MCP_TOOLS.length).toBe(7);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("ApiManagementClient", () => {
  test("listByService sends api-version, OData paging and subscription path", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVER], count: 1 })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });

    const result = await client.listByService({
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE,
      filter: "name eq 'auth-server-1'",
      top: 5,
      skip: 0,
    });

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe(AUTHSID);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/authorizationServers`
    );
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'auth-server-1'");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("getEntityTag reads the ETag header from a HEAD response", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: '"abc123"' })]);
    const client = new ApiManagementClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });

    const etag = await client.getEntityTag({ ...scope(), authsid: AUTHSID });

    expect(etag).toBe('"abc123"');
    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith(`/authorizationServers/${AUTHSID}`);
  });

  test("get returns the authorization server contract", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });

    const result = await client.get({ ...scope(), authsid: AUTHSID });

    expect(result.properties?.displayName).toBe("Contoso OAuth");
    expect(result.properties?.grantTypes).toEqual(["authorizationCode"]);
  });

  test("createOrUpdate sends a PUT body with If-Match when provided", async () => {
    const mock = makeFetch([jsonResponse(SERVER, 201, { ETag: '"v1"' })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });

    const result = await client.createOrUpdate({
      ...scope(),
      authsid: AUTHSID,
      ifMatch: '"v0"',
      body: SERVER,
    });

    expect(result.name).toBe(AUTHSID);
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers["if-match"]).toBe('"v0"');
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toMatchObject({ name: AUTHSID });
  });

  test("update sends a PATCH with a required If-Match header", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });

    await client.update({
      ...scope(),
      authsid: AUTHSID,
      ifMatch: '"v2"',
      body: { properties: { displayName: "Renamed" } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers["if-match"]).toBe('"v2"');
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { displayName: "Renamed" } });
  });

  test("deleteAuthorizationServer resolves on a 204 response", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });

    await client.deleteAuthorizationServer({ ...scope(), authsid: AUTHSID, ifMatch: '"v3"' });

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.headers["if-match"]).toBe('"v3"');
  });

  test("listSecrets posts to the listSecrets sub-resource", async () => {
    const mock = makeFetch([jsonResponse({ clientSecret: "super-secret" })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });

    const result = await client.listSecrets({ ...scope(), authsid: AUTHSID });

    expect(result.clientSecret).toBe("super-secret");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toEndWith(`/authorizationServers/${AUTHSID}/listSecrets`);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SERVER),
    ]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });

    const result = await client.get({ ...scope(), authsid: AUTHSID });

    expect(result.name).toBe(AUTHSID);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries and then throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 2,
    });

    await expect(client.get({ ...scope(), authsid: AUTHSID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("does not retry a 404 response", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });

    await expect(client.get({ ...scope(), authsid: AUTHSID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a missing subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.get({ resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE, authsid: AUTHSID })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("blocks path traversal in the authsid segment", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });

    await expect(
      client.get({ ...scope(), authsid: "../../secrets" })
    ).rejects.toThrow("Invalid authsid");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF injection in caller supplied headers", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUBSCRIPTION,
      headers: { "x-trace": "value\r\nInjected: 1" },
    });

    await expect(client.get({ ...scope(), authsid: AUTHSID })).rejects.toThrow("Invalid CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_by_service schema validates input and the handler calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVER], count: 1 })]);
    const tool = createListByServiceTool({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });
    const parsed = ListByServiceInput.safeParse({ ...scope(), top: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("10");
  });

  test("list_by_service schema rejects unknown properties", () => {
    expect(ListByServiceInput.safeParse({ ...scope(), unexpected: true }).success).toBe(false);
    expect(GetInput.safeParse({ ...scope() }).success).toBe(false);
  });

  test("get handler returns the contract for a valid authsid", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const tool = createGetTool({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });
    const parsed = tool.inputSchema.safeParse({ ...scope(), authsid: AUTHSID });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.properties?.tokenEndpoint).toBe("https://login.contoso.test/token");
  });

  test("list_secrets handler returns the client secret", async () => {
    const mock = makeFetch([jsonResponse({ clientSecret: "shh" })]);
    const tool = createListSecretsTool({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });
    const parsed = ListSecretsInput.safeParse({ ...scope(), authsid: AUTHSID });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.clientSecret).toBe("shh");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("update and delete schemas require an If-Match ETag", () => {
    expect(UpdateInput.safeParse({ ...scope(), authsid: AUTHSID, body: {} }).success).toBe(false);
    expect(DeleteInput.safeParse({ ...scope(), authsid: AUTHSID }).success).toBe(false);
    expect(UpdateInput.safeParse({ ...scope(), authsid: AUTHSID, ifMatch: '"v1"', body: {} }).success).toBe(true);
    expect(DeleteInput.safeParse({ ...scope(), authsid: AUTHSID, ifMatch: '"v1"' }).success).toBe(true);
    expect(CreateOrUpdateInput.safeParse({ ...scope(), authsid: AUTHSID }).success).toBe(false);
    expect(CreateOrUpdateInput.safeParse({ ...scope(), authsid: AUTHSID, body: {} }).success).toBe(true);
  });

  test("findTool locates tools by name", () => {
    expect(findTool("authorization_server_list_secrets")?.method).toBe("POST");
    expect(findTool("authorization_server_get_entity_tag")?.method).toBe("HEAD");
    expect(findTool("missing")).toBeUndefined();
  });
});
