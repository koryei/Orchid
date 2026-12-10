import { describe, expect, test } from "bun:test";
import { ApiError, KeyVaultClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  test("covers every OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(78);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /certificates");
    expect(keys).toContain("POST /keys/{key-name}/{key-version}/encrypt");
    expect(keys).toContain("PUT /storage/{storage-account-name}/sas/{sas-definition-name}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("KeyVaultClient", () => {
  test("getKeys sends api-version, bearer auth and page size", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "k1" }], nextLink: "next" }));
    const client = new KeyVaultClient({ fetch, baseUrl: "https://vault.test", token: "tok" });
    const result = await client.getKeys({ maxresults: 5 });
    expect(result.value).toEqual([{ id: "k1" }]);
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vault.test");
    expect(url.pathname).toBe("/keys");
    expect(url.searchParams.get("api-version")).toBe("7.0-preview");
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("setSecret PUTs a JSON body to the encoded path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "sid", value: "v" }));
    const client = createClient({ fetch, baseUrl: "https://vault.test" });
    const result = await client.setSecret("my secret", { value: "v" });
    expect(result.value).toBe("v");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/secrets/my%20secret");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ value: "v" });
  });

  test("encrypt posts key operation params to the versioned path", async () => {
    const { fetch, calls } = mockFetch(() => json({ kid: "kid1", value: "cipher" }));
    const client = new KeyVaultClient({ fetch, baseUrl: "https://vault.test/" });
    const result = await client.encrypt("mykey", "v1", { alg: "RSA-OAEP", value: "plain" });
    expect(result).toEqual({ kid: "kid1", value: "cipher" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/keys/mykey/v1/encrypt");
    expect(calls[0]?.method).toBe("POST");
  });

  test("purge returns undefined for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new KeyVaultClient({ fetch, baseUrl: "https://vault.test" });
    await expect(client.purgeDeletedKey("gone")).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/deletedkeys/gone");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new KeyVaultClient({ fetch, baseUrl: "https://vault.test", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSecrets()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new KeyVaultClient({ fetch, baseUrl: "https://vault.test", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getKeys().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new KeyVaultClient({ fetch, baseUrl: "https://vault.test", maxRetries: 3 });
    await expect(client.getStorageAccounts()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KeyVaultClient({ fetch, baseUrl: "https://vault.test", maxRetries: 0 });
    await expect(client.getKeys()).rejects.toThrow("Malformed JSON response");
  });

  test("requires every path parameter", () => {
    const client = new KeyVaultClient({ baseUrl: "https://vault.test" });
    expect(() => client.buildUrl("/secrets/{secret-name}/{secret-version}", { "secret-name": "a" })).toThrow(
      "Missing required path parameter: secret-version"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new KeyVaultClient({ baseUrl: "ftp://vault.test" }).buildUrl("/keys")).toThrow("Unsupported protocol");
    const client = new KeyVaultClient({
      baseUrl: "https://vault.test",
      headers: { "X-Test": "a\r\nInjected: 1" },
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
    });
    await expect(client.getKeys()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new KeyVaultClient({ fetch: fetchImpl, baseUrl: "https://vault.test", maxRetries: 0 });
    await expect(client.getKeys({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(78);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(78);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_secret handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "sid", value: "s3cret" }));
    const tools = createMcpTools(new KeyVaultClient({ fetch, baseUrl: "https://vault.test" }));
    const tool = tools.find((entry) => entry.name === "get_secret");
    if (!tool) {
      throw new Error("get_secret tool missing");
    }
    const result = await tool.handler({ "secret-name": "s1", "secret-version": "v1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"sid\",\"value\":\"s3cret\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/secrets/s1/v1");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new KeyVaultClient({ fetch, baseUrl: "https://vault.test" }));
    const invalid = await server.callTool("get_key", { "key-name": "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_key", { "key-name": "k", "key-version": "v" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(78);
  });
});
