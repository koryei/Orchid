import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EncryptionProtector,
  type EncryptionProtectorListResult,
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

const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/encryptionProtector";

const CONCRETE_BASE =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Sql/servers/server-1/encryptionProtector";

const PROTECTOR: EncryptionProtector = {
  id: `${CONCRETE_BASE}/current`,
  kind: "azurekeyvault",
  location: "Japan East",
  name: "current",
  properties: {
    serverKeyName: "someVault_someKey_01234567890123456789012345678901",
    serverKeyType: "AzureKeyVault",
    uri: "https://someVault.vault.azure.net/keys/someKey/01234567890123456789012345678901",
  },
  type: "Microsoft.Sql/servers/encryptionProtector",
};

const LIST_RESULT: EncryptionProtectorListResult = {
  nextLink: "https://management.azure.com/next-page",
  value: [PROTECTOR],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${SERVER_TEMPLATE}`,
      `GET ${SERVER_TEMPLATE}/{encryptionProtectorName}`,
      `PUT ${SERVER_TEMPLATE}/{encryptionProtectorName}`,
      `POST ${SERVER_TEMPLATE}/{encryptionProtectorName}/revalidate`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByServer hits the server path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.listByServer({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "server-1",
    });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONCRETE_BASE);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PROTECTOR));
    const client = createClient({ fetch });
    const result = await client.get({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      serverName: "server 1",
      encryptionProtectorName: "current",
    });
    expect(result).toEqual(PROTECTOR);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Sql/servers/server%201/encryptionProtector/current"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
  });

  test("createOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PROTECTOR, 202));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const body: EncryptionProtector = {
      properties: { serverKeyName: "ServiceManaged", serverKeyType: "ServiceManaged" },
    };
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "server-1",
      encryptionProtectorName: "current",
      body,
    });
    expect(result).toEqual(PROTECTOR);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("revalidate issues POST and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.revalidate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "server-1",
      encryptionProtectorName: "current",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONCRETE_BASE}/current/revalidate`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROTECTOR)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serverName: "server-1",
        encryptionProtectorName: "current",
      })
    ).resolves.toEqual(PROTECTOR);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listByServer({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "server-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listByServer({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "server-1" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listByServer({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "server-1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SERVER_TEMPLATE)).toThrow("Unsupported protocol");
    expect(() =>
      client.listByServer({ subscriptionId: "", resourceGroupName: "rg-1", serverName: "server-1" })
    ).toThrow("Missing required path parameter");
  });

  test("blocks cross-origin URLs and rejects CRLF in header values", async () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    const { fetch } = mockFetch(() => json(PROTECTOR));
    const unsafe = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(
      unsafe.listByServer({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "server-1" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listByServer(
        { subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "server-1" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(`GET ${SERVER_TEMPLATE}`);
    expect(keys).toContain(`POST ${SERVER_TEMPLATE}/{encryptionProtectorName}/revalidate`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "encryption_protectors_list_by_server");
    if (!tool) {
      throw new Error("encryption_protectors_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "server-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("encryption_protectors_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("encryption_protectors_get", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "server-1",
      encryptionProtectorName: "current",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update serializes the request body and returns the protector", async () => {
    const { fetch, calls } = mockFetch(() => json(PROTECTOR));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("encryption_protectors_create_or_update", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "server-1",
      encryptionProtectorName: "current",
      body: { properties: { serverKeyType: "ServiceManaged", serverKeyName: "ServiceManaged" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PROTECTOR));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { serverKeyType: "ServiceManaged", serverKeyName: "ServiceManaged" },
    });
  });

  test("revalidate handler posts and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "encryption_protectors_revalidate");
    if (!tool) {
      throw new Error("encryption_protectors_revalidate tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "server-1",
      encryptionProtectorName: "current",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PROTECTOR)).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
