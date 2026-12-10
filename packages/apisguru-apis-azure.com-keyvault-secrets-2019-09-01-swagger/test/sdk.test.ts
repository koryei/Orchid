import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultSecretsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Secret,
  type SecretListResult,
  type SecretScope,
  type VaultScope,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  secretListResultSchema,
  secretSchema,
} from "../src/mcp";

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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const TEMPLATE_SECRETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets";
const TEMPLATE_SECRET_PATH = `${TEMPLATE_SECRETS_PATH}/{secretName}`;
const SECRETS_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/sample-group/providers/Microsoft.KeyVault/vaults/sample-vault/secrets`;
const SECRET_PATH = `${SECRETS_PATH}/secret-name`;

const VAULT_SCOPE: VaultScope = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "sample-group",
  vaultName: "sample-vault",
};

const SECRET_SCOPE: SecretScope = { ...VAULT_SCOPE, secretName: "secret-name" };

const SECRET: Secret = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/sample-group/providers/Microsoft.KeyVault/vaults/sample-vault/secrets/secret-name`,
  location: "westus",
  name: "secret-name",
  properties: {
    attributes: { created: 1514940950, enabled: true, updated: 1514940950 },
    secretUri: "https://sample-vault.vault.azure.net/secrets/secret-name",
    secretUriWithVersion:
      "https://sample-vault.vault.azure.net/secrets/secret-name/77445834f7de41bab81d0723bf996860",
  },
  type: "Microsoft.KeyVault/vaults/secrets",
};

const SECRET_LIST: SecretListResult = { value: [SECRET] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_SECRETS_PATH}`,
      `GET ${TEMPLATE_SECRET_PATH}`,
      `PATCH ${TEMPLATE_SECRET_PATH}`,
      `PUT ${TEMPLATE_SECRET_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KeyVaultSecretsClient", () => {
  test("listSecrets targets the management host with api-version and $top", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET_LIST));
    const client = new KeyVaultSecretsClient({ fetch, token: "secret-token" });
    const result = await client.listSecrets({ ...VAULT_SCOPE, top: 10 });
    expect(result).toEqual(SECRET_LIST);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SECRETS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("getSecret encodes path segments and omits $top", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const client = createClient({ fetch, baseUrl: "https://management.example.test/tenant" });
    const secret = await client.getSecret({ ...SECRET_SCOPE, secretName: "name with space" });
    expect(secret).toEqual(SECRET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.example.test");
    expect(url.pathname).toBe(`/tenant${SECRETS_PATH}/name%20with%20space`);
    expect(url.searchParams.get("$top")).toBeNull();
  });

  test("updateSecret sends PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const client = createClient({ fetch });
    const body = { properties: { contentType: "text/plain", value: "updated" }, tags: { env: "test" } };
    await expect(client.updateSecret(SECRET_SCOPE, body)).resolves.toEqual(SECRET);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SECRET_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdateSecret accepts the 201 response", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET, 201));
    const client = createClient({ fetch });
    const body = { properties: { value: "s3cret" } };
    await expect(client.createOrUpdateSecret(SECRET_SCOPE, body)).resolves.toEqual(SECRET);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listAllSecrets follows nextLink until the last page", async () => {
    const nextLink = `${SECRETS_PATH}?$skiptoken=page-2`;
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === "page-2"
        ? json({ value: [{ name: "second", properties: {} }] })
        : json({ nextLink, value: [{ name: "first", properties: {} }] })
    );
    const client = createClient({ fetch });
    const all = await client.listAllSecrets(VAULT_SCOPE);
    expect(all.map((entry) => entry.name)).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2019-09-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SECRET_LIST)
    );
    const client = new KeyVaultSecretsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSecrets(VAULT_SCOPE)).resolves.toEqual(SECRET_LIST);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new KeyVaultSecretsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSecrets(VAULT_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF headers, cross-origin nextLink and bad protocols", async () => {
    const malformed = new KeyVaultSecretsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listSecrets(VAULT_SCOPE)).rejects.toThrow("Malformed JSON response");

    const injected = new KeyVaultSecretsClient({ fetch: mockFetch(() => json({})).fetch, token: "a\r\nb" });
    await expect(injected.getSecret(SECRET_SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");

    const hostile = new KeyVaultSecretsClient({
      fetch: mockFetch(() => json({ nextLink: "https://evil.example.test/steal", value: [] })).fetch,
    });
    await expect(hostile.listAllSecrets(VAULT_SCOPE)).rejects.toThrow("nextLink origin mismatch (SSRF blocked)");

    expect(() => new KeyVaultSecretsClient({ baseUrl: "ftp://example.test" }).buildUrl(SECRETS_PATH)).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new KeyVaultSecretsClient({ fetch: mockFetch(() => json({})).fetch }).getSecret({
        ...SECRET_SCOPE,
        secretName: "../escape",
      })
    ).rejects.toThrow("Invalid secretName path segment");
  });
});

describe("MCP server", () => {
  test("exposes a strict Zod tool per OpenAPI operation", () => {
    for (const entry of SDK_ENDPOINTS) {
      const matching = MCP_TOOLS.filter((tool) => tool.method === entry.method && tool.path === entry.path);
      expect(matching.length).toBeGreaterThan(0);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const listTool = MCP_TOOLS.find((tool) => tool.name === "keyvault_secrets_list");
    expect(listTool?.inputSchema.safeParse(VAULT_SCOPE).success).toBe(true);
    expect(secretListResultSchema.safeParse(SECRET_LIST).success).toBe(true);
    expect(secretListResultSchema.safeParse({ value: [{ name: 42 }] }).success).toBe(false);
    expect(secretSchema.safeParse(SECRET).success).toBe(true);
  });

  test("keyvault_secrets_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const tools = createMcpTools(new KeyVaultSecretsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "keyvault_secrets_get");
    if (!tool) {
      throw new Error("keyvault_secrets_get tool missing");
    }
    const result = await tool.handler(SECRET_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SECRET));
    expect(calls[0]?.method).toBe("GET");
  });

  test("keyvault_secrets_create_or_update validates the body schema", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET, 201));
    const server = createMcpServer(new KeyVaultSecretsClient({ fetch }));
    const ok = await server.callTool("keyvault_secrets_create_or_update", {
      ...SECRET_SCOPE,
      body: { properties: { value: "s3cret" }, tags: { env: "test" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");

    const invalid = await server.callTool("keyvault_secrets_create_or_update", {
      ...SECRET_SCOPE,
      body: { properties: "nope" },
    });
    expect(invalid.isError).toBe(true);
  });

  test("tools report HTTP failures and unknown tools as errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KeyVaultSecretsClient({ fetch }));
    const failure = await server.callTool("keyvault_secrets_list", VAULT_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
