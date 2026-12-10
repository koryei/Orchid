import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SecretBundle,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, listResultSchema, pathKey, snakeCase } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const VAULT = "https://myvault.vault.azure.net";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path/method exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(78);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /secrets/{secret-name}/{secret-version}");
    expect(keys).toContain("POST /keys/{key-name}/{key-version}/wrapkey");
    expect(keys).toContain("DELETE /storage/{storage-account-name}/sas/{sas-definition-name}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KeyVaultClient", () => {
  test("getSecret targets the vault with api-version, auth and encoded path", async () => {
    const bundle: SecretBundle = { value: "s3cret", id: `${VAULT}/secrets/name/ver` };
    const { fetch, calls } = mockFetch(() => json(bundle));
    const client = new KeyVaultClient({ fetch, baseUrl: VAULT, token: "token-value" });
    const result = await client.getSecret("my secret", "v/1");
    expect(result).toEqual(bundle);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(VAULT);
    expect(url.pathname).toBe("/secrets/my%20secret/v%2F1");
    expect(url.searchParams.get("api-version")).toBe("7.0");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(call?.body).toBeUndefined();
  });

  test("encrypt posts a JSON body and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ kid: "kid-1", value: "result" }));
    const client = createClient({ fetch, baseUrl: VAULT, apiVersion: "2099-01-01" });
    const result = await client.encrypt("k1", "v1", { alg: "RSA-OAEP", value: "payload" });
    expect(result.value).toBe("result");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/keys/k1/v1/encrypt");
    expect(new URL(call?.url ?? "").searchParams.get("api-version")).toBe("2099-01-01");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ alg: "RSA-OAEP", value: "payload" });

    const paged = mockFetch(() => json({ value: [] }));
    const listing = createClient({ fetch: paged.fetch, baseUrl: VAULT });
    await listing.getCertificates({ maxresults: 5, includePending: true });
    const listUrl = new URL(paged.calls[0]?.url ?? "");
    expect(listUrl.pathname).toBe("/certificates");
    expect(listUrl.searchParams.get("maxresults")).toBe("5");
    expect(listUrl.searchParams.get("includePending")).toBe("true");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError with code", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "Throttled", message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new KeyVaultClient({ fetch: flaky.fetch, baseUrl: VAULT, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getKeys()).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const forbidden = mockFetch(() => json({ error: { code: "Forbidden", message: "denied" } }, 403));
    const failing = new KeyVaultClient({ fetch: forbidden.fetch, baseUrl: VAULT, maxRetries: 0 });
    const error = await failing.getSecrets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.code).toBe("Forbidden");
      expect(error.message).toBe("403 Forbidden: denied");
    }
    expect(forbidden.calls).toHaveLength(1);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const persistent = new KeyVaultClient({ fetch: down.fetch, baseUrl: VAULT, baseDelayMs: 1, maxRetries: 1 });
    await expect(persistent.getKeys()).rejects.toThrow("HTTP 503");
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF headers, cross-origin nextLink, bad protocol and unknown ops", async () => {
    const malformed = new KeyVaultClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.getKeys()).rejects.toThrow("Malformed JSON response");

    const injected = new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch, token: "a\r\nb" });
    await expect(injected.getKeys()).rejects.toThrow("Invalid CRLF sequence in header value");

    const hostile = new KeyVaultClient({
      fetch: mockFetch(() => json({ nextLink: "https://evil.example.test/steal", value: [] })).fetch,
    });
    const page = await hostile.getKeys();
    await expect(hostile.collectAll(page)).rejects.toThrow("nextLink origin mismatch (SSRF blocked)");

    expect(() => new KeyVaultClient({ baseUrl: "ftp://example.test" }).buildUrl("/keys")).toThrow(
      "Unsupported protocol"
    );
    const noPath = new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: VAULT });
    await expect(noPath.request("GetSecret")).rejects.toThrow("Missing path parameter: secret-name");
    await expect(noPath.request("NoSuchOperation")).rejects.toThrow("Unknown operation: NoSuchOperation");
  });

  test("collectAll follows nextLink pages to the last one", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === "page-2"
        ? json({ value: [{ id: "second" }] })
        : json({ nextLink: `${VAULT}/keys?api-version=7.0&$skiptoken=page-2`, value: [{ id: "first" }] })
    );
    const client = createClient({ fetch, baseUrl: VAULT });
    const all = await client.collectAll(await client.getKeys());
    expect(all.map((entry) => (entry as { id?: string }).id)).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("7.0");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const entry of SDK_ENDPOINTS) {
      const matching = MCP_TOOLS.filter((tool) => tool.method === entry.method && tool.path === entry.path);
      expect(matching.length).toBeGreaterThan(0);
      expect(matching[0]?.operationId).toBe(entry.operationId);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const getSecretTool = MCP_TOOLS.find((tool) => tool.operationId === "GetSecret");
    expect(getSecretTool?.inputSchema.safeParse({ secretName: "n", secretVersion: "v" }).success).toBe(true);
    expect(getSecretTool?.inputSchema.safeParse({ secretName: "n" }).success).toBe(false);
    const encryptTool = MCP_TOOLS.find((tool) => tool.operationId === "encrypt");
    expect(
      encryptTool?.inputSchema.safeParse({ keyName: "k", keyVersion: "v", body: { alg: "RSA-OAEP", value: "x" } })
        .success
    ).toBe(true);
    expect(encryptTool?.inputSchema.safeParse({ keyName: "k", keyVersion: "v", body: { alg: "nope", value: "x" } }).success).toBe(
      false
    );
    expect(listResultSchema.safeParse({ value: [{ id: "a" }], nextLink: "https://x" }).success).toBe(true);
    expect(listResultSchema.safeParse({ value: "not-array" }).success).toBe(false);
    expect(pathKey("storage-account-name")).toBe("storageAccountName");
    expect(snakeCase("wrapKey")).toBe("wrap_key");
  });

  test("tool handlers execute the SDK call and report HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "s3cret" }));
    const tools = createMcpTools(new KeyVaultClient({ fetch, baseUrl: VAULT }));
    const tool = tools.find((entry) => entry.operationId === "GetSecret");
    if (!tool) {
      throw new Error("GetSecret tool missing");
    }
    const result = await tool.handler({ secretName: "mysecret", secretVersion: "ver1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: "s3cret" }));
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/secrets/mysecret/ver1");

    const failingServer = createMcpServer(
      new KeyVaultClient({
        fetch: mockFetch(() => json({ error: { code: "Forbidden" } }, 403)).fetch,
        baseUrl: VAULT,
      })
    );
    const failure = await failingServer.callTool("keyvault_get_secret", {
      secretName: "x",
      secretVersion: "y",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const server = createMcpServer(new KeyVaultClient({ fetch, baseUrl: VAULT }));
    const invalid = await server.callTool("keyvault_get_secret", { secretName: "x" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
