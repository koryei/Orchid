import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AuthorizationServerContract,
  type GrantType,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE_NAME = "apim-orchid";
const AUTHSID = "auth-1";
const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/authorizationServers`;
const SERVER_PATH = `${SERVICE_PATH}/${AUTHSID}`;
const API_VERSION = "2023-05-01-preview";

const GRANT_TYPES: readonly GrantType[] = ["authorizationCode", "implicit"];

const SERVER_CONTRACT: AuthorizationServerContract = {
  id: SERVER_PATH,
  type: "Microsoft.ApiManagement/service/authorizationServers",
  name: AUTHSID,
  properties: {
    description: "Authorization server used by the Orchid test suite",
    clientId: "client-id",
    grantTypes: GRANT_TYPES,
    authorizationEndpoint: "https://login.example.test/authorize",
    tokenEndpoint: "https://login.example.test/token",
  },
};

const SECRETS = {
  clientSecret: "fake-client-secret",
  resourceOwnerUsername: "fake-owner",
  resourceOwnerPassword: "fake-owner-secret",
};

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly headers: Headers;
  readonly body: string;
}

type Responder = (request: Request, url: URL, body: string) => Response | Promise<Response>;

let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";
const recorded: Recorded[] = [];
let responder: Responder = () => json(SERVER_CONTRACT);

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;
const SERVER_PARAMS = { ...PARAMS, authsid: AUTHSID } as const;

function client(
  options: { accessToken?: string; maxRetries?: number; headers?: Record<string, string> } = {}
): OrchidClient {
  return createClient({ baseUrl, maxRetries: options.maxRetries ?? 0, baseDelayMs: 1, ...options });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        headers: new Headers(request.headers),
        body,
      });
      return responder(request, url, body);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

beforeEach(() => {
  recorded.length = 0;
  responder = () => json(SERVER_CONTRACT);
});

describe("OrchidClient against a live mock server", () => {
  test("list sends api-version, auth header and OData paging", async () => {
    responder = () => json({ value: [SERVER_CONTRACT], count: 1 });
    const result = await client({ accessToken: "token-123" }).authorizationServerListByService({
      ...PARAMS,
      filter: "name eq 'auth-1'",
      top: 10,
      skip: 5,
    });
    expect(result.count).toBe(1);
    expect(recorded).toHaveLength(1);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe(SERVICE_PATH);
    expect(call?.query.get("api-version")).toBe(API_VERSION);
    expect(call?.query.get("$filter")).toBe("name eq 'auth-1'");
    expect(call?.query.get("$top")).toBe("10");
    expect(call?.query.get("$skip")).toBe("5");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("omits paging parameters that were not supplied", async () => {
    await client().authorizationServerListByService(PARAMS);
    const call = recorded[0];
    expect(call?.query.has("$filter")).toBe(false);
    expect(call?.query.has("$top")).toBe(false);
    expect(call?.query.has("$skip")).toBe(false);
    expect(call?.headers.has("Authorization")).toBe(false);
  });

  test("get reads the contract and the HEAD variant reads the ETag header", async () => {
    responder = (request) =>
      request.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
        : json(SERVER_CONTRACT);
    const c = client();
    expect(await c.authorizationServerGet(SERVER_PARAMS)).toEqual(SERVER_CONTRACT);
    const tag = await c.authorizationServerGetEntityTag(SERVER_PARAMS);
    expect(tag.etag).toBe('"etag-1"');
    expect(recorded.map((call) => call.method)).toEqual(["GET", "HEAD"]);
    expect(recorded[1]?.path).toBe(SERVER_PATH);
  });

  test("createOrUpdate PUTs the JSON body with If-Match", async () => {
    const result = await client().authorizationServerCreateOrUpdate(SERVER_PARAMS, SERVER_CONTRACT, {
      ifMatch: '"etag-1"',
    });
    expect(result.name).toBe(AUTHSID);
    const call = recorded[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(call?.body ?? "{}")).toEqual(SERVER_CONTRACT);
  });

  test("update PATCHes and delete resolves to undefined on 204", async () => {
    responder = (request) =>
      request.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVER_CONTRACT);
    const c = client();
    const updated = await c.authorizationServerUpdate(SERVER_PARAMS, { properties: { description: "d" } });
    expect(updated).toEqual(SERVER_CONTRACT);
    await expect(c.authorizationServerDelete(SERVER_PARAMS)).resolves.toBeUndefined();
    expect(recorded.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("listSecrets POSTs to the listSecrets sub-resource", async () => {
    responder = () => json(SECRETS);
    const secrets = await client().authorizationServerListSecrets(SERVER_PARAMS);
    expect(secrets.clientSecret).toBe("fake-client-secret");
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.path).toBe(`${SERVER_PATH}/listSecrets`);
  });

  test("retries 429 responses and then succeeds", async () => {
    let calls = 0;
    responder = () => {
      calls += 1;
      return calls === 1
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
        : json(SERVER_CONTRACT);
    };
    const result = await client({ maxRetries: 2 }).authorizationServerGet(SERVER_PARAMS);
    expect(result.name).toBe(AUTHSID);
    expect(recorded).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    responder = () => json({ code: "ServiceUnavailable" }, 503);
    const error = await client({ maxRetries: 1 })
      .authorizationServerGet(SERVER_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(recorded).toHaveLength(2);
  });

  test("does not retry a 404 client error", async () => {
    responder = () => json({ code: "NotFound" }, 404);
    await expect(client({ maxRetries: 3 }).authorizationServerGet(SERVER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(recorded).toHaveLength(1);
  });

  test("rejects malformed JSON on a 200 response", async () => {
    responder = () => new Response("{not-json", { status: 200 });
    await expect(client().authorizationServerGet(SERVER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("encodes path parameters and blocks traversal, SSRF and CRLF injection", async () => {
    const c = client();
    await c.authorizationServerGet({ ...SERVER_PARAMS, authsid: "auth 1" });
    expect(recorded[0]?.path).toBe(`${SERVICE_PATH}/auth%201`);
    expect(() => c.buildUrl(`${SERVICE_PATH}/{authsid}`, { authsid: "../other" })).toThrow("Unsafe path parameter");
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl(SERVICE_PATH)).toThrow(
      "Unsupported protocol"
    );
    expect(() => c.buildUrl(`${SERVICE_PATH}/{authsid}`)).toThrow("Missing required path parameter");
    await expect(client({ headers: { "X-Bad": "a\r\nb" } }).authorizationServerGet(SERVER_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get and listSecrets handlers execute the SDK call", async () => {
    responder = (request) =>
      new URL(request.url).pathname.endsWith("/listSecrets") ? json(SECRETS) : json(SERVER_CONTRACT);
    const tools = createMcpTools(client());
    const getTool = tools.find((entry) => entry.name === "authorization_server_get");
    const secretsTool = tools.find((entry) => entry.name === "authorization_server_list_secrets");
    if (!getTool || !secretsTool) {
      throw new Error("expected MCP tools are missing");
    }
    const got = await getTool.handler(SERVER_PARAMS);
    expect(got.isError).toBeUndefined();
    expect(got.content[0]?.text).toBe(JSON.stringify(SERVER_CONTRACT));
    const secrets = await secretsTool.handler(SERVER_PARAMS);
    expect(secrets.content[0]?.text).toBe(JSON.stringify(SECRETS));
  });

  test("validates input and reports HTTP failures through callTool", async () => {
    responder = () => json({ code: "NotFound" }, 404);
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("authorization_server_get", { ...SERVER_PARAMS, authsid: "bad/id" });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("authorization_server_get", SERVER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("delete handler reports the deleted resource", async () => {
    responder = () => new Response(null, { status: 204 });
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("authorization_server_delete", { ...SERVER_PARAMS, ifMatch: '"etag-1"' });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true, authsid: AUTHSID });
    expect(recorded[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });
});
