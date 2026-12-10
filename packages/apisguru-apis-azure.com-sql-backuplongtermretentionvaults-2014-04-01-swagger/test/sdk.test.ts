import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BackupLongTermRetentionVaultsClient,
  SDK_ENDPOINTS,
  createClient,
  type BackupLongTermRetentionVault,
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "longtermretentiontest-1234";
const SERVER = "longtermretentiontest-5678";
const VAULT_NAME = "RegisteredVault";

const VAULTS_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/backupLongTermRetentionVaults";
const VAULT_PATH_TEMPLATE = `${VAULTS_PATH_TEMPLATE}/{backupLongTermRetentionVaultName}`;

const VAULT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/backupLongTermRetentionVaults`;
const RECOVERY_VAULT_ID =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/longtermretentionvaulttest-1234/providers/Microsoft.RecoveryServices/vaults/testVaultabc";

const vaultSample: BackupLongTermRetentionVault = {
  id: `${VAULT_PATH}/${VAULT_NAME}`,
  location: "Japan East",
  name: VAULT_NAME,
  properties: { recoveryServicesVaultResourceId: RECOVERY_VAULT_ID },
  type: "Microsoft.Sql/servers/backupLongTermRetentionVaults",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${VAULTS_PATH_TEMPLATE}`,
      `GET ${VAULT_PATH_TEMPLATE}`,
      `PUT ${VAULT_PATH_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("BackupLongTermRetentionVaultsClient", () => {
  test("listByServer targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [vaultSample] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new BackupLongTermRetentionVaultsClient({ fetch, token: "secret-token" });
    const result = await client.listByServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(VAULT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get resolves the vault path with the vault name segment", async () => {
    const { fetch, calls } = mockFetch(() => json(vaultSample));
    const client = createClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, VAULT_NAME);
    expect(result).toEqual(vaultSample);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VAULT_PATH}/${VAULT_NAME}`);
  });

  test("createOrUpdate sends a JSON body and returns the updated vault", async () => {
    const { fetch, calls } = mockFetch(() => json(vaultSample, 201));
    const client = createClient({ fetch });
    const body: BackupLongTermRetentionVault = {
      properties: { recoveryServicesVaultResourceId: RECOVERY_VAULT_ID },
    };
    const result = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, SERVER, VAULT_NAME, body);
    expect(result).toEqual(vaultSample);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VAULT_PATH}/${VAULT_NAME}`);
  });

  test("createOrUpdate resolves undefined on 202 Accepted without body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, SERVER, VAULT_NAME, {
      properties: { recoveryServicesVaultResourceId: RECOVERY_VAULT_ID },
    });
    expect(result).toBeUndefined();
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [vaultSample] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new BackupLongTermRetentionVaultsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new BackupLongTermRetentionVaultsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, VAULT_NAME)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and unsafe base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.listByServer("", RESOURCE_GROUP, SERVER)).rejects.toThrow("Missing path parameter");

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new BackupLongTermRetentionVaultsClient({ baseUrl: "ftp://example.test" }).buildUrl("/vaults")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [vaultSample] }));
    const tools = createMcpTools(new BackupLongTermRetentionVaultsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backup_long_term_retention_vaults_list_by_server");
    if (!tool) {
      throw new Error("list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [vaultSample] }));
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new BackupLongTermRetentionVaultsClient({ fetch }));
    const invalid = await server.callTool("backup_long_term_retention_vaults_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      backupLongTermRetentionVaultName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backup_long_term_retention_vaults_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      backupLongTermRetentionVaultName: VAULT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(vaultSample, 200));
    const server = createMcpServer(new BackupLongTermRetentionVaultsClient({ fetch }));
    const result = await server.callTool("backup_long_term_retention_vaults_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      backupLongTermRetentionVaultName: VAULT_NAME,
      body: { properties: { recoveryServicesVaultResourceId: RECOVERY_VAULT_ID } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { recoveryServicesVaultResourceId: RECOVERY_VAULT_ID },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
