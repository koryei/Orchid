import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONTAINER,
  CONTAINER_PATH,
  CONTAINER_SCOPE,
  ENGINE_LIST,
  FABRIC_PATH,
  FABRIC_SCOPE,
  ITEM,
  ITEM_LIST,
  ITEM_PATH,
  ITEM_SCOPE,
  JOB,
  JOB_LIST,
  JOB_NAME,
  JOB_PATH,
  JOB_SCOPE,
  OPERATION_ID,
  OPERATION_STATUS,
  POINT,
  POINT_ID,
  POINT_LIST,
  POINT_PATH,
  POINT_SCOPE,
  POLICY,
  POLICY_LIST,
  POLICY_PATH,
  POLICY_SCOPE,
  PROTECTABLE_LIST,
  SCOPE,
  SUB_ID,
  VAULT_PATH,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const ACCEPTED = (): Response => new Response(null, { status: 202 });

describe("SDK endpoint manifest", () => {
  test("covers all 33 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(33);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(33);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupEngines",
      operationId: "BackupEngines_Get",
    });
  });
});

describe("OrchidClient", () => {
  test("backupEnginesGet sends api-version, bearer auth and OData filters", async () => {
    const { fetch, calls } = mockFetch(() => json(ENGINE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.backupEnginesGet({ ...SCOPE, filter: "backupManagementType eq DPM", skipToken: "s1" });
    expect(result).toEqual(ENGINE_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${VAULT_PATH}/backupEngines`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("backupManagementType eq DPM");
    expect(calls[0]?.url.searchParams.get("$skipToken")).toBe("s1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("protectionContainersGet interpolates the fabric and container path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.protectionContainersGet(CONTAINER_SCOPE);
    expect(result.properties?.registrationStatus).toBe("Registered");
    expect(calls[0]?.url.pathname).toBe(CONTAINER_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-06-01");
  });

  test("protectedItemsCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => ACCEPTED());
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.protectedItemsCreateOrUpdate(ITEM_SCOPE, ITEM);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(ITEM_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ITEM);
  });

  test("protectedItemsDelete and recovery point operations handle empty 202/204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : ACCEPTED()
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.protectedItemsDelete(ITEM_SCOPE);
    expect(deleted).toBeUndefined();
    const provisioned = await client.itemLevelRecoveryConnectionsProvision(POINT_SCOPE, { properties: {} });
    expect(provisioned).toBeUndefined();
    const restored = await client.restoresTrigger(POINT_SCOPE, { properties: {} });
    expect(restored).toBeUndefined();
    const revoked = await client.itemLevelRecoveryConnectionsRevoke(POINT_SCOPE);
    expect(revoked).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `DELETE ${ITEM_PATH}`,
      `POST ${POINT_PATH}/provisionInstantItemRecovery`,
      `POST ${POINT_PATH}/restore`,
      `POST ${POINT_PATH}/revokeInstantItemRecovery`,
    ]);
  });

  test("list operations return typed collections", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const p = url.pathname;
      if (p.endsWith("/backupProtectedItems")) return json(ITEM_LIST);
      if (p.endsWith("/recoveryPoints")) return json(POINT_LIST);
      if (p.endsWith("/backupPolicies")) return json(POLICY_LIST);
      if (p.endsWith("/backupJobs")) return json(JOB_LIST);
      if (p.endsWith("/backupProtectableItems")) return json(PROTECTABLE_LIST);
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    expect((await client.protectedItemsList(SCOPE)).value?.[0]?.name).toBe("vm-1");
    expect((await client.recoveryPointsList(ITEM_SCOPE)).value?.[0]?.name).toBe(POINT_ID);
    expect((await client.protectionPoliciesList(SCOPE)).value?.[0]?.name).toBe("DefaultPolicy");
    expect((await client.jobsList(SCOPE)).value?.[0]?.name).toBe(JOB_NAME);
    expect((await client.protectableItemsList(SCOPE)).value?.[0]?.name).toBe("vm-1");
    expect((await client.protectionContainersList(SCOPE)).value).toEqual([]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${VAULT_PATH}/backupProtectedItems`,
      `${ITEM_PATH}/recoveryPoints`,
      `${VAULT_PATH}/backupPolicies`,
      `${VAULT_PATH}/backupJobs`,
      `${VAULT_PATH}/backupProtectableItems`,
      `${VAULT_PATH}/backupProtectionContainers`,
    ]);
  });

  test("single-resource getters return typed resources", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const p = url.pathname;
      if (p === POINT_PATH) return json(POINT);
      if (p === POLICY_PATH) return json(POLICY);
      if (p === JOB_PATH) return json(JOB);
      if (p === `${VAULT_PATH}/backupOperations/${OPERATION_ID}`) return json(OPERATION_STATUS);
      if (p === `${POLICY_PATH}/operations/${OPERATION_ID}`) return json(OPERATION_STATUS);
      return json(ITEM);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    expect((await client.recoveryPointsGet(POINT_SCOPE)).name).toBe(POINT_ID);
    expect((await client.protectionPoliciesGet(POLICY_SCOPE)).name).toBe("DefaultPolicy");
    expect((await client.jobDetailsGet(JOB_SCOPE)).properties?.status).toBe("Completed");
    expect((await client.backupOperationStatusesGet({ ...SCOPE, operationId: OPERATION_ID })).status).toBe("Succeeded");
    expect(
      (await client.protectionPolicyOperationStatusesGet({ ...POLICY_SCOPE, operationId: OPERATION_ID })).status
    ).toBe("Succeeded");
    expect((await client.protectedItemsGet({ ...ITEM_SCOPE, expand: "extendedInfo" })).name).toBe("vm-1");
    expect(calls[5]?.url.searchParams.get("$filter")).toBe("extendedInfo");
  });

  test("policy create keeps the returned resource and operation results are readable", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.startsWith(CONTAINER_PATH)) return json(CONTAINER);
      if (url.pathname.includes("/operationResults/")) return json(POLICY);
      if (init?.method === "PUT") return json(POLICY, 202);
      return json(POLICY);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.protectionPoliciesCreateOrUpdate(POLICY_SCOPE, POLICY);
    expect(created.name).toBe("DefaultPolicy");
    const opResult = await client.protectionPolicyOperationResultsGet({ ...POLICY_SCOPE, operationId: OPERATION_ID });
    expect(opResult.name).toBe("DefaultPolicy");
    const containerResult = await client.protectionContainerOperationResultsGet({
      ...CONTAINER_SCOPE,
      operationId: OPERATION_ID,
    });
    expect(containerResult.name).toBe("iaasvmcontainer");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      POLICY_PATH,
      `${POLICY_PATH}/operationResults/${OPERATION_ID}`,
      `${CONTAINER_PATH}/operationResults/${OPERATION_ID}`,
    ]);
  });

  test("fire-and-forget operations target the right sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => ACCEPTED());
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.protectionContainersRefresh(FABRIC_SCOPE);
    await client.protectedItemOperationResultsGet({ ...ITEM_SCOPE, operationId: OPERATION_ID });
    await client.backupsTrigger(ITEM_SCOPE, { properties: { objectType: "IaasVMBackupRequest" } });
    await client.jobsExport({ ...SCOPE, filter: "status eq Completed" });
    await client.jobCancellationsTrigger(JOB_SCOPE);
    await client.jobOperationResultsGet({ ...JOB_SCOPE, operationId: OPERATION_ID });
    await client.backupOperationResultsGet({ ...SCOPE, operationId: OPERATION_ID });
    await client.protectionContainerRefreshOperationResultsGet({ ...FABRIC_SCOPE, operationId: OPERATION_ID });
    await client.protectionPoliciesDelete(POLICY_SCOPE);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${FABRIC_PATH}/refreshContainers`,
      `GET ${ITEM_PATH}/operationResults/${OPERATION_ID}`,
      `POST ${ITEM_PATH}/backup`,
      `POST ${VAULT_PATH}/backupJobsExport`,
      `POST ${JOB_PATH}/cancel`,
      `GET ${JOB_PATH}/operationResults/${OPERATION_ID}`,
      `GET ${VAULT_PATH}/backupOperationResults/${OPERATION_ID}`,
      `GET ${FABRIC_PATH}/operationResults/${OPERATION_ID}`,
      `DELETE ${POLICY_PATH}`,
    ]);
    expect(calls[3]?.url.searchParams.get("$filter")).toBe("status eq Completed");
  });

  test("protected item statuses and export job results deserialize JSON", async () => {
    const { fetch } = mockFetch((url) => {
      const p = url.pathname;
      if (p.endsWith(`/operationsStatus/${OPERATION_ID}`)) return json(OPERATION_STATUS);
      if (p === `${VAULT_PATH}/backupJobs/operationResults/${OPERATION_ID}`) {
        return json({ properties: { objectType: "ExportJobsOperationResultInfo" }, statusCode: "OK" });
      }
      return json(ITEM);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    expect((await client.protectedItemOperationStatusesGet({ ...ITEM_SCOPE, operationId: OPERATION_ID })).status).toBe(
      "Succeeded"
    );
    expect((await client.exportJobsOperationResultsGet({ ...SCOPE, operationId: OPERATION_ID })).statusCode).toBe("OK");
    expect((await client.protectedItemOperationResultsGet({ ...ITEM_SCOPE, operationId: OPERATION_ID })).name).toBe(
      "vm-1"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ITEM)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.protectedItemsGet(ITEM_SCOPE)).resolves.toEqual(ITEM);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.jobsList(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.protectionPoliciesGet(POLICY_SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.jobsList(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/Subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/Subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/Subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/backupEngines")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.jobsList(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ITEM));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.protectedItemsGet(ITEM_SCOPE);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("every SDK endpoint has a matching MCP tool", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("protection_containers_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [CONTAINER] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "protection_containers_list");
    if (!tool) {
      throw new Error("protection_containers_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("iaasvmcontainer");
  });

  test("protected_items_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("protected_items_get", { ...ITEM_SCOPE, vaultName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("protected_items_get", ITEM_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create/update/delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ITEM, 202)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const created = await server.callTool("protected_items_create_or_update", { ...ITEM_SCOPE, body: ITEM });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe("null");
    const updated = await server.callTool("backups_trigger", { ...ITEM_SCOPE, body: { properties: {} } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("protected_items_delete", ITEM_SCOPE);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "POST", "DELETE"]);
  });

  test("policy and job tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const p = url.pathname;
      if (p === POLICY_PATH) return json(POLICY);
      if (p === JOB_PATH) return json(JOB);
      return ACCEPTED();
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("protection_policies_create_or_update", { ...POLICY_SCOPE, body: POLICY });
    await server.callTool("protection_policies_get", POLICY_SCOPE);
    await server.callTool("job_details_get", JOB_SCOPE);
    await server.callTool("job_cancellations_trigger", JOB_SCOPE);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `PUT ${POLICY_PATH}`,
      `GET ${POLICY_PATH}`,
      `GET ${JOB_PATH}`,
      `POST ${JOB_PATH}/cancel`,
    ]);
  });

  test("recovery point tools chain provision, restore and revoke", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname === POINT_PATH ? json(POINT) : ACCEPTED()));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const point = await server.callTool("recovery_points_get", POINT_SCOPE);
    expect(point.isError).toBeUndefined();
    expect(JSON.parse(point.content[0]?.text ?? "{}").name).toBe(POINT_ID);
    await server.callTool("item_level_recovery_connections_provision", { ...POINT_SCOPE, body: { properties: {} } });
    await server.callTool("restores_trigger", { ...POINT_SCOPE, body: { properties: {} } });
    await server.callTool("item_level_recovery_connections_revoke", POINT_SCOPE);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      POINT_PATH,
      `${POINT_PATH}/provisionInstantItemRecovery`,
      `${POINT_PATH}/restore`,
      `${POINT_PATH}/revokeInstantItemRecovery`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-recoveryservicesbackup-2016-06-01-swagger");
  });
});
