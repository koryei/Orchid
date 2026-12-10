import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AuthorizationServerCollection,
  type AuthorizationServerContract,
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

const SERVER: AuthorizationServerContract = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/authorizationServers/${AUTHSID}`,
  name: AUTHSID,
  type: "Microsoft.ApiManagement/service/authorizationServers",
  properties: {
    authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
    authorizationMethods: ["GET"],
    bearerTokenSendingMethods: ["authorizationHeader"],
    clientAuthenticationMethod: ["Basic"],
    clientId: "1",
    clientRegistrationEndpoint: "https://www.contoso.com/apps",
    clientSecret: "2",
    defaultScope: "read write",
    description: "test server",
    displayName: "test3",
    grantTypes: ["authorizationCode", "implicit"],
    resourceOwnerPassword: "pwd",
    resourceOwnerUsername: "un",
    supportState: true,
    tokenEndpoint: "https://www.contoso.com/oauth2/token",
  },
};

const PAGE: AuthorizationServerCollection = {
  count: 1,
  nextLink: "https://management.azure.com/next",
  value: [SERVER],
};

const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

function sortedKeys(entries: readonly { method: string; path: string }[]): string[] {
  return entries.map((entry) => `${entry.method} ${entry.path}`).sort();
}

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
    const result = await client.listAuthorizationServers(base);
    expect(result.value?.[0]?.name).toBe(AUTHSID);
    expect(result.count).toBe(1);
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/authorizationServers`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAuthorizationServers({
      ...base,
      filter: "name eq 'newauthServer'",
      top: 10,
      skip: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'newauthServer'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listAuthorizationServers(base, { apiVersion: "2019-12-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("getAuthorizationServer addresses the single-server path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    const client = new OrchidClient({ fetch });
    const result = await client.getAuthorizationServer({ ...base, authsid: AUTHSID });
    expect(result.properties?.displayName).toBe("test3");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/authorizationServers/${AUTHSID}`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("getAuthorizationServerEntityTag issues HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"AAAAAAA"' } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getAuthorizationServerEntityTag({ ...base, authsid: AUTHSID });
    expect(result.etag).toBe('"AAAAAAA"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateAuthorizationServer issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateAuthorizationServer({
      ...base,
      authsid: AUTHSID,
      body: SERVER,
    });
    expect(result.name).toBe(AUTHSID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(AUTHSID);
  });

  test("updateAuthorizationServer issues PATCH with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.updateAuthorizationServer({
      ...base,
      authsid: AUTHSID,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.displayName).toBe("renamed");
  });

  test("deleteAuthorizationServer issues DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteAuthorizationServer({
      ...base,
      authsid: AUTHSID,
      ifMatch: "*",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAuthorizationServers(base);
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAuthorizationServers(base).catch((err: unknown) => err);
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
    await expect(client.listAuthorizationServers(base)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAuthorizationServers(base)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listAuthorizationServers({ ...base, resourceGroupName: "../other" })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listAuthorizationServers({ ...base, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects authsid values violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getAuthorizationServer({ ...base, authsid: "bad#id" })).rejects.toThrow(
      "Invalid authsid"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listAuthorizationServers(base)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAuthorizationServers(base, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(sortedKeys(MCP_TOOLS)).toEqual(sortedKeys(SDK_ENDPOINTS));
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create-or-update schema requires the OpenAPI required properties", () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.name === "api_management_authorization_server_create_or_update"
    );
    if (!tool) {
      throw new Error("create-or-update tool missing");
    }
    const withoutRequired = tool.inputSchema.safeParse({
      ...base,
      authsid: AUTHSID,
      body: { properties: { displayName: "test3" } },
    });
    expect(withoutRequired.success).toBe(false);
    const complete = tool.inputSchema.safeParse({
      ...base,
      authsid: AUTHSID,
      body: { properties: SERVER.properties },
    });
    expect(complete.success).toBe(true);
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_authorization_server_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...base, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get, create, update and delete handlers execute their SDK calls", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith(`/${AUTHSID}`)) {
        return json(SERVER);
      }
      return json(PAGE);
    });
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = (name: string) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        throw new Error(`tool ${name} missing`);
      }
      return found;
    };

    const got = await byName("api_management_authorization_server_get").handler({
      ...base,
      authsid: AUTHSID,
    });
    expect(got.isError).toBeUndefined();

    const head = await byName("api_management_authorization_server_get_entity_tag").handler({
      ...base,
      authsid: AUTHSID,
    });
    expect(head.isError).toBeUndefined();

    const created = await byName("api_management_authorization_server_create_or_update").handler({
      ...base,
      authsid: AUTHSID,
      body: { properties: SERVER.properties },
    });
    expect(created.isError).toBeUndefined();

    const updated = await byName("api_management_authorization_server_update").handler({
      ...base,
      authsid: AUTHSID,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ updated: true });

    const deleted = await byName("api_management_authorization_server_delete").handler({
      ...base,
      authsid: AUTHSID,
      ifMatch: "*",
    });
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });

    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD", "PUT", "PATCH", "DELETE"]);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PAGE)).fetch }));
    const invalid = await server.callTool("api_management_authorization_server_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_authorization_server_get", {
      ...base,
      authsid: AUTHSID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
