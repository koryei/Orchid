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

const SERVERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_TEMPLATE = `${SERVERS_TEMPLATE}/{authsid}`;
const SERVERS_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/authorizationServers";
const SERVER_PATH = `${SERVERS_PATH}/newauthServer`;

const SAMPLE_SERVER: AuthorizationServerContract = {
  id: SERVER_PATH,
  name: "newauthServer",
  properties: {
    authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
    authorizationMethods: ["GET"],
    bearerTokenSendingMethods: ["authorizationHeader"],
    clientId: "1",
    clientRegistrationEndpoint: "https://www.contoso.com/apps",
    clientSecret: "2",
    defaultScope: "read write",
    description: "test server",
    displayName: "test2",
    grantTypes: ["authorizationCode", "implicit"],
    resourceOwnerPassword: "pwd",
    resourceOwnerUsername: "un",
    supportState: true,
    tokenEndpoint: "https://www.contoso.com/oauth2/token",
  },
  type: "Microsoft.ApiManagement/service/authorizationServers",
};

const SAMPLE_PAGE: AuthorizationServerCollection = {
  count: 1,
  value: [SAMPLE_SERVER],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVERS_TEMPLATE}`,
      `HEAD ${SERVER_TEMPLATE}`,
      `GET ${SERVER_TEMPLATE}`,
      `PUT ${SERVER_TEMPLATE}`,
      `PATCH ${SERVER_TEMPLATE}`,
      `DELETE ${SERVER_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "AuthorizationServer_ListByService",
      "AuthorizationServer_GetEntityTag",
      "AuthorizationServer_Get",
      "AuthorizationServer_CreateOrUpdate",
      "AuthorizationServer_Update",
      "AuthorizationServer_Delete",
    ]);
  });
});

describe("OrchidClient", () => {
  test("authorizationServerListByService decodes the paged payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.authorizationServerListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SERVERS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("list forwards $filter, $top and $skip", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.authorizationServerListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'newauthServer'",
      top: 10,
      skip: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'newauthServer'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("every endpoint hits the right verb, path and headers", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-1" } });
      }
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      return json(SAMPLE_SERVER);
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });

    const got = await client.authorizationServerGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
    });
    expect(got).toEqual(SAMPLE_SERVER);

    const etag = await client.authorizationServerGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
    });
    expect(etag).toEqual({ status: 200, etag: "etag-1" });

    const created = await client.authorizationServerCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
      body: SAMPLE_SERVER,
    });
    expect(created).toEqual(SAMPLE_SERVER);

    const updated = await client.authorizationServerUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    expect(updated.status).toBe(204);

    const deleted = await client.authorizationServerDelete({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
      ifMatch: "*",
    });
    expect(deleted.status).toBe(204);

    expect(calls.map((c) => c.method)).toEqual(["GET", "HEAD", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(SERVER_PATH);
      expect(new URL(call.url).searchParams.get("api-version")).toBe("2018-06-01-preview");
    }
    expect(calls[2]?.headers.get("If-Match")).toBeNull();
    expect(calls[3]?.headers.get("If-Match")).toBe("*");
    expect(calls[4]?.headers.get("If-Match")).toBe("*");
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(SAMPLE_SERVER);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ properties: { description: "updated" } });
  });

  test("createOrUpdate forwards an If-Match header when supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SERVER));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.authorizationServerCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
      ifMatch: "etag-9",
      body: { properties: { description: "created" } },
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("delete requires an If-Match value", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.authorizationServerDelete({
        resourceGroupName: "rg1",
        serviceName: "svc",
        authsid: "id1",
      })
    ).rejects.toThrow("If-Match header is required");
  });

  test("encodes path segments and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/",
      subscriptionId: "s/1",
    });
    await client.authorizationServerGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      authsid: "a/b",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/authorizationServers/a%2Fb")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    const page = await client.authorizationServerListByService({
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client
      .authorizationServerListByService({ resourceGroupName: "rg1", serviceName: "svc" })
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
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.authorizationServerGet({ resourceGroupName: "rg1", serviceName: "svc", authsid: "id1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.authorizationServerGet({ resourceGroupName: "rg1", serviceName: "svc", authsid: "id1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.authorizationServerListByService(
        { resourceGroupName: "rg1", serviceName: "svc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/authorizationServers")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.authorizationServerListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVERS_TEMPLATE}`,
      `HEAD ${SERVER_TEMPLATE}`,
      `GET ${SERVER_TEMPLATE}`,
      `PUT ${SERVER_TEMPLATE}`,
      `PATCH ${SERVER_TEMPLATE}`,
      `DELETE ${SERVER_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls for every endpoint", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "e" } });
      }
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(SAMPLE_SERVER);
      }
      if (url.pathname.endsWith("/newauthServer")) {
        return json(SAMPLE_SERVER);
      }
      return json(SAMPLE_PAGE);
    });
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const call = async (name: string, input: unknown) => {
      const tool = byName.get(name);
      if (!tool) {
        throw new Error(`tool ${name} missing`);
      }
      return tool.handler(input);
    };

    const list = await call("authorization_server_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(JSON.parse(list.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);

    const head = await call("authorization_server_get_entity_tag", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
    });
    expect(JSON.parse(head.content[0]?.text ?? "{}")).toEqual({ status: 200, etag: "e" });

    const got = await call("authorization_server_get", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
    });
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(SAMPLE_SERVER);

    const created = await call("authorization_server_create_or_update", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
      body: { properties: { description: "created" } },
    });
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual(SAMPLE_SERVER);

    const updated = await call("authorization_server_update", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
      ifMatch: "*",
      body: { properties: { description: "updated" } },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ status: 204, etag: null });

    const deleted = await call("authorization_server_delete", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      authsid: "newauthServer",
      ifMatch: "*",
    });
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ status: 204, etag: null });

    expect(calls.map((c) => c.method)).toEqual(["GET", "HEAD", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("authorization_server_list_by_service", {
      resourceGroupName: "",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authorization_server_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
