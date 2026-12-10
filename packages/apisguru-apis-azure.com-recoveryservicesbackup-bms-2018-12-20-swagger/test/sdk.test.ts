import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AADPropertiesResource,
  type CrrAccessTokenResource,
  type FetchLike,
  type JobResourceList,
  type OperationStatus,
  type ProtectedItemResourceList,
  type RecoveryPointResourceList,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rshhtestmdvmrg";
const VAULT = "rshvault";
const FABRIC = "Azure";
const CONTAINER = "IaasVMContainer;iaasvmcontainerv2;rshhtestmdvmrg;rshmdvmsmall";
const ITEM = "VM;iaasvmcontainerv2;rshhtestmdvmrg;rshmdvmsmall";
const REGION = "southeastasia";

const vaultParams = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  vaultName: VAULT,
};

const itemParams = {
  ...vaultParams,
  fabricName: FABRIC,
  containerName: CONTAINER,
  protectedItemName: ITEM,
};

const AAD_PROPERTIES: AADPropertiesResource = {
  id: `/Subscriptions/${SUB}/providers/Microsoft.RecoveryServices/locations/${REGION}/backupAadProperties/default`,
  name: "default",
  type: "Microsoft.RecoveryServices/locations/backupAadProperties",
  properties: {
    audience: "https://RecoveryServices/IaasCoord/aadmgmt/ecy",
    servicePrincipalObjectId: "07e0a67b-cba3-4fcf-a58c-b670d5ced06d",
    tenantId: "33e01921-4d64-4f8c-a055-5bdaffd5e33d",
  },
};

const RECOVERY_POINTS: RecoveryPointResourceList = {
  value: [
    {
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.RecoveryServices/vaults/${VAULT}/backupFabrics/Azure/protectionContainers/${CONTAINER}/protectedItems/${ITEM}/recoveryPoints/22244821112382`,
      name: "22244821112382",
      type: "Microsoft.RecoveryServices/vaults/backupFabrics/protectionContainers/protectedItems/recoveryPoints",
      properties: { objectType: "IaasVMRecoveryPoint" },
    },
  ],
};

const ACCESS_TOKEN: CrrAccessTokenResource = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.RecoveryServices/vaults/${VAULT}/backupFabrics/Azure/protectionContainers/${CONTAINER}/protectedItems/${ITEM}/recoveryPoints/26083826328862`,
  name: "26083826328862",
  properties: {
    backupManagementType: "AzureIaasVM",
    containerName: CONTAINER,
    containerType: "IaasVMContainer",
    recoveryPointId: "2252884060104889907",
    subscriptionId: SUB,
  },
};

const CRR_JOBS: JobResourceList = {
  value: [
    {
      id: `/subscriptions/${SUB}/providers/microsoft.recoveryservices/locations/eastus2euap/backupJobs/02585cc9-d7f4-4b46-860c-14c048cce178`,
      name: "02585cc9-d7f4-4b46-860c-14c048cce178",
      type: "Microsoft.RecoveryServices/vaults/backupJobs",
      properties: {
        activityId: "6e503ee3-1093-4a83-a62a-3b666cc8c028-2019-10-12T10:22:43Z-Ibz",
        backupManagementType: "AzureIaasVM",
        entityFriendlyName: "sriniccylinux",
        jobType: "AzureIaaSVMJob",
        operation: "CrossRegionRestore",
        status: "InProgress",
      },
    },
  ],
};

const OPERATION_STATUS: OperationStatus = {
  id: `/subscriptions/${SUB}/providers/microsoft.recoveryservices/locations/eastus2euap/backupCrrOperationsStatus/MTMzMDgzNzkwNjQxODEzODE2MDtkMTY3MzM3Yy0yM2I1LTQ5ODgtODkwZC0xY2MyMmQ5MTYyZjA=`,
  name: "MTMzMDgzNzkwNjQxODEzODE2MDtkMTY3MzM3Yy0yM2I1LTQ5ODgtODkwZC0xY2MyMmQ5MTYyZjA=",
  startTime: "2019-10-14T06:46:44.3225024Z",
  endTime: "2019-10-14T06:46:44Z",
  status: "Succeeded",
};

const PROTECTED_ITEMS: ProtectedItemResourceList = {
  value: [
    {
      id: `/Subscriptions/${SUB}/resourceGroups/SwaggerTestRg/providers/Microsoft.RecoveryServices/vaults/NetSDKTestRsVault/protectionContainers/IaasVMContainer;iaasvmcontainer;iaasvm-rg;iaasvm-1/protectedItems/VM;iaasvmcontainer;iaasvm-rg;iaasvm-1`,
      name: "VM;iaasvmcontainer;iaasvm-rg;iaasvm-1",
      type: "Microsoft.RecoveryServices/vaults/backupFabrics/protectionContainers/protectedItems",
      properties: {
        protectedItemType: "Microsoft.ClassicCompute/virtualMachines",
        backupManagementType: "AzureIaasVM",
        workloadType: "VM",
        protectionState: "Protected",
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupAadProperties/default",
      "POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrossRegionRestore",
      "POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrJob",
      "POST /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrJobs",
      "GET /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrOperationResults/{operationId}",
      "GET /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrOperationsStatus/{operationId}",
      "GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/",
      "POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/accessToken",
      "GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupProtectedItems/",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("aadPropertiesGet hits the ARM region path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(AAD_PROPERTIES));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.aadPropertiesGet({ subscriptionId: SUB, azureRegion: REGION });
    expect(result).toEqual(AAD_PROPERTIES);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/Subscriptions/${SUB}/providers/Microsoft.RecoveryServices/locations/${REGION}/backupAadProperties/default`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-12-20");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("recoveryPointsCrrList keeps the trailing slash and appends $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOVERY_POINTS));
    const client = createClient({ fetch });
    const result = await client.recoveryPointsCrrList({
      ...itemParams,
      filter: "backupType eq 'Full'",
    });
    expect(result).toEqual(RECOVERY_POINTS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname.endsWith("/recoveryPoints/")).toBe(true);
    expect(url.pathname).toContain("/backupFabrics/Azure/protectionContainers/");
    expect(url.searchParams.get("$filter")).toBe("backupType eq 'Full'");
    expect(url.searchParams.get("api-version")).toBe("2018-12-20");
  });

  test("recoveryPointsGetAccessToken posts to the accessToken sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_TOKEN));
    const client = new OrchidClient({ fetch });
    const result = await client.recoveryPointsGetAccessToken({
      ...itemParams,
      recoveryPointId: "26083826328862",
    });
    expect(result).toEqual(ACCESS_TOKEN);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/recoveryPoints/26083826328862/accessToken")).toBe(true);
  });

  test("backupCrrJobsList posts the request body and decodes the job list", async () => {
    const { fetch, calls } = mockFetch(() => json(CRR_JOBS));
    const client = new OrchidClient({ fetch });
    const result = await client.backupCrrJobsList({
      subscriptionId: SUB,
      azureRegion: REGION,
      body: { id: "crr-job-filter" },
    });
    expect(result).toEqual(CRR_JOBS);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ id: "crr-job-filter" }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/backupCrrJobs")).toBe(true);
  });

  test("crrOperationStatusGet encodes the operation id and decodes the status", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_STATUS));
    const client = new OrchidClient({ fetch });
    const result = await client.crrOperationStatusGet({
      subscriptionId: SUB,
      azureRegion: REGION,
      operationId: "op/id with space",
    });
    expect(result).toEqual(OPERATION_STATUS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/backupCrrOperationsStatus/op%2Fid%20with%20space")).toBe(true);
  });

  test("crrOperationResultsGet returns status and headers for the 202 LRO", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 202, headers: { "Azure-AsyncOperation": "https://poll" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.crrOperationResultsGet({
      subscriptionId: SUB,
      azureRegion: REGION,
      operationId: "00000000-0000-0000-0000-000000000000",
    });
    expect(calls[0]?.method).toBe("GET");
    expect(result.status).toBe(202);
    expect(result.headers["azure-asyncoperation"]).toBe("https://poll");
  });

  test("crossRegionRestoreTrigger posts the restore request payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.crossRegionRestoreTrigger({
      subscriptionId: SUB,
      azureRegion: REGION,
      body: {
        properties: {
          crossRegionRestoreAccessDetails: {
            accessTokenString: "token",
            containerType: "IaasVMContainer",
          },
          restoreRequest: { objectType: "IaasVMRestoreRequest", recoveryPointId: "22244821112382" },
        },
      },
    });
    expect(result.status).toBe(202);
    expect(calls[0]?.method).toBe("POST");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as {
      properties?: { restoreRequest?: { objectType?: string } };
    };
    expect(sent.properties?.restoreRequest?.objectType).toBe("IaasVMRestoreRequest");
  });

  test("backupProtectedItemsCrrList forwards $filter and $skipToken", async () => {
    const { fetch, calls } = mockFetch(() => json(PROTECTED_ITEMS));
    const client = new OrchidClient({ fetch });
    const result = await client.backupProtectedItemsCrrList({
      ...vaultParams,
      filter: "backupManagementType eq 'AzureIaasVM' and itemType eq 'VM'",
      skipToken: "page-2",
    });
    expect(result).toEqual(PROTECTED_ITEMS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/backupProtectedItems/")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe(
      "backupManagementType eq 'AzureIaasVM' and itemType eq 'VM'"
    );
    expect(url.searchParams.get("$skipToken")).toBe("page-2");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "RateLimited" } }, 429, { "Retry-After": "0" })
        : json(AAD_PROPERTIES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.aadPropertiesGet({ subscriptionId: SUB, azureRegion: REGION })
    ).resolves.toEqual(AAD_PROPERTIES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .backupCrrJobDetailsGet({ subscriptionId: SUB, azureRegion: REGION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.crrOperationStatusGet({ subscriptionId: SUB, azureRegion: REGION, operationId: "op" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.aadPropertiesGet({ subscriptionId: SUB, azureRegion: REGION })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backupProtectedItems/")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(PROTECTED_ITEMS));
    const emptyClient = new OrchidClient({ fetch });
    await expect(
      emptyClient.backupProtectedItemsCrrList({ ...vaultParams, subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection and aborts via the caller signal", async () => {
    const { fetch } = mockFetch(() => json(AAD_PROPERTIES));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
    await expect(
      client.aadPropertiesGet({ subscriptionId: SUB, azureRegion: REGION })
    ).rejects.toThrow("Invalid CRLF sequence");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      abortClient.aadPropertiesGet({
        subscriptionId: SUB,
        azureRegion: REGION,
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain(
      "GET /Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupAadProperties/default"
    );
    expect(keys).toContain(
      "POST /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/accessToken"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("aad_properties_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(AAD_PROPERTIES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "aad_properties_get");
    if (!tool) {
      throw new Error("aad_properties_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, azureRegion: REGION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(AAD_PROPERTIES));
  });

  test("recovery_points_crr_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("recovery_points_crr_list", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("recovery_points_crr_list", itemParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("crr_operation_results_get returns status and headers, unknown tools error", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 202, headers: { "Azure-AsyncOperation": "https://poll" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("crr_operation_results_get", {
      subscriptionId: SUB,
      azureRegion: REGION,
      operationId: "op-1",
    });
    expect(ok.isError).toBeUndefined();
    const parsed = JSON.parse(ok.content[0]?.text ?? "{}") as {
      status: number;
      headers: Record<string, string>;
    };
    expect(parsed.status).toBe(202);
    expect(parsed.headers["azure-asyncoperation"]).toBe("https://poll");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("cross_region_restore_trigger serialises the 202 empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cross_region_restore_trigger");
    if (!tool) {
      throw new Error("cross_region_restore_trigger tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      azureRegion: REGION,
      body: { properties: { restoreRequest: { objectType: "IaasVMRestoreRequest" } } },
    });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { status: number };
    expect(parsed.status).toBe(202);
    expect(calls[0]?.method).toBe("POST");
  });
});
