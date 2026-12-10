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
const SID = "newauthServer";
const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const ENTITY = `${COLLECTION}/{authsid}`;
const REAL_COLLECTION = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/authorizationServers`;
const REAL_ENTITY = `${REAL_COLLECTION}/${SID}`;

const SERVER: AuthorizationServerContract = {
  id: REAL_ENTITY,
  name: SID,
  type: "Microsoft.ApiManagement/service/authorizationServers",
  properties: {
    displayName: "test2",
    authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
    clientRegistrationEndpoint: "https://www.contoso.com/apps",
    clientId: "1",
    grantTypes: ["authorizationCode", "implicit"],
    authorizationMethods: ["GET"],
  },
};

const PAGE: AuthorizationServerCollection = {
  count: 1,
  value: [SERVER],
  nextLink: "",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION}`,
      `DELETE ${ENTITY}`,
      `GET ${ENTITY}`,
      `HEAD ${ENTITY}`,
      `PATCH ${ENTITY}`,
      `PUT ${ENTITY}`,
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
  test("listByService hits the authorizationServers collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.value?.[0]?.properties?.displayName).toBe("test2");
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(REAL_COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      filter: "name eq 'newauthServer'",
      top: 10,
      skip: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'newauthServer'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get retrieves a single authorization server", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    const client = new OrchidClient({ fetch });
    const result = await client.get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
    });
    expect(result.name).toBe(SID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_ENTITY);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEntityTag issues a HEAD request and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEntityTag({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_ENTITY);
  });

  test("delete sends If-Match and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.delete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
      ifMatch: "*",
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("update sends PATCH with a JSON body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.update({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
      ifMatch: "*",
      body: { properties: { displayName: "updated" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "updated" } });
  });

  test("createOrUpdate sends PUT and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
      body: SERVER,
    });
    expect(created.id).toBe(REAL_ENTITY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ name: SID });
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch });
    await client.listByService(
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      { apiVersion: "2019-12-01" }
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, authsid: SID })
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
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, authsid: SID })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: "../other", serviceName: SERVICE })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, authsid: "../../x" })
    ).rejects.toThrow("Invalid authsid");
  });

  test("rejects service names and authsid values violating the OpenAPI patterns", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: "-bad-" })
    ).rejects.toThrow("Invalid serviceName");
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, authsid: "-bad-" })
    ).rejects.toThrow("Invalid authsid");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Invalid CRLF sequence");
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
      client.listByService(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      top: 1,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the entity payload", async () => {
    const { fetch } = mockFetch(() => json(SERVER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("authorization_server_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(SID);
  });

  test("delete tool handler requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("authorization_server_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
    });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("authorization_server_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
      ifMatch: "*",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("create_or_update and update tool handlers send bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SERVER, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("authorization_server_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
      body: { properties: { displayName: "test2" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("authorization_server_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
      ifMatch: "*",
      body: { properties: { displayName: "test3" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
  });

  test("get_entity_tag tool handler issues a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("authorization_server_get_entity_tag", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("authorization_server_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      authsid: SID,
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
