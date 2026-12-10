import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BackupStorageConfig,
  type BackupVaultConfig,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const TEMPLATE_PATH =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const VAULT_PATH =
  "/Subscriptions/sub/resourceGroups/rg/providers/Microsoft.RecoveryServices/vaults/vault";

const VAULT_CONFIG: BackupVaultConfig = {
  eTag: "etag-1",
  id: `${VAULT_PATH}/backupconfig/vaultconfig`,
  name: "vaultconfig",
  type: "Microsoft.RecoveryServices/vaults/backupconfig",
  properties: {
    enhancedSecurityState: "Enabled",
    storageType: "GeoRedundant",
    storageTypeState: "Locked",
  },
};

const STORAGE_CONFIG: BackupStorageConfig = {
  id: `${VAULT_PATH}/backupstorageconfig/vaultstorageconfig`,
  name: "vaultstorageconfig",
  type: "Microsoft.RecoveryServices/vaults/backupstorageconfig",
  properties: {
    storageModelType: "LocallyRedundant",
    storageType: "LocallyRedundant",
    storageTypeState: "Unlocked",
  },
};

const vaultParams = { subscriptionId: "sub", resourceGroupName: "rg", vaultName: "vault" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATE_PATH}/backupconfig/vaultconfig`,
      `PATCH ${TEMPLATE_PATH}/backupconfig/vaultconfig`,
      `GET ${TEMPLATE_PATH}/backupstorageconfig/vaultstorageconfig`,
      `PATCH ${TEMPLATE_PATH}/backupstorageconfig/vaultstorageconfig`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backupVaultConfigsGet hits the vault config path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(VAULT_CONFIG));
    const client = new OrchidClient({ fetch });
    const result = await client.backupVaultConfigsGet(vaultParams);
    expect(result).toEqual(VAULT_CONFIG);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${VAULT_PATH}/backupconfig/vaultconfig`);
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backupVaultConfigsUpdate issues PATCH with the JSON body and bearer token", async () => {
    const body: BackupVaultConfig = {
      properties: { enhancedSecurityState: "Disabled", storageType: "LocallyRedundant" },
    };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.backupVaultConfigsUpdate({ ...vaultParams, body });
    expect(result).toEqual(body);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VAULT_PATH}/backupconfig/vaultconfig`);
  });

  test("backupStorageConfigsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(STORAGE_CONFIG));
    const client = createClient({ fetch });
    const result = await client.backupStorageConfigsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      vaultName: "vault two",
    });
    expect(result).toEqual(STORAGE_CONFIG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/Subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.RecoveryServices" +
        "/vaults/vault%20two/backupstorageconfig/vaultstorageconfig"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
  });

  test("backupStorageConfigsUpdate issues PATCH and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.backupStorageConfigsUpdate({
      ...vaultParams,
      body: { properties: { storageModelType: "GeoRedundant" } },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { storageModelType: "GeoRedundant" },
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VAULT_CONFIG)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backupVaultConfigsGet(vaultParams)).resolves.toEqual(VAULT_CONFIG);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backupStorageConfigsGet(vaultParams).catch((err: unknown) => err);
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
    await expect(client.backupVaultConfigsGet(vaultParams)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backupVaultConfigsGet(vaultParams)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/backupconfig/vaultconfig")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(VAULT_CONFIG));
    const crlfClient = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" }, maxRetries: 0 });
    await expect(crlfClient.backupVaultConfigsGet(vaultParams)).rejects.toThrow(
      "Invalid CRLF sequence"
    );

    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backupVaultConfigsGet({ ...vaultParams, vaultName: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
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
      client.backupVaultConfigsGet(vaultParams, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATE_PATH}/backupconfig/vaultconfig`,
      `PATCH ${TEMPLATE_PATH}/backupconfig/vaultconfig`,
      `GET ${TEMPLATE_PATH}/backupstorageconfig/vaultstorageconfig`,
      `PATCH ${TEMPLATE_PATH}/backupstorageconfig/vaultstorageconfig`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backup_vault_configs_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(VAULT_CONFIG));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backup_vault_configs_get");
    if (!tool) {
      throw new Error("backup_vault_configs_get tool missing");
    }
    const result = await tool.handler(vaultParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VAULT_CONFIG));
    expect(calls[0]?.method).toBe("GET");
  });

  test("strict schemas reject unknown enum values and extra keys", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(VAULT_CONFIG)).fetch })
    );
    const missingVault = await server.callTool("backup_vault_configs_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(missingVault.isError).toBe(true);
    expect(missingVault.content[0]?.text).toContain("Invalid input");
    const extraKey = await server.callTool("backup_vault_configs_get", { ...vaultParams, bogus: 1 });
    expect(extraKey.isError).toBe(true);
    const badStorage = await server.callTool("backup_storage_configs_update", {
      ...vaultParams,
      body: { properties: { storageModelType: "Nope" } },
    });
    expect(badStorage.isError).toBe(true);
  });

  test("backup_storage_configs_update handler patches and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backup_storage_configs_update");
    if (!tool) {
      throw new Error("backup_storage_configs_update tool missing");
    }
    const result = await tool.handler({
      ...vaultParams,
      body: { properties: { storageType: "GeoRedundant", storageTypeState: "Unlocked" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("reports HTTP failures and unknown tools as MCP errors", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ code: 401 }, 401)).fetch })
    );
    const failure = await server.callTool("backup_vault_configs_update", {
      ...vaultParams,
      body: { properties: { enhancedSecurityState: "Enabled" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
