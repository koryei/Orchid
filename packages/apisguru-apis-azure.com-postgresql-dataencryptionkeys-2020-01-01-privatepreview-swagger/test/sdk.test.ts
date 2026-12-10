import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  asCloudError,
  createClient,
  type FetchLike,
  type ServerKey,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "testrg";
const SERVER = "testserver";
const KEY = "someVault_someKey_01234567890123456789012345678901";
const KEYS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/keys";
const KEYS_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DBforPostgreSQL/servers/${SERVER}/keys`;

const sampleKey: ServerKey = {
  id: `${KEYS_PATH}/${KEY}`,
  kind: "azurekeyvault",
  name: KEY,
  type: "Microsoft.DBforPostgreSQL/servers/keys",
  properties: {
    creationDate: "2019-12-01T00:00:00.0Z",
    serverKeyType: "AzureKeyVault",
    uri: "https://someVault.vault.azure.net/keys/someKey/01234567890123456789012345678901",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 4 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${KEYS_TEMPLATE}`,
      `DELETE ${KEYS_TEMPLATE}/{keyName}`,
      `GET ${KEYS_TEMPLATE}/{keyName}`,
      `PUT ${KEYS_TEMPLATE}/{keyName}`,
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient", () => {
  test("listServerKeys sends api-version and decodes the payload", async () => {
    const payload: { value: ServerKey[] } = { value: [sampleKey] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    const result = await client.listServerKeys();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(KEYS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01-privatepreview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getServerKey addresses the key path with explicit scope", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const client = createClient({ fetch });
    const result = await client.getServerKey({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      keyName: KEY,
    });
    expect(result.properties?.serverKeyType).toBe("AzureKeyVault");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${KEYS_PATH}/${KEY}`);
  });

  test("createOrUpdateServerKey PUTs the JSON body", async () => {
    const body: ServerKey = {
      properties: { serverKeyType: "AzureKeyVault", uri: "https://vault.test/keys/k" },
    };
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    const result = await client.createOrUpdateServerKey({ keyName: KEY, body });
    expect(result.name).toBe(KEY);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${KEYS_PATH}/${KEY}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteServerKey accepts 202 and 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    await expect(client.deleteServerKey({ keyName: KEY })).resolves.toBeUndefined();
    await expect(client.deleteServerKey({ keyName: KEY })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listServerKeys()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listServerKeys().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(asCloudError(error.body)?.error?.code).toBe("Unavailable");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({
      fetch: unauthorized.fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      maxRetries: 3,
    });
    await expect(client.listServerKeys()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({
      fetch: malformed.fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      maxRetries: 0,
    });
    await expect(broken.listServerKeys()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing scope", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(KEYS_PATH)).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listServerKeys()).toThrow("subscriptionId");
    expect(() =>
      client.getServerKey({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serverName: SERVER,
        keyName: "../../etc/passwd",
      })
    ).toThrow("Unsafe path parameter");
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
    const { fetch, calls } = mockFetch(() => json(sampleKey));
    const tools = createMcpTools(
      new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER })
    );
    const tool = tools.find((entry) => entry.name === "server_keys_get");
    if (!tool) {
      throw new Error("server_keys_get tool missing");
    }
    const result = await tool.handler({ keyName: KEY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleKey));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${KEYS_PATH}/${KEY}`);
  });

  test("server_keys_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER })
    );
    const invalid = await server.callTool("server_keys_create_or_update", { keyName: KEY });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("server_keys_create_or_update", {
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
