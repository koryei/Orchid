import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACQUIRE_PATH,
  ACQUIRE_TEMPLATE,
  ALIAS,
  ALIASES_PATH,
  ALIASES_TEMPLATE,
  ALIAS_LIST,
  ALIAS_PATH,
  ALIAS_TEMPLATE,
  DNS_ALIAS_NAME,
  OLD_ALIAS_ID,
  RESOURCE_GROUP,
  SERVER_NAME,
  SUB_ID,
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

const ALIAS_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
  dnsAliasName: DNS_ALIAS_NAME,
} as const;

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${ALIASES_TEMPLATE}`,
      `DELETE ${ALIAS_TEMPLATE}`,
      `GET ${ALIAS_TEMPLATE}`,
      `PUT ${ALIAS_TEMPLATE}`,
      `POST ${ACQUIRE_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(5);
  });
});

describe("OrchidClient", () => {
  test("listByServer hits the aliases path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ALIAS_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByServer(SERVER_PARAMS);
    expect(result).toEqual(ALIAS_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(ALIASES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get interpolates the alias name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(ALIAS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(ALIAS_PARAMS);
    expect(result.properties?.azureDnsRecord).toBe("dns-alias-name-1.database.windows.net");
    expect(calls[0]?.url.pathname).toBe(ALIAS_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate uses PUT and tolerates a 201 Created response", async () => {
    const { fetch, calls } = mockFetch(() => json(ALIAS, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdate(ALIAS_PARAMS);
    expect(created.name).toBe(DNS_ALIAS_NAME);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("deleteAlias tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteAlias(ALIAS_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(ALIAS_PATH);
  });

  test("acquire posts the acquisition body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.acquire(ALIAS_PARAMS, { oldServerDnsAliasId: OLD_ALIAS_ID });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(ACQUIRE_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ oldServerDnsAliasId: OLD_ALIAS_ID });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ALIAS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(ALIAS_PARAMS)).resolves.toEqual(ALIAS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByServer(SERVER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(ALIAS_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByServer(SERVER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByServer(SERVER_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ALIAS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(ALIAS_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("server_dns_aliases_list_by_server executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ALIAS_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "server_dns_aliases_list_by_server");
    if (!tool) {
      throw new Error("server_dns_aliases_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ALIAS_LIST));
  });

  test("server_dns_aliases_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("server_dns_aliases_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      dnsAliasName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("server_dns_aliases_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      dnsAliasName: DNS_ALIAS_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, delete and acquire tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json(ALIAS) : new Response(null, { status: init?.method === "POST" ? 202 : 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      dnsAliasName: DNS_ALIAS_NAME,
    };
    const created = await server.callTool("server_dns_aliases_create_or_update", base);
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("server_dns_aliases_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    const acquired = await server.callTool("server_dns_aliases_acquire", { ...base, oldServerDnsAliasId: OLD_ALIAS_ID });
    expect(acquired.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE", "POST"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([ALIAS_PATH, ALIAS_PATH, ACQUIRE_PATH]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
