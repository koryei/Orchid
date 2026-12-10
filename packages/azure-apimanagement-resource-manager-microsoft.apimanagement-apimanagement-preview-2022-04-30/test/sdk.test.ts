import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  AUTHORIZATION_SERVER,
  AUTHORIZATION_SERVER_COLLECTION,
  AUTHORIZATION_SERVER_PATH,
  AUTHORIZATION_SERVER_SECRETS,
  AUTHORIZATION_SERVER_SECRETS_TEMPLATE,
  AUTHORIZATION_SERVERS_PATH,
  AUTHORIZATION_SERVERS_TEMPLATE,
  AUTHORIZATION_SERVER_TEMPLATE,
  AUTHSID,
  ETAG,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const ITEM_PARAMS = { ...SERVICE_PARAMS, authsid: AUTHSID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${AUTHORIZATION_SERVERS_TEMPLATE}`,
      `HEAD ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `GET ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `PUT ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `PATCH ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `DELETE ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `POST ${AUTHORIZATION_SERVER_SECRETS_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("authorizationServerListByService forwards OData paging and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTHORIZATION_SERVER_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.authorizationServerListByService({ ...SERVICE_PARAMS, $top: 5, $skip: 2 });
    expect(result).toEqual(AUTHORIZATION_SERVER_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(AUTHORIZATION_SERVERS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("authorizationServerGet interpolates path params and surfaces the ETag", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTHORIZATION_SERVER, 200, { ETag: ETAG }));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.authorizationServerGet(ITEM_PARAMS);
    expect(result.etag).toBe(ETAG);
    expect(result.body.properties?.displayName).toBe("Orchid OAuth2 Server");
    expect(calls[0]?.url.pathname).toBe(AUTHORIZATION_SERVER_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("authorizationServerGetEntityTag performs a HEAD request without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: ETAG } }));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerGetEntityTag(ITEM_PARAMS);
    expect(result.etag).toBe(ETAG);
    expect(result.body).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(AUTHORIZATION_SERVER_PATH);
  });

  test("authorizationServerCreateOrUpdate sends the JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTHORIZATION_SERVER, 201, { ETag: ETAG }));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerCreateOrUpdate(ITEM_PARAMS, AUTHORIZATION_SERVER, {
      ifMatch: ETAG,
    });
    expect(result.etag).toBe(ETAG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(AUTHORIZATION_SERVER);
  });

  test("authorizationServerUpdate patches with a required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTHORIZATION_SERVER, 200, { ETag: ETAG }));
    const client = new OrchidClient({ fetch });
    await client.authorizationServerUpdate(ITEM_PARAMS, { properties: { displayName: "Renamed" } }, { ifMatch: "*" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Renamed" } });
  });

  test("authorizationServerDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.authorizationServerDelete(ITEM_PARAMS, { ifMatch: ETAG })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
  });

  test("authorizationServerListSecrets posts to the listSecrets route", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTHORIZATION_SERVER_SECRETS, 200, { ETag: ETAG }));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerListSecrets(ITEM_PARAMS);
    expect(result.body.clientSecret).toBe("super-secret-value");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${AUTHORIZATION_SERVER_PATH}/listSecrets`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(AUTHORIZATION_SERVER_COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.authorizationServerListByService(SERVICE_PARAMS)).resolves.toEqual(
      AUTHORIZATION_SERVER_COLLECTION
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.authorizationServerListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authorizationServerGet(ITEM_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.authorizationServerGet(ITEM_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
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
      client.authorizationServerListByService(SERVICE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${AUTHORIZATION_SERVERS_TEMPLATE}`,
      `HEAD ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `GET ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `PUT ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `PATCH ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `DELETE ${AUTHORIZATION_SERVER_TEMPLATE}`,
      `POST ${AUTHORIZATION_SERVER_SECRETS_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("authorization_server_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(AUTHORIZATION_SERVER, 200, { ETag: ETAG }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_get");
    if (!tool) {
      throw new Error("authorization_server_get tool missing");
    }
    const result = await tool.handler(ITEM_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ etag: ETAG, body: AUTHORIZATION_SERVER });
  });

  test("authorization_server_list_by_service validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("authorization_server_list_by_service", {
      ...SERVICE_PARAMS,
      $top: -4,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authorization_server_list_by_service", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("authorization_server_delete handler deletes through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_delete");
    if (!tool) {
      throw new Error("authorization_server_delete tool missing");
    }
    const result = await tool.handler({ ...ITEM_PARAMS, ifMatch: ETAG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true, authsid: AUTHSID });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
