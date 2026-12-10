import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BackupJobsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
  type AzureIaaSVMJob,
  type JobResource,
} from "../src/client.js";
import {
  BackupJobsListInput,
  JobDetailsGetInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const JOBS_PATH =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs";

const JOB_NAME = "cb7120f5-a787-4c2a-a793-19ad03776ad1";

const JOB_RESOURCE: JobResource & { properties: AzureIaaSVMJob } = {
  id: `/Subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/SwaggerTestRg/providers/Microsoft.RecoveryServices/vaults/NetSDKTestRsVault/backupJobs/${JOB_NAME}`,
  name: JOB_NAME,
  type: "Microsoft.RecoveryServices/vaults/backupJobs",
  properties: {
    activityId: "5417abaf-8cb7-41d8-a497-dee2ff4b930b",
    backupManagementType: "AzureIaasVM",
    duration: "PT9.8782791S",
    entityFriendlyName: "iaasvmtestv2vm1",
    extendedInfo: {
      propertyBag: { "VM Name": "iaasvmtestv2vm1" },
      tasksList: [{ duration: "PT0S", status: "InProgress", taskId: "Take Snapshot" }],
    },
    jobType: "AzureIaaSVMJob",
    operation: "Backup",
    startTime: "2017-08-03T05:31:07.014604Z",
    status: "InProgress",
    virtualMachineVersion: "Compute",
  },
};

const JOB_LIST = {
  value: [
    JOB_RESOURCE,
    {
      id: "/Subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/SwaggerTestRg/providers/Microsoft.RecoveryServices/vaults/NetSDKTestRsVault/backupJobs/947d792d-e27f-4139-af05-d3c598dc5cc6",
      name: "947d792d-e27f-4139-af05-d3c598dc5cc6",
      type: "Microsoft.RecoveryServices/vaults/backupJobs",
      properties: {
        backupManagementType: "AzureIaasVM",
        entityFriendlyName: "iaasvmtestv2vm1",
        jobType: "AzureIaaSVMJob",
        operation: "ConfigureBackup",
        status: "Completed",
      },
    },
  ],
};

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "SwaggerTestRg",
  vaultName: "NetSDKTestRsVault",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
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
  test("SDK_ENDPOINTS covers both Recovery Services backup job operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${JOBS_PATH}`)).toBe(true);
    expect(keys.has(`GET ${JOBS_PATH}/{jobName}`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("backup_jobs_list")?.operationId).toBe("BackupJobs_List");
    expect(findTool("job_details_get")?.path).toBe(`${JOBS_PATH}/{jobName}`);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every vault template parameter", () => {
    expect(buildPath(JOBS_PATH, SCOPE)).toBe(
      `/Subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/${SCOPE.vaultName}/backupJobs`
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/Subscriptions/{subscriptionId}/backupJobs", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal, CRLF, encoding tricks and keeps segment slashes", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("BackupJobsClient", () => {
  test("listBackupJobs calls the vault jobs endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(JOB_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBackupJobs(SCOPE);

    expect(result?.value?.length).toBe(2);
    expect(result?.value?.[0]?.properties?.jobType).toBe("AzureIaaSVMJob");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/Subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/${SCOPE.vaultName}/backupJobs`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
    expect(url.searchParams.get("$filter")).toBeNull();
    expect(url.searchParams.get("$skipToken")).toBeNull();
  });

  test("listBackupJobs forwards $filter and $skipToken", async () => {
    const mock = makeFetch([jsonResponse(JOB_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listBackupJobs({
      ...SCOPE,
      filter: "status eq 'Completed'",
      skipToken: "token-1",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("status eq 'Completed'");
    expect(url.searchParams.get("$skipToken")).toBe("token-1");
  });

  test("getJobDetails appends the job name and returns the job resource", async () => {
    const mock = makeFetch([jsonResponse(JOB_RESOURCE)]);
    const client = new BackupJobsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getJobDetails({ ...SCOPE, jobName: JOB_NAME });

    expect(result?.properties?.status).toBe("InProgress");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      `/Subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/${SCOPE.vaultName}/backupJobs/${JOB_NAME}`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(JOB_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listBackupJobs(SCOPE);

    expect(result?.value?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listBackupJobs(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getJobDetails({ ...SCOPE, jobName: "missing" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listBackupJobs(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty vault name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(JOB_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listBackupJobs({ ...SCOPE, vaultName: "" })).rejects.toThrow("vaultName is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(JOB_LIST)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listBackupJobs(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(JOB_LIST)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listBackupJobs(SCOPE)).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("backup_jobs_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(JOB_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "backup_jobs_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...SCOPE, skipToken: "page-2" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$skipToken")).toBe("page-2");
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
  });

  test("backup_jobs_list handler serializes structured query fields into $filter", async () => {
    const mock = makeFetch([jsonResponse(JOB_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "backup_jobs_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...SCOPE,
      query: { status: "Completed", backupManagementType: "AzureIaasVM" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe(
      "backupManagementType eq 'AzureIaasVM' and status eq 'Completed'"
    );
  });

  test("job_details_get handler returns the job resource", async () => {
    const mock = makeFetch([jsonResponse(JOB_RESOURCE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "job_details_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SCOPE, jobName: JOB_NAME });
    expect(result).toEqual(JOB_RESOURCE);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("job_details_get handler rejects a missing job name before any request", async () => {
    const mock = makeFetch([jsonResponse(JOB_RESOURCE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "job_details_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler(SCOPE)).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("BackupJobsListInput rejects unknown properties", () => {
    expect(BackupJobsListInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
  });

  test("BackupJobsListInput rejects an empty subscription id", () => {
    expect(BackupJobsListInput.safeParse({ ...SCOPE, subscriptionId: "" }).success).toBe(false);
  });

  test("BackupJobsListInput rejects an unknown query status", () => {
    expect(BackupJobsListInput.safeParse({ ...SCOPE, query: { status: "Unknown" } }).success).toBe(false);
    expect(BackupJobsListInput.safeParse({ ...SCOPE, query: { status: "Failed" } }).success).toBe(true);
  });

  test("JobDetailsGetInput requires every vault parameter", () => {
    expect(JobDetailsGetInput.safeParse({ ...SCOPE }).success).toBe(false);
    expect(JobDetailsGetInput.safeParse({ ...SCOPE, jobName: "job-1" }).success).toBe(true);
  });
});
