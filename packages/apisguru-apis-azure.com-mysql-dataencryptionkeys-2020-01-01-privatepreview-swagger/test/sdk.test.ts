import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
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

const SUB = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const RG = "testrg";
const SERVER = "testserver";
const KEY = "someVault_someKey_01234567890123456789012345678901";
const KEYS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/keys";
const KEYS_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DBforMySQL/servers/${SERVER}/keys`;

describe("SDK endpoint manifest", () => {
  test("covers all 4 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      `PUT ${KEYS_TEMPLATE}/{keyName}`
    );
  });
});

describe("OrchidClient", () => {
  test("listByInstance sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: KEY, kind: "azurekeyvault" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listByInstance({ subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER })
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(KEYS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01-privatepreview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get uses the client subscription and encodes the key name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: KEY }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const key = await client.get({ resourceGroupName: RG, serverName: SERVER, keyName: KEY });
    expect(key.name).toBe(KEY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${KEYS_PATH}/${encodeURIComponent(KEY)}`);
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const body = { properties: { serverKeyType: "AzureKeyVault" as const, uri: "https://vault.test/keys/k/1" } };
    const { fetch, calls } = mockFetch(() => json({ name: KEY, properties: body.properties }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdate({
      resourceGroupName: RG,
      serverName: SERVER,
      keyName: KEY,
      body,
    });
    expect(result.properties?.serverKeyType).toBe("AzureKeyVault");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("delete accepts 202 and 204 and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.delete({ resourceGroupName: RG, serverName: SERVER, keyName: KEY })).resolves.toBeUndefined();
    await expect(client.delete({ resourceGroupName: RG, serverName: SERVER, keyName: KEY })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listByInstance({ subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .get({ subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER, keyName: KEY })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(
      client.listByInstance({ subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER })
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(
      broken.get({ subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER, keyName: KEY })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing subscription ids", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(KEYS_PATH)).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listByInstance({ resourceGroupName: RG, serverName: SERVER })).toThrow("subscriptionId");
    expect(() =>
      client.get({ subscriptionId: SUB, resourceGroupName: "../etc", serverName: SERVER, keyName: KEY })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.get({ subscriptionId: SUB, resourceGroupName: RG, serverName: "bad\r\nHeader: x", keyName: KEY })
    ).toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("server_keys_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: KEY }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "server_keys_get");
    if (!tool) {
      throw new Error("server_keys_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, serverName: SERVER, keyName: KEY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: KEY }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${KEYS_PATH}/${encodeURIComponent(KEY)}`);
  });

  test("server_keys_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("server_keys_create_or_update", { resourceGroupName: RG, serverName: SERVER });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("server_keys_create_or_update", {
      resourceGroupName: RG,
      serverName: SERVER,
      keyName: KEY,
      body: { properties: { serverKeyType: "AzureKeyVault" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
