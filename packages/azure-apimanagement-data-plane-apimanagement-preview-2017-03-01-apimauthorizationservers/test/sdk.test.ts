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

const BASE_URL = "https://apim.contoso.net";
const AUTHSID = "newauthServer2";
const COLLECTION = "/authorizationServers";
const ITEM = `${COLLECTION}/{authsid}`;

const SERVER: AuthorizationServerContract = {
  id: `/authorizationServers/${AUTHSID}`,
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
    grantTypes: ["authorizationCode", "implicit"],
    name: "test3",
    resourceOwnerPassword: "pwd",
    resourceOwnerUsername: "un",
    supportState: true,
    tokenEndpoint: "https://www.contoso.com/oauth2/token",
  },
};

const PAGE: AuthorizationServerCollection = {
  count: 1,
  nextLink: "https://apim.contoso.net/authorizationServers?$skip=1",
  value: [SERVER],
};

function sortedKeys(entries: readonly { method: string; path: string }[]): string[] {
  return entries.map((entry) => `${entry.method} ${entry.path}`).sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION}`,
      `GET ${ITEM}`,
      `PUT ${ITEM}`,
      `PATCH ${ITEM}`,
      `DELETE ${ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "AuthorizationServer_List",
      "AuthorizationServer_Get",
      "AuthorizationServer_CreateOrUpdate",
      "AuthorizationServer_Update",
      "AuthorizationServer_Delete",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listAuthorizationServers hits the collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, apiKey: "apim-key-1" });
    const result = await client.listAuthorizationServers();
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.properties?.name).toBe("test3");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE_URL);
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("apim-key-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: BASE_URL });
    await client.listAuthorizationServers({ filter: "name eq 'newauthServer'", top: 10, skip: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'newauthServer'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    await client.listAuthorizationServers({}, { apiVersion: "2019-12-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("getAuthorizationServer addresses the single-server path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 200, { ETag: '"AAAAAAA"' }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const result = await client.getAuthorizationServer({ authsid: AUTHSID });
    expect(result.properties?.clientId).toBe("1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${COLLECTION}/${AUTHSID}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateAuthorizationServer issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const result = await client.createOrUpdateAuthorizationServer({ authsid: AUTHSID, body: SERVER });
    expect(result.id).toBe(SERVER.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.name).toBe("test3");
  });

  test("updateAuthorizationServer issues PATCH with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    await client.updateAuthorizationServer({
      authsid: AUTHSID,
      ifMatch: "*",
      body: { properties: { description: "renamed" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.description).toBe("renamed");
  });

  test("deleteAuthorizationServer issues DELETE with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const result = await client.deleteAuthorizationServer({ authsid: AUTHSID, ifMatch: "*" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAuthorizationServers();
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAuthorizationServers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, maxRetries: 3 });
    await expect(client.listAuthorizationServers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, maxRetries: 0 });
    await expect(client.listAuthorizationServers()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: BASE_URL });
    await expect(client.getAuthorizationServer({ authsid: "../other" })).rejects.toThrow("Invalid authsid");
  });

  test("rejects authsid values violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: BASE_URL });
    await expect(client.getAuthorizationServer({ authsid: "bad#id" })).rejects.toThrow("Invalid authsid");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      baseUrl: BASE_URL,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listAuthorizationServers()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: BASE_URL, maxRetries: 0 });
    await expect(client.listAuthorizationServers({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/authorizationServers")).toThrow("Unsupported protocol");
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
      authsid: AUTHSID,
      body: { properties: { name: "test3" } },
    });
    expect(withoutRequired.success).toBe(false);
    const complete = tool.inputSchema.safeParse({ authsid: AUTHSID, body: SERVER });
    expect(complete.success).toBe(true);
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const tool = tools.find((entry) => entry.name === "api_management_authorization_server_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ top: 1 });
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
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const byName = (name: string) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        throw new Error(`tool ${name} missing`);
      }
      return found;
    };

    const got = await byName("api_management_authorization_server_get").handler({ authsid: AUTHSID });
    expect(got.isError).toBeUndefined();

    const created = await byName("api_management_authorization_server_create_or_update").handler({
      authsid: AUTHSID,
      body: SERVER,
    });
    expect(created.isError).toBeUndefined();

    const updated = await byName("api_management_authorization_server_update").handler({
      authsid: AUTHSID,
      ifMatch: "*",
      body: { properties: { description: "renamed" } },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ updated: true });

    const deleted = await byName("api_management_authorization_server_delete").handler({
      authsid: AUTHSID,
      ifMatch: "*",
    });
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PAGE)).fetch }));
    const invalid = await server.callTool("api_management_authorization_server_get", {});
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const failure = await server.callTool("api_management_authorization_server_get", { authsid: AUTHSID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
