import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AuthorizationServerContract,
  type AuthorizationServerList,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const AUTHSID = "newauthServer2";
const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const ITEM = `${COLLECTION}/{authsid}`;
const BASE_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const ITEM_PARAMS = { ...BASE_PARAMS, authsid: AUTHSID };

const SERVER: AuthorizationServerContract = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/authorizationServers/${AUTHSID}`,
  name: AUTHSID,
  type: "Microsoft.ApiManagement/service/authorizationServers",
  properties: {
    authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
    clientId: "1",
    clientRegistrationEndpoint: "https://www.contoso.com/apps",
    displayName: "test3",
    grantTypes: ["authorizationCode", "implicit"],
    tokenEndpoint: "https://www.contoso.com/oauth2/token",
  },
};

const PAGE: AuthorizationServerList = {
  count: 2,
  nextLink: "https://management.azure.com/next",
  value: [SERVER],
};

const CREATED: AuthorizationServerContract = {
  ...SERVER,
  properties: {
    authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
    clientId: "1",
    clientRegistrationEndpoint: "https://www.contoso.com/apps",
    displayName: "test2",
    grantTypes: ["authorizationCode"],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION}`,
      `DELETE ${ITEM}`,
      `GET ${ITEM}`,
      `HEAD ${ITEM}`,
      `PATCH ${ITEM}`,
      `PUT ${ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "AuthorizationServer_ListByService",
      "AuthorizationServer_Delete",
      "AuthorizationServer_Get",
      "AuthorizationServer_GetEntityTag",
      "AuthorizationServer_Update",
      "AuthorizationServer_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listAuthorizationServers hits the collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listAuthorizationServers(BASE_PARAMS);
    expect(result.count).toBe(2);
    expect(result.value?.[0]?.name).toBe(AUTHSID);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/authorizationServers`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAuthorizationServers({
      ...BASE_PARAMS,
      filter: "name eq 'newauthServer2'",
      top: 10,
      skip: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'newauthServer2'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("getAuthorizationServer targets the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    const client = new OrchidClient({ fetch });
    const result = await client.getAuthorizationServer(ITEM_PARAMS);
    expect(result.properties?.displayName).toBe("test3");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/authorizationServers/${AUTHSID}`)).toBe(true);
  });

  test("getAuthorizationServerEntityTag returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "AAAA" } }));
    const client = new OrchidClient({ fetch });
    const tag = await client.getAuthorizationServerEntityTag(ITEM_PARAMS);
    expect(tag.etag).toBe("AAAA");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateAuthorizationServer sends the JSON body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED, 201, { ETag: "BBBB" }));
    const client = new OrchidClient({ fetch });
    const payload = {
      authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
      clientId: "1",
      clientRegistrationEndpoint: "https://www.contoso.com/apps",
      displayName: "test2",
      grantTypes: ["authorizationCode"] as const,
    };
    const result = await client.createOrUpdateAuthorizationServer({
      ...ITEM_PARAMS,
      ifMatch: "*",
      properties: { ...payload, grantTypes: [...payload.grantTypes] },
    });
    expect(result.properties?.displayName).toBe("test2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").displayName).toBe("test2");
  });

  test("updateAuthorizationServer sends PATCH with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.updateAuthorizationServer({
      ...ITEM_PARAMS,
      ifMatch: "*",
      properties: { displayName: "renamed" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}").displayName).toBe("renamed");
  });

  test("deleteAuthorizationServer sends DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.deleteAuthorizationServer({ ...ITEM_PARAMS, ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listAuthorizationServers(BASE_PARAMS, { apiVersion: "2020-06-01-preview" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAuthorizationServers(BASE_PARAMS);
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAuthorizationServers(BASE_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAuthorizationServers(BASE_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAuthorizationServers(BASE_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listAuthorizationServers({
        subscriptionId: SUB,
        resourceGroupName: "../other",
        serviceName: SERVICE,
      })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects authsid values violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getAuthorizationServer({ ...BASE_PARAMS, authsid: "bad#id" })
    ).rejects.toThrow("Invalid authsid");
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listAuthorizationServers({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: "-bad-",
      })
    ).rejects.toThrow("Invalid serviceName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listAuthorizationServers(BASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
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
      client.listAuthorizationServers(BASE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      [...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call with paging", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").count).toBe(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("create handler forwards the full payload", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("authorization_server_create_or_update", {
      ...ITEM_PARAMS,
      authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
      clientId: "1",
      clientRegistrationEndpoint: "https://www.contoso.com/apps",
      displayName: "test2",
      grantTypes: ["authorizationCode"],
      supportState: true,
    });
    expect(result.isError).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.displayName).toBe("test2");
    expect(sent.supportState).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("delete handler issues a DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("authorization_server_delete", {
      ...ITEM_PARAMS,
      ifMatch: "*",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PAGE)).fetch }));
    const invalid = await server.callTool("authorization_server_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("authorization_server_get", ITEM_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
