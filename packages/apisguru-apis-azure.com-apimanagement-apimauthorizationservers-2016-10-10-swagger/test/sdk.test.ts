import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  SERVICE_PATH as SERVICE_PATH_TEMPLATE,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  AUTHSID,
  COLLECTION,
  ERROR_BODY,
  SERVER,
  SERVER_PARAMS,
  SERVER_PATH,
  SERVICE_PARAMS,
  SERVICE_PATH as RESOLVED_SERVICE_PATH,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const SERVER_TEMPLATE = `${SERVICE_PATH_TEMPLATE}/{authsid}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_PATH_TEMPLATE}`,
      `DELETE ${SERVER_TEMPLATE}`,
      `GET ${SERVER_TEMPLATE}`,
      `PATCH ${SERVER_TEMPLATE}`,
      `PUT ${SERVER_TEMPLATE}`,
    ]);
    expect(RESOLVED_SERVICE_PATH).toBe(SERVICE_PATH_TEMPLATE.replace("{subscriptionId}", SERVICE_PARAMS.subscriptionId)
      .replace("{resourceGroupName}", SERVICE_PARAMS.resourceGroupName)
      .replace("{serviceName}", SERVICE_PARAMS.serviceName));
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("authorizationServersListByService forwards OData query options and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.authorizationServersListByService({
      ...SERVICE_PARAMS,
      query: { filter: "name eq 'orchid'", top: 10, skip: 5 },
    });
    expect(result).toEqual(COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(RESOLVED_SERVICE_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'orchid'");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits unset OData options and resolves the token lazily on each call", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.authorizationServersListByService(SERVICE_PARAMS);
    await client.authorizationServersListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    expect(refreshes).toBe(2);
  });

  test("authorizationServersGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 200, { ETag: 'W/"etag-1"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.authorizationServersGet(SERVER_PARAMS);
    expect(result.name).toBe("Orchid OAuth");
    expect(calls[0]?.url.pathname).toBe(SERVER_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("authorizationServersCreateOrUpdate sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServersCreateOrUpdate({ ...SERVER_PARAMS, body: SERVER });
    expect(result?.clientId).toBe("client-id-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe("Orchid OAuth");
  });

  test("authorizationServersUpdate sends If-Match and returns undefined for 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServersUpdate({
      ...SERVER_PARAMS,
      ifMatch: 'W/"etag-1"',
      body: { name: "Renamed" },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('W/"etag-1"');
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe("Renamed");
  });

  test("authorizationServersDelete sends If-Match and resolves for 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.authorizationServersDelete({ ...SERVER_PARAMS, ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ERROR_BODY, 429, { "Retry-After": "0" }) : json(SERVER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.authorizationServersGet(SERVER_PARAMS)).resolves.toEqual(SERVER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.authorizationServersGet(SERVER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_BODY);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authorizationServersGet(SERVER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.authorizationServersGet(SERVER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and invalid service names in path parameters", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    await expect(client.authorizationServersGet({ ...SERVER_PARAMS, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
    await expect(client.authorizationServersGet({ ...SERVER_PARAMS, authsid: "bad?sid" })).rejects.toThrow(
      "Invalid authsid"
    );
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SERVICE_PATH_TEMPLATE)).toThrow("Unsupported protocol");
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
      client.authorizationServersListByService(SERVICE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${SERVICE_PATH_TEMPLATE}`,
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

  test("authorization_servers_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_servers_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("authorization_servers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_BODY, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("authorization_servers_get", {
      ...SERVICE_PARAMS,
      authsid: "bad?sid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authorization_servers_get", SERVER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, update and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json(SERVER, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("authorization_servers_create_or_update", {
      ...SERVER_PARAMS,
      body: { name: "Orchid OAuth", clientId: "client-id-1" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").clientId).toBe("client-id-1");

    const updated = await server.callTool("authorization_servers_update", {
      ...SERVER_PARAMS,
      ifMatch: "*",
      body: { name: "Renamed" },
    });
    expect(updated.isError).toBeUndefined();

    const deleted = await server.callTool("authorization_servers_delete", {
      ...SERVER_PARAMS,
      ifMatch: `W/"etag-${AUTHSID}"`,
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}").deleted).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(COLLECTION)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    const toolIds = server.tools.map((tool) => tool.operationId);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolIds).toContain(endpoint.operationId);
    }
  });
});
