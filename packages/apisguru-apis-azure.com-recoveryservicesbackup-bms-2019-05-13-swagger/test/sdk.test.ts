import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RecoveryServicesBackupClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  BackupJobsListInput,
  MCP_TOOLS,
  ProtectedItemsCreateOrUpdateInput,
  RestoresTriggerInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const VAULT_SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  vaultName: "vault-1",
};

const ITEM_SCOPE = {
  ...VAULT_SCOPE,
  fabricName: "Azure",
  containerName: "IaasVMContainer;iaasvmcontainerv2;rg;vm1",
  protectedItemName: "VM;iaasvmcontainerv2;rg;vm1",
};

const PROTECTED_ITEM = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.RecoveryServices/vaults/vault-1/backupFabrics/Azure/protectionContainers/c/protectedItems/i",
  name: "VM;iaasvmcontainerv2;rg;vm1",
  type: "Microsoft.RecoveryServices/vaults/backupFabrics/protectionContainers/protectedItems",
  properties: {
    protectedItemType: "Microsoft.Compute/virtualMachines",
    protectionState: "Protected",
    protectionStatus: "Healthy",
  },
};

const VAULT_CONFIG = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.RecoveryServices/vaults/vault-1/backupconfig/vaultconfig",
  name: "vaultconfig",
  type: "Microsoft.RecoveryServices/vaults/backupconfig",
  properties: { enhancedSecurityState: "Enabled", softDeleteFeatureState: "Enabled" },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 21 BMS operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(21);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const key of [
      "DELETE /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}",
      "GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs",
      "POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobsExport",
      "PATCH /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupconfig/vaultconfig",
      "POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupValidateOperation",
    ]) {
      expect(keys.has(key)).toBe(true);
    }
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("bms_backup_jobs_list")?.operationId).toBe("BackupJobs_List");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
      })
    ).toBe("/Subscriptions/sub-1/resourceGroups/rg-1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/Subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("RecoveryServicesBackupClient", () => {
  test("getProtectedItem calls the item endpoint with api-version and $filter", async () => {
    const mock = makeFetch([jsonResponse(PROTECTED_ITEM)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getProtectedItem({ ...ITEM_SCOPE, filter: "expand eq 'extendedinfo'" });

    expect(result?.properties?.protectionState).toBe("Protected");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2019-05-13");
    expect(url.searchParams.get("$filter")).toBe("expand eq 'extendedinfo'");
    expect(url.pathname).toContain("/backupFabrics/Azure/protectionContainers/");
    expect(url.pathname).toContain("/protectedItems/");
  });

  test("createOrUpdateProtectedItem issues a PUT with the JSON body", async () => {
    const mock = makeFetch([jsonResponse(PROTECTED_ITEM)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { protectedItemType: "Microsoft.Compute/virtualMachines" } };
    const result = await client.createOrUpdateProtectedItem({ ...ITEM_SCOPE, body });

    expect(result?.name).toBe("VM;iaasvmcontainerv2;rg;vm1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("deleteProtectedItem accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteProtectedItem(ITEM_SCOPE);
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listBackupJobs forwards $filter and $skipToken", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "job-1" }], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBackupJobs({
      ...VAULT_SCOPE,
      filter: "status eq 'InProgress'",
      skipToken: "token-1",
    });

    expect(result?.value?.[0]?.name).toBe("job-1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("status eq 'InProgress'");
    expect(url.searchParams.get("$skipToken")).toBe("token-1");
  });

  test("cancelJob issues a POST and accepts a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = new RecoveryServicesBackupClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.cancelJob({ ...VAULT_SCOPE, jobName: "job-1" });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toStartWith("https://example.test/Subscriptions/sub-1/");
    expect(new URL(call?.url ?? "").pathname).toEndWith("/backupJobs/job-1/cancel");
  });

  test("getVaultConfig returns the vault config resource", async () => {
    const mock = makeFetch([jsonResponse(VAULT_CONFIG)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVaultConfig(VAULT_SCOPE);

    expect(result?.properties?.enhancedSecurityState).toBe("Enabled");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/backupconfig/vaultconfig");
  });

  test("updateVaultConfig issues a PATCH with the JSON body", async () => {
    const mock = makeFetch([jsonResponse(VAULT_CONFIG)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { softDeleteFeatureState: "Disabled" } };
    await client.updateVaultConfig({ ...VAULT_SCOPE, body });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("triggerRestore posts the restore request body", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.triggerRestore({
      ...ITEM_SCOPE,
      recoveryPointId: "348916168024334",
      body: { properties: { objectType: "IaasVMRestoreRequest" } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toEndWith(
      "/recoveryPoints/348916168024334/restore"
    );
    expect(call?.body).toContain("IaasVMRestoreRequest");
  });

  test("validateOperation posts the validate request body", async () => {
    const mock = makeFetch([jsonResponse({ validateOperationResponse: { validationResults: [] } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.validateOperation({
      ...VAULT_SCOPE,
      body: { objectType: "ValidateRestoreOperationRequest" },
    });

    expect(result?.validateOperationResponse?.validationResults).toEqual([]);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(VAULT_CONFIG)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getVaultConfig(VAULT_SCOPE);

    expect(result?.name).toBe("vaultconfig");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getVaultConfig(VAULT_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getVaultConfig(VAULT_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getVaultConfig(VAULT_SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty vault name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getVaultConfig({ subscriptionId: "sub-1", resourceGroupName: "rg-1", vaultName: "" })
    ).rejects.toThrow("vaultName is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.getVaultConfig(VAULT_SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getVaultConfig(VAULT_SCOPE)).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("bms_backup_jobs_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "job-1" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "bms_backup_jobs_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...VAULT_SCOPE, skipToken: "tok" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$skipToken")).toBe("tok");
  });

  test("bms_protected_items_create_or_update handler sends the item body", async () => {
    const mock = makeFetch([jsonResponse(PROTECTED_ITEM)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "bms_protected_items_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...ITEM_SCOPE,
      body: { properties: { protectionState: "Protected" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(PROTECTED_ITEM);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Protected");
  });

  test("bms_protected_items_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "bms_protected_items_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(ITEM_SCOPE);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("bms_backup_resource_vault_configs_get handler returns the config", async () => {
    const mock = makeFetch([jsonResponse(VAULT_CONFIG)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "bms_backup_resource_vault_configs_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(VAULT_SCOPE);
    expect(result).toEqual(VAULT_CONFIG);
  });

  test("bms_job_cancellations_trigger handler posts and reports acceptance", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "bms_job_cancellations_trigger");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...VAULT_SCOPE, jobName: "job-1" });
    expect(result).toEqual({ accepted: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("bms_restores_trigger handler rejects input without a body", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "bms_restores_trigger");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(
      entry.handler({ ...ITEM_SCOPE, recoveryPointId: "rp-1" })
    ).rejects.toBeDefined();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("BackupJobsListInput rejects unknown properties", () => {
    expect(BackupJobsListInput.safeParse({ ...VAULT_SCOPE, unexpected: true }).success).toBe(false);
  });

  test("BackupJobsListInput rejects an empty subscription id", () => {
    expect(BackupJobsListInput.safeParse({ ...VAULT_SCOPE, subscriptionId: "" }).success).toBe(false);
  });

  test("ProtectedItemsCreateOrUpdateInput requires the body", () => {
    expect(ProtectedItemsCreateOrUpdateInput.safeParse(ITEM_SCOPE).success).toBe(false);
    expect(
      ProtectedItemsCreateOrUpdateInput.safeParse({ ...ITEM_SCOPE, body: { properties: {} } }).success
    ).toBe(true);
  });

  test("RestoresTriggerInput requires a recovery point id", () => {
    expect(
      RestoresTriggerInput.safeParse({ ...ITEM_SCOPE, body: { properties: {} } }).success
    ).toBe(false);
    expect(
      RestoresTriggerInput.safeParse({ ...ITEM_SCOPE, recoveryPointId: "rp-1", body: { properties: {} } })
        .success
    ).toBe(true);
  });
});
