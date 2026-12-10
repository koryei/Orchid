import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  AUTH_SERVER,
  AUTH_SERVER_COLLECTION,
  AUTH_SERVER_PARAMS,
  AUTH_SERVER_PATH,
  AUTH_SERVER_SECRETS,
  SERVICE,
  SERVICE_BASE,
  TEMPLATES,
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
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
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.authorizationServers}`,
      `HEAD ${TEMPLATES.authorizationServer}`,
      `GET ${TEMPLATES.authorizationServer}`,
      `PUT ${TEMPLATES.authorizationServer}`,
      `PATCH ${TEMPLATES.authorizationServer}`,
      `DELETE ${TEMPLATES.authorizationServer}`,
      `POST ${TEMPLATES.authorizationServerSecrets}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("authorizationServerListByService hits the collection path with api-version and paging", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTH_SERVER_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.authorizationServerListByService({ ...SERVICE, top: 5, skip: 0, filter: "name eq 'x'" });
    expect(result).toEqual(AUTH_SERVER_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_BASE}/authorizationServers`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("authorizationServerGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTH_SERVER, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.authorizationServerGet(AUTH_SERVER_PARAMS);
    expect(result).toEqual(AUTH_SERVER);
    expect(calls[0]?.url.pathname).toBe(AUTH_SERVER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("authorizationServerGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerGetEntityTag(AUTH_SERVER_PARAMS);
    expect(result).toEqual({ etag: '"v2"' });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("authorizationServerCreateOrUpdate sends a JSON PUT body with optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTH_SERVER, 201));
    const client = new OrchidClient({ fetch });
    const payload = { properties: { displayName: "Sample Auth Server" } };
    const result = await client.authorizationServerCreateOrUpdate({
      ...AUTH_SERVER_PARAMS,
      body: payload,
      ifMatch: '"etag-1"',
    });
    expect(result.id).toBe(AUTH_SERVER.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("authorizationServerUpdate requires If-Match and uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTH_SERVER));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerUpdate({
      ...AUTH_SERVER_PARAMS,
      ifMatch: '"etag-2"',
      body: { properties: { description: "updated" } },
    });
    expect(result.name).toBe("authserver1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-2"');
  });

  test("authorizationServerDelete returns void for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.authorizationServerDelete({ ...AUTH_SERVER_PARAMS, ifMatch: '"etag-3"' })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-3"');
  });

  test("authorizationServerListSecrets posts to the listSecrets path", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTH_SERVER_SECRETS));
    const client = createClient({ fetch });
    const secrets = await client.authorizationServerListSecrets(AUTH_SERVER_PARAMS);
    expect(secrets).toEqual(AUTH_SERVER_SECRETS);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${AUTH_SERVER_PATH}/listSecrets`);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTH_SERVER_COLLECTION));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.authorizationServerListByService(SERVICE);
    await client.authorizationServerListByService(SERVICE);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(AUTH_SERVER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.authorizationServerGet(AUTH_SERVER_PARAMS)).resolves.toEqual(AUTH_SERVER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.authorizationServerListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authorizationServerGet(AUTH_SERVER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.authorizationServerListByService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.authorizationServer, { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(TEMPLATES.authorizationServer, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.authorizationServers)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(AUTH_SERVER_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.authorizationServerListByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.authorizationServerListByService(SERVICE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.authorizationServers}`,
      `HEAD ${TEMPLATES.authorizationServer}`,
      `GET ${TEMPLATES.authorizationServer}`,
      `PUT ${TEMPLATES.authorizationServer}`,
      `PATCH ${TEMPLATES.authorizationServer}`,
      `DELETE ${TEMPLATES.authorizationServer}`,
      `POST ${TEMPLATES.authorizationServerSecrets}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("authorization_server_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(AUTH_SERVER_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_list_by_service");
    if (!tool) {
      throw new Error("authorization_server_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(AUTH_SERVER_COLLECTION));
  });

  test("authorization_server_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("authorization_server_get", { ...AUTH_SERVER_PARAMS, authsid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authorization_server_get", AUTH_SERVER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, get_entity_tag and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      return json(AUTH_SERVER);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("authorization_server_create_or_update", {
      ...AUTH_SERVER_PARAMS,
      body: { properties: { displayName: "Sample Auth Server" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe("authserver1");
    const entityTag = await server.callTool("authorization_server_get_entity_tag", AUTH_SERVER_PARAMS);
    expect(entityTag.isError).toBeUndefined();
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    const deleted = await server.callTool("authorization_server_delete", {
      ...AUTH_SERVER_PARAMS,
      ifMatch: '"etag-1"',
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "DELETE"]);
  });

  test("update and list_secrets tools hit their dedicated operations", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets") ? json(AUTH_SERVER_SECRETS) : json(AUTH_SERVER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("authorization_server_update", {
      ...AUTH_SERVER_PARAMS,
      ifMatch: '"etag-9"',
      body: { properties: { description: "updated" } },
    });
    expect(updated.isError).toBeUndefined();
    const secrets = await server.callTool("authorization_server_list_secrets", AUTH_SERVER_PARAMS);
    expect(secrets.isError).toBeUndefined();
    expect(JSON.parse(secrets.content[0]?.text ?? "{}").clientSecret).toBe("client-secret-value");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `PATCH ${AUTH_SERVER_PATH}`,
      `POST ${AUTH_SERVER_PATH}/listSecrets`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
