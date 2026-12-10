import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const RESOURCE_GROUP = "rg1";
const SERVICE_NAME = "apimService1";
const AUTHSID = "newauthServer2";

const SERVERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_TEMPLATE = `${SERVERS_TEMPLATE}/{authsid}`;
const SECRETS_TEMPLATE = `${SERVER_TEMPLATE}/listSecrets`;

const SERVERS_URL_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/authorizationServers`;
const SERVER_URL_PATH = `${SERVERS_URL_PATH}/${AUTHSID}`;
const SECRETS_URL_PATH = `${SERVER_URL_PATH}/listSecrets`;

const BASE_SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const SERVER_SCOPE = { ...BASE_SCOPE, authsid: AUTHSID } as const;

const SERVER_ENTITY = {
  id: SERVER_URL_PATH,
  name: AUTHSID,
  type: "Microsoft.ApiManagement/service/authorizationServers",
  properties: {
    authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
    authorizationMethods: ["GET"],
    bearerTokenSendingMethods: ["authorizationHeader"],
    clientAuthenticationMethod: ["Basic"],
    clientId: "1",
    clientRegistrationEndpoint: "https://www.contoso.com/apps",
    defaultScope: "read write",
    description: "test server",
    displayName: "test3",
    grantTypes: ["authorizationCode", "implicit"],
    supportState: true,
    tokenEndpoint: "https://www.contoso.com/oauth2/token",
  },
} as const;

const SERVER_PAGE = { count: 1, value: [SERVER_ENTITY] };
const SECRETS = { clientSecret: "2" };

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVERS_TEMPLATE}`,
      `HEAD ${SERVER_TEMPLATE}`,
      `GET ${SERVER_TEMPLATE}`,
      `PUT ${SERVER_TEMPLATE}`,
      `PATCH ${SERVER_TEMPLATE}`,
      `DELETE ${SERVER_TEMPLATE}`,
      `POST ${SECRETS_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("authorizationServerListByService hits the collection path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.authorizationServerListByService(BASE_SCOPE);
    expect(result).toEqual(SERVER_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SERVERS_URL_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards $filter, $top and $skip query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_PAGE));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.authorizationServerListByService({
      ...BASE_SCOPE,
      filter: "name eq 'newauth'",
      top: 10,
      skip: 5,
    });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'newauth'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("omits undefined optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await new OrchidClient({ fetch }).authorizationServerListByService(BASE_SCOPE);
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
  });

  test("authorizationServerGet returns the entity", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_ENTITY));
    const result = await new OrchidClient({ fetch }).authorizationServerGet(SERVER_SCOPE);
    expect(result).toEqual(SERVER_ENTITY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(SERVER_URL_PATH);
  });

  test("authorizationServerGetEntityTag performs HEAD and exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "AAAAAAA" } }));
    const headers = await new OrchidClient({ fetch }).authorizationServerGetEntityTag(SERVER_SCOPE);
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(SERVER_URL_PATH);
    expect(headers.get("ETag")).toBe("AAAAAAA");
  });

  test("authorizationServerCreateOrUpdate sends a PUT body without If-Match when omitted", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_ENTITY, 201));
    const created = await new OrchidClient({ fetch }).authorizationServerCreateOrUpdate({
      ...SERVER_SCOPE,
      body: SERVER_ENTITY,
    });
    expect(created).toEqual(SERVER_ENTITY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.has("If-Match")).toBe(false);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("authorizationServerCreateOrUpdate forwards If-Match when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_ENTITY, 200));
    await new OrchidClient({ fetch }).authorizationServerCreateOrUpdate({
      ...SERVER_SCOPE,
      ifMatch: "etag-2",
      body: SERVER_ENTITY,
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("authorizationServerUpdate sends a PATCH body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    await new OrchidClient({ fetch }).authorizationServerUpdate({
      ...SERVER_SCOPE,
      ifMatch: "etag-1",
      body: SERVER_ENTITY,
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(JSON.parse(JSON.stringify(SERVER_ENTITY)));
  });

  test("authorizationServerDelete sends If-Match and resolves for 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    await new OrchidClient({ fetch }).authorizationServerDelete({ ...SERVER_SCOPE, ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.pathname).toBe(SERVER_URL_PATH);
  });

  test("authorizationServerListSecrets posts to listSecrets", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const result = await new OrchidClient({ fetch }).authorizationServerListSecrets(SERVER_SCOPE);
    expect(result.clientSecret).toBe("2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(SECRETS_URL_PATH);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.authorizationServerListByService(BASE_SCOPE);
    await client.authorizationServerGet(SERVER_SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(SERVER_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.authorizationServerListByService(BASE_SCOPE)).resolves.toEqual(SERVER_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.authorizationServerGet(SERVER_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authorizationServerGet(SERVER_SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.authorizationServerListByService(BASE_SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SERVER_TEMPLATE, { ...SERVER_SCOPE, resourceGroupName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(SERVER_TEMPLATE, { ...SERVER_SCOPE, authsid: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(SERVER_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs and encodes path parameters", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SERVERS_TEMPLATE, BASE_SCOPE)).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient().buildUrl(SERVER_TEMPLATE, { ...SERVER_SCOPE, authsid: "auth server" });
    expect(url.pathname.endsWith(`/${encodeURIComponent("auth server")}`)).toBe(true);
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(SERVER_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.authorizationServerListByService(BASE_SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.authorizationServerListByService(BASE_SCOPE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("validates the authsid pattern from the OpenAPI document", () => {
    const deleteTool = MCP_TOOLS.find((tool) => tool.operationId === "AuthorizationServer_Delete");
    if (!deleteTool) {
      throw new Error("delete tool missing");
    }
    expect(deleteTool.inputSchema.safeParse({ ...SERVER_SCOPE, ifMatch: "*" }).success).toBe(true);
    expect(deleteTool.inputSchema.safeParse({ ...SERVER_SCOPE, authsid: "bad#id", ifMatch: "*" }).success).toBe(false);
    expect(deleteTool.inputSchema.safeParse(SERVER_SCOPE).success).toBe(false);
  });

  test("list handler executes the SDK call and serialises the result", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...BASE_SCOPE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVER_PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("get_entity_tag handler reports the ETag from the HEAD response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "tag-9" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_get_entity_tag");
    if (!tool) {
      throw new Error("entity tag tool missing");
    }
    const result = await tool.handler(SERVER_SCOPE);
    expect(result.content[0]?.text).toBe(JSON.stringify({ ETag: "tag-9" }));
  });

  test("list_secrets handler returns the client secret", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_list_secrets");
    if (!tool) {
      throw new Error("list secrets tool missing");
    }
    const result = await tool.handler(SERVER_SCOPE);
    expect(result.content[0]?.text).toBe(JSON.stringify(SECRETS));
    expect(calls[0]?.method).toBe("POST");
  });

  test("create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_ENTITY, 200));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_create_or_update");
    if (!tool) {
      throw new Error("create tool missing");
    }
    const result = await tool.handler({ ...SERVER_SCOPE, body: SERVER_ENTITY });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(AUTHSID);
  });

  test("delete handler sends If-Match through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler({ ...SERVER_SCOPE, ifMatch: "etag-3" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-3");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("authorization_server_get", { ...BASE_SCOPE, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authorization_server_get", SERVER_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-33"
    );
  });
});
