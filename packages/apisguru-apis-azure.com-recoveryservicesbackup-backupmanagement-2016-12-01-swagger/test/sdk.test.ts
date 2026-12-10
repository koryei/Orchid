import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BackupManagementClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-backup";
const VAULT = "vault-1";
const FABRIC = "Azure";
const CONTAINER = "iaasvmcontainer;vm1";
const ITEM_NAME = "iaasvmprotecteditem;vm1";
const POINT_ID = "point-1";
const OPERATION_ID = "op-1";
const POLICY = "DefaultPolicy";

const vaultParams = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  vaultName: VAULT,
};

const VAULT_PATH = `/Subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT}`;

const VAULT_TEMPLATE =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";

describe("SDK endpoint manifest", () => {
  test("declares every OpenAPI operation with a unique method and path", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(38);
    expect(new Set(keys).size).toBe(38);
    expect(keys).toContain(`GET ${VAULT_TEMPLATE}/backupPolicies`);
    expect(keys).toContain(`PATCH ${VAULT_TEMPLATE}/backupconfig/vaultconfig`);
    expect(keys).toContain(`PUT ${VAULT_TEMPLATE}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("BackupManagementClient", () => {
  test("backupPoliciesList targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: POLICY }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new BackupManagementClient({ fetch, token: "secret-token" });
    const result = await client.backupPoliciesList({ ...vaultParams, filter: "backupManagementType eq 'AzureIaasVM'" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${VAULT_PATH}/backupPolicies`);
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(url.searchParams.get("$filter")).toBe("backupManagementType eq 'AzureIaasVM'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("recoveryPointsList forwards $filter and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.recoveryPointsList({
      ...vaultParams,
      fabricName: FABRIC,
      containerName: CONTAINER,
      protectedItemName: ITEM_NAME,
      filter: "startDate eq '2020-01-01'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${VAULT_PATH}/backupFabrics/${encodeURIComponent(FABRIC)}/protectionContainers/${encodeURIComponent(
        CONTAINER
      )}/protectedItems/${encodeURIComponent(ITEM_NAME)}/recoveryPoints`
    );
    expect(url.searchParams.get("$filter")).toBe("startDate eq '2020-01-01'");
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
  });

  test("protectedItemsCreateOrUpdate sends JSON and returns 202 headers", async () => {
    const body = { properties: { policyId: POLICY } };
    const { fetch, calls } = mockFetch(
      () =>
        new Response("", {
          status: 202,
          headers: { Location: "https://management.azure.com/op", "Retry-After": "30" },
        })
    );
    const client = createClient({ fetch });
    const accepted = await client.protectedItemsCreateOrUpdate(
      { ...vaultParams, fabricName: FABRIC, containerName: CONTAINER, protectedItemName: ITEM_NAME },
      body
    );
    expect(accepted.status).toBe(202);
    expect(accepted.retryAfter).toBe("30");
    expect(accepted.location).toBe("https://management.azure.com/op");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("securityPINsGet posts to the vault PIN endpoint and decodes the token", async () => {
    const payload = { securityPIN: "1234", token: "tok", expiryTimeInUtcTicks: 42 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.securityPINsGet(vaultParams);
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VAULT_PATH}/backupSecurityPIN`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const usage = { value: [{ unit: "Count", currentValue: 1 }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(usage)
    );
    const client = new BackupManagementClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backupUsageSummariesList(vaultParams)).resolves.toEqual(usage);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new BackupManagementClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .backupOperationStatusesGet({ ...vaultParams, operationId: OPERATION_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const client = new BackupManagementClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.protectionContainersGet({ ...vaultParams, fabricName: "..", containerName: CONTAINER })
    ).rejects.toThrow("Path traversal segment rejected");
    await expect(
      client.protectionContainersGet({ ...vaultParams, fabricName: "", containerName: CONTAINER })
    ).rejects.toThrow("Missing path parameter: fabricName");

    const malformed = new BackupManagementClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.backupPoliciesList(vaultParams)).rejects.toThrow("Malformed JSON response");

    expect(() => new BackupManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/backupPolicies")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(38);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backupEngines_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "engine" }] }));
    const tools = createMcpTools(new BackupManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backupEngines_list");
    if (!tool) {
      throw new Error("backupEngines_list tool missing");
    }
    const result = await tool.handler({ ...vaultParams, skipToken: "tok" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"engine\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skipToken")).toBe("tok");
  });

  test("protectionPolicies_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new BackupManagementClient({ fetch }));
    const invalid = await server.callTool("protectionPolicies_get", { ...vaultParams, policyName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("protectionPolicies_get", { ...vaultParams, policyName: POLICY });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("restores_trigger forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const server = createMcpServer(new BackupManagementClient({ fetch }));
    const result = await server.callTool("restores_trigger", {
      ...vaultParams,
      fabricName: FABRIC,
      containerName: CONTAINER,
      protectedItemName: ITEM_NAME,
      recoveryPointId: POINT_ID,
      body: { properties: { objectType: "IaasVMRestoreRequest" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${VAULT_PATH}/backupFabrics/${encodeURIComponent(FABRIC)}/protectionContainers/${encodeURIComponent(
        CONTAINER
      )}/protectedItems/${encodeURIComponent(ITEM_NAME)}/recoveryPoints/${POINT_ID}/restore`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { objectType: "IaasVMRestoreRequest" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(38);
  });

  test("backupResourceStorageConfigs_update rejects unknown keys and calls PATCH", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new BackupManagementClient({ fetch }));
    const rejected = await server.callTool("backupResourceStorageConfigs_update", {
      ...vaultParams,
      extra: true,
    });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("backupResourceStorageConfigs_update", vaultParams);
    expect(accepted.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VAULT_PATH}/backupstorageconfig/vaultstorageconfig`);
  });
});
