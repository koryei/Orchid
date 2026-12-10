import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultSecretsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Secret,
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
const SCOPE = { subscriptionId: SUBSCRIPTION, resourceGroupName: "sample-group", vaultName: "sample-vault" };
const SECRET_SCOPE = { ...SCOPE, secretName: "secret-name" };
const BASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/sample-group/providers/Microsoft.KeyVault/vaults/sample-vault/secrets`;

const SECRET: Secret = {
  id: `${BASE_PATH}/secret-name`,
  location: "westus",
  name: "secret-name",
  properties: { secretUri: "https://sample-vault.vault.azure.net/secrets/secret-name" },
  type: "Microsoft.KeyVault/vaults/secrets",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KeyVaultSecretsClient", () => {
  test("listSecrets hits the collection path with api-version and $top", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SECRET] }));
    const client = new KeyVaultSecretsClient({ fetch, token: "token-value" });
    const result = await client.listSecrets(SCOPE, { top: 10 });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-02-14");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSecret targets the secret path", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const client = createClient({ fetch });
    const secret = await client.getSecret(SECRET_SCOPE);
    expect(secret.name).toBe("secret-name");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATH}/secret-name`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-14");
  });

  test("updateSecret sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const client = new KeyVaultSecretsClient({ fetch });
    await client.updateSecret(SECRET_SCOPE, { properties: { value: "new-value" }, tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { value: "new-value" },
      tags: { env: "test" },
    });
  });

  test("createOrUpdateSecret sends a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET, 201));
    const client = new KeyVaultSecretsClient({ fetch });
    const created = await client.createOrUpdateSecret(SECRET_SCOPE, {
      properties: { value: "value" },
      tags: { env: "prod" },
    });
    expect(created.type).toBe("Microsoft.KeyVault/vaults/secrets");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { value: "value" },
      tags: { env: "prod" },
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SECRET)
    );
    const client = new KeyVaultSecretsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSecret(SECRET_SCOPE)).resolves.toMatchObject({ name: "secret-name" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new KeyVaultSecretsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSecret(SECRET_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new KeyVaultSecretsClient({ fetch, maxRetries: 3 });
    await expect(client.listSecrets(SCOPE)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KeyVaultSecretsClient({ fetch, maxRetries: 0 });
    await expect(client.getSecret(SECRET_SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new KeyVaultSecretsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSecret(SECRET_SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path parameters", () => {
    const client = new KeyVaultSecretsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/secrets")).toThrow("Unsupported protocol");
    expect(() => client.collectionPath({ ...SCOPE, vaultName: "" })).toThrow("must not be empty");
  });

  test("listAllSecrets follows nextLink pages", async () => {
    const nextLink = `https://management.azure.com${BASE_PATH}?api-version=2018-02-14&$skiptoken=page2`;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [SECRET], nextLink }) : json({ value: [{ ...SECRET, name: "second" }] })
    );
    const client = new KeyVaultSecretsClient({ fetch });
    const all = await client.listAllSecrets(SCOPE);
    expect(all.map((entry) => entry.name)).toEqual(["secret-name", "second"]);
    expect(calls).toHaveLength(2);
  });

  test("listAllSecrets blocks cross-origin nextLink", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://evil.test/secrets?api-version=2018-02-14" })
    );
    const client = new KeyVaultSecretsClient({ fetch });
    await expect(client.listAllSecrets(SCOPE)).rejects.toThrow("nextLink origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("secrets_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SECRET] }));
    const tools = createMcpTools(new KeyVaultSecretsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "secrets_list");
    if (!tool) {
      throw new Error("secrets_list tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ value: [{ name: "secret-name" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("secrets_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KeyVaultSecretsClient({ fetch }));
    const invalid = await server.callTool("secrets_get", { ...SECRET_SCOPE, extra: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("secrets_get", SECRET_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("secrets_update and secrets_create_or_update invoke the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET));
    const server = createMcpServer(new KeyVaultSecretsClient({ fetch, maxRetries: 0 }));
    const patched = await server.callTool("secrets_update", {
      ...SECRET_SCOPE,
      properties: { value: "patched" },
    });
    expect(patched.isError).toBeUndefined();
    const created = await server.callTool("secrets_create_or_update", {
      ...SECRET_SCOPE,
      properties: { value: "created" },
    });
    expect(created.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new KeyVaultSecretsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
