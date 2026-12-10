export interface ClientOptions {
  baseUrl: string;
  apiVersion?: string;
  credential?: { key?: string; bearerToken?: string };
  fetch?: typeof fetch;
}

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
  summary: string;
}

export interface RequestConfig {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
  signal?: AbortSignal;
}

export interface ApiResponse<T = unknown> {
  status: number;
  headers: Headers;
  data: T | undefined;
}

export class ApiError extends Error {
  readonly status: number;
  readonly requestId: string | undefined;

  constructor(status: number, message: string, requestId?: string) {
    super(`HTTP ${status}: ${message}`);
    this.name = "ApiError";
    this.status = status;
    this.requestId = requestId;
  }
}

type Operation = readonly [operationId: string, method: string, path: string, summary: string];

const OPERATIONS: readonly Operation[] = [
  ["Application_List", "GET", "/applications", "Lists all of the applications available in the specified account."],
  ["Application_Get", "GET", "/applications/{applicationId}", "Gets information about the specified application."],
  ["Certificate_List", "GET", "/certificates", "Lists all of the certificates that have been added to the specified account."],
  ["Certificate_Add", "POST", "/certificates", "Adds a certificate to the specified account."],
  ["Certificate_Get", "GET", "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", "Gets information about the specified certificate."],
  ["Certificate_Delete", "DELETE", "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", "Deletes a certificate from the specified account."],
  ["Certificate_CancelDeletion", "POST", "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete", "Cancels a failed deletion of a certificate from the specified account."],
  ["Job_List", "GET", "/jobs", "Lists all of the jobs in the specified account."],
  ["Job_Add", "POST", "/jobs", "Adds a job to the specified account."],
  ["Job_Get", "GET", "/jobs/{jobId}", "Gets information about the specified job."],
  ["Job_Update", "PUT", "/jobs/{jobId}", "Updates the properties of the specified job."],
  ["Job_Patch", "PATCH", "/jobs/{jobId}", "Partially updates the properties of the specified job."],
  ["Job_Delete", "DELETE", "/jobs/{jobId}", "Deletes a job."],
  ["Task_AddCollection", "POST", "/jobs/{jobId}/addtaskcollection", "Adds a collection of tasks to the specified job."],
  ["Job_Disable", "POST", "/jobs/{jobId}/disable", "Disables the specified job, preventing new tasks from running."],
  ["Job_Enable", "POST", "/jobs/{jobId}/enable", "Enables the specified job, allowing new tasks to run."],
  ["Job_ListPreparationAndReleaseTaskStatus", "GET", "/jobs/{jobId}/jobpreparationandreleasetaskstatus", "Lists the execution status of the Job Preparation and Job Release task for the specified job across the compute nodes where the job has run."],
  ["Job_GetTaskCounts", "GET", "/jobs/{jobId}/taskcounts", "Gets the task counts for the specified job."],
  ["Task_List", "GET", "/jobs/{jobId}/tasks", "Lists all of the tasks that are associated with the specified job."],
  ["Task_Add", "POST", "/jobs/{jobId}/tasks", "Adds a task to the specified job."],
  ["Task_Get", "GET", "/jobs/{jobId}/tasks/{taskId}", "Gets information about the specified task."],
  ["Task_Update", "PUT", "/jobs/{jobId}/tasks/{taskId}", "Updates the properties of the specified task."],
  ["Task_Delete", "DELETE", "/jobs/{jobId}/tasks/{taskId}", "Deletes a task from the specified job."],
  ["File_ListFromTask", "GET", "/jobs/{jobId}/tasks/{taskId}/files", "Lists the files in a task's directory on its compute node."],
  ["File_GetFromTask", "GET", "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", "Returns the content of the specified task file."],
  ["File_DeleteFromTask", "DELETE", "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", "Deletes the specified task file from the compute node where the task ran."],
  ["File_GetPropertiesFromTask", "HEAD", "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", "Gets the properties of the specified task file."],
  ["Task_Reactivate", "POST", "/jobs/{jobId}/tasks/{taskId}/reactivate", "Reactivates a task, allowing it to run again even if its retry count has been exhausted."],
  ["Task_ListSubtasks", "GET", "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", "Lists all of the subtasks that are associated with the specified multi-instance task."],
  ["Task_Terminate", "POST", "/jobs/{jobId}/tasks/{taskId}/terminate", "Terminates the specified task."],
  ["Job_Terminate", "POST", "/jobs/{jobId}/terminate", "Terminates the specified job, marking it as completed."],
  ["JobSchedule_List", "GET", "/jobschedules", "Lists all of the job schedules in the specified account."],
  ["JobSchedule_Add", "POST", "/jobschedules", "Adds a job schedule to the specified account."],
  ["JobSchedule_Get", "GET", "/jobschedules/{jobScheduleId}", "Gets information about the specified job schedule."],
  ["JobSchedule_Update", "PUT", "/jobschedules/{jobScheduleId}", "Updates the properties of the specified job schedule."],
  ["JobSchedule_Patch", "PATCH", "/jobschedules/{jobScheduleId}", "Partially updates the properties of the specified job schedule."],
  ["JobSchedule_Delete", "DELETE", "/jobschedules/{jobScheduleId}", "Deletes a job schedule from the specified account."],
  ["JobSchedule_Exists", "HEAD", "/jobschedules/{jobScheduleId}", "Checks whether the specified job schedule exists."],
  ["JobSchedule_Disable", "POST", "/jobschedules/{jobScheduleId}/disable", "Disables a job schedule."],
  ["JobSchedule_Enable", "POST", "/jobschedules/{jobScheduleId}/enable", "Enables a job schedule."],
  ["Job_ListFromJobSchedule", "GET", "/jobschedules/{jobScheduleId}/jobs", "Lists the jobs that have been created under the specified job schedule."],
  ["JobSchedule_Terminate", "POST", "/jobschedules/{jobScheduleId}/terminate", "Terminates a job schedule."],
  ["Job_GetAllLifetimeStatistics", "GET", "/lifetimejobstats", "Gets lifetime summary statistics for all of the jobs in the specified account."],
  ["Pool_GetAllLifetimeStatistics", "GET", "/lifetimepoolstats", "Gets lifetime summary statistics for all of the pools in the specified account."],
  ["Account_ListNodeAgentSkus", "GET", "/nodeagentskus", "Lists all node agent SKUs supported by the Azure Batch service."],
  ["Account_ListPoolNodeCounts", "GET", "/nodecounts", "Gets the number of nodes in each state, grouped by pool."],
  ["Pool_List", "GET", "/pools", "Lists all of the pools in the specified account."],
  ["Pool_Add", "POST", "/pools", "Adds a pool to the specified account."],
  ["Pool_Get", "GET", "/pools/{poolId}", "Gets information about the specified pool."],
  ["Pool_Patch", "PATCH", "/pools/{poolId}", "Partially updates the properties of the specified pool."],
  ["Pool_Delete", "DELETE", "/pools/{poolId}", "Deletes a pool from the specified account."],
  ["Pool_Exists", "HEAD", "/pools/{poolId}", "Gets basic properties of a pool."],
  ["Pool_DisableAutoScale", "POST", "/pools/{poolId}/disableautoscale", "Disables automatic scaling for a pool."],
  ["Pool_EnableAutoScale", "POST", "/pools/{poolId}/enableautoscale", "Enables automatic scaling for a pool."],
  ["Pool_EvaluateAutoScale", "POST", "/pools/{poolId}/evaluateautoscale", "Gets the result of evaluating an automatic scaling formula on the pool."],
  ["ComputeNode_List", "GET", "/pools/{poolId}/nodes", "Lists the compute nodes in the specified pool."],
  ["ComputeNode_Get", "GET", "/pools/{poolId}/nodes/{nodeId}", "Gets information about the specified compute node."],
  ["ComputeNode_DisableScheduling", "POST", "/pools/{poolId}/nodes/{nodeId}/disablescheduling", "Disables task scheduling on the specified compute node."],
  ["ComputeNode_EnableScheduling", "POST", "/pools/{poolId}/nodes/{nodeId}/enablescheduling", "Enables task scheduling on the specified compute node."],
  ["File_ListFromComputeNode", "GET", "/pools/{poolId}/nodes/{nodeId}/files", "Lists all of the files in task directories on the specified compute node."],
  ["File_GetFromComputeNode", "GET", "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", "Returns the content of the specified node file."],
  ["File_DeleteFromComputeNode", "DELETE", "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", "Deletes the specified file from the compute node."],
  ["File_GetPropertiesFromComputeNode", "HEAD", "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", "Gets the properties of the specified compute node file."],
  ["ComputeNode_GetRemoteDesktop", "GET", "/pools/{poolId}/nodes/{nodeId}/rdp", "Gets the Remote Desktop Protocol file for the specified compute node."],
  ["ComputeNode_Reboot", "POST", "/pools/{poolId}/nodes/{nodeId}/reboot", "Restarts the specified compute node."],
  ["ComputeNode_Reimage", "POST", "/pools/{poolId}/nodes/{nodeId}/reimage", "Reinstalls the operating system on the specified compute node."],
  ["ComputeNode_GetRemoteLoginSettings", "GET", "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings", "Gets the settings required for remote login to a compute node."],
  ["ComputeNode_UploadBatchServiceLogs", "POST", "/pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs", "Uploads Azure Batch service log files from the specified compute node to Azure Blob Storage."],
  ["ComputeNode_AddUser", "POST", "/pools/{poolId}/nodes/{nodeId}/users", "Adds a user account to the specified compute node."],
  ["ComputeNode_UpdateUser", "PUT", "/pools/{poolId}/nodes/{nodeId}/users/{userName}", "Updates the password and expiration time of a user account on the specified compute node."],
  ["ComputeNode_DeleteUser", "DELETE", "/pools/{poolId}/nodes/{nodeId}/users/{userName}", "Deletes a user account from the specified compute node."],
  ["Pool_RemoveNodes", "POST", "/pools/{poolId}/removenodes", "Removes compute nodes from the specified pool."],
  ["Pool_Resize", "POST", "/pools/{poolId}/resize", "Changes the number of compute nodes that are assigned to a pool."],
  ["Pool_StopResize", "POST", "/pools/{poolId}/stopresize", "Stops an ongoing resize operation on the pool."],
  ["Pool_UpdateProperties", "POST", "/pools/{poolId}/updateproperties", "Updates the properties of the specified pool."],
  ["Pool_UpgradeOS", "POST", "/pools/{poolId}/upgradeos", "Upgrades the operating system of the specified pool."],
  ["Pool_ListUsageMetrics", "GET", "/poolusagemetrics", "Lists the usage metrics, aggregated by pool across individual time intervals, for the specified account."],
];

export const SDK_ENDPOINTS: Array<{ method: string; path: string; operationId: string }> = OPERATIONS.map(([operationId, method, path]) => ({ method, path, operationId }));

export const ENDPOINTS: Endpoint[] = OPERATIONS.map(([operationId, method, path, summary]) => ({ operationId, method, path, summary }));

function encodePathSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2F/gi, "/");
}

function buildPath(template: string, pathParams: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodePathSegment(value);
  });
}

function base64(input: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(input)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export class BatchServiceClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly credential: { key?: string; bearerToken?: string } | undefined;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? "2018-03-01.6.1";
    this.credential = options.credential;
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
  }

  private authHeaders(): Record<string, string> {
    if (this.credential?.bearerToken) return { Authorization: `Bearer ${this.credential.bearerToken}` };
    if (this.credential?.key) return { Authorization: `Basic ${base64(`:${this.credential.key}`)}` };
    return {};
  }

  async request<T = unknown>(method: string, pathTemplate: string, config: RequestConfig = {}): Promise<ApiResponse<T>> {
    const url = new URL(`${this.baseUrl}${buildPath(pathTemplate, config.pathParams ?? {})}`);
    for (const [key, value] of Object.entries(config.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    if (!url.searchParams.has("api-version")) url.searchParams.set("api-version", this.apiVersion);

    const headers = new Headers(this.authHeaders());
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      if (value !== undefined) headers.set(key, value);
    }

    const init: RequestInit = { method, headers };
    if (config.body !== undefined) {
      headers.set("Content-Type", "application/json; odata=minimalmetadata");
      init.body = JSON.stringify(config.body);
    }
    if (config.signal) init.signal = config.signal;

    const response = await this.fetchImpl(url.toString(), init);
    const text = await response.text();
    let data: unknown;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      const detail = data && typeof data === "object" && "message" in data ? String((data as { message: unknown }).message) : response.statusText;
      throw new ApiError(response.status, detail, response.headers.get("request-id") ?? undefined);
    }
    return { status: response.status, headers: response.headers, data: data as T | undefined };
  }

  applicationList(config: RequestConfig = {}) { return this.request("GET", "/applications", config); }
  applicationGet(applicationId: string, config: RequestConfig = {}) { return this.request("GET", "/applications/{applicationId}", { ...config, pathParams: { applicationId } }); }
  certificateList(config: RequestConfig = {}) { return this.request("GET", "/certificates", config); }
  certificateAdd(config: RequestConfig = {}) { return this.request("POST", "/certificates", config); }
  certificateGet(thumbprintAlgorithm: string, thumbprint: string, config: RequestConfig = {}) { return this.request("GET", "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", { ...config, pathParams: { thumbprintAlgorithm, thumbprint } }); }
  certificateDelete(thumbprintAlgorithm: string, thumbprint: string, config: RequestConfig = {}) { return this.request("DELETE", "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", { ...config, pathParams: { thumbprintAlgorithm, thumbprint } }); }
  certificateCancelDeletion(thumbprintAlgorithm: string, thumbprint: string, config: RequestConfig = {}) { return this.request("POST", "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete", { ...config, pathParams: { thumbprintAlgorithm, thumbprint } }); }
  jobList(config: RequestConfig = {}) { return this.request("GET", "/jobs", config); }
  jobAdd(config: RequestConfig = {}) { return this.request("POST", "/jobs", config); }
  jobGet(jobId: string, config: RequestConfig = {}) { return this.request("GET", "/jobs/{jobId}", { ...config, pathParams: { jobId } }); }
  jobUpdate(jobId: string, config: RequestConfig = {}) { return this.request("PUT", "/jobs/{jobId}", { ...config, pathParams: { jobId } }); }
  jobPatch(jobId: string, config: RequestConfig = {}) { return this.request("PATCH", "/jobs/{jobId}", { ...config, pathParams: { jobId } }); }
  jobDelete(jobId: string, config: RequestConfig = {}) { return this.request("DELETE", "/jobs/{jobId}", { ...config, pathParams: { jobId } }); }
  taskAddCollection(jobId: string, config: RequestConfig = {}) { return this.request("POST", "/jobs/{jobId}/addtaskcollection", { ...config, pathParams: { jobId } }); }
  jobDisable(jobId: string, config: RequestConfig = {}) { return this.request("POST", "/jobs/{jobId}/disable", { ...config, pathParams: { jobId } }); }
  jobEnable(jobId: string, config: RequestConfig = {}) { return this.request("POST", "/jobs/{jobId}/enable", { ...config, pathParams: { jobId } }); }
  jobListPreparationAndReleaseTaskStatus(jobId: string, config: RequestConfig = {}) { return this.request("GET", "/jobs/{jobId}/jobpreparationandreleasetaskstatus", { ...config, pathParams: { jobId } }); }
  jobGetTaskCounts(jobId: string, config: RequestConfig = {}) { return this.request("GET", "/jobs/{jobId}/taskcounts", { ...config, pathParams: { jobId } }); }
  taskList(jobId: string, config: RequestConfig = {}) { return this.request("GET", "/jobs/{jobId}/tasks", { ...config, pathParams: { jobId } }); }
  taskAdd(jobId: string, config: RequestConfig = {}) { return this.request("POST", "/jobs/{jobId}/tasks", { ...config, pathParams: { jobId } }); }
  taskGet(jobId: string, taskId: string, config: RequestConfig = {}) { return this.request("GET", "/jobs/{jobId}/tasks/{taskId}", { ...config, pathParams: { jobId, taskId } }); }
  taskUpdate(jobId: string, taskId: string, config: RequestConfig = {}) { return this.request("PUT", "/jobs/{jobId}/tasks/{taskId}", { ...config, pathParams: { jobId, taskId } }); }
  taskDelete(jobId: string, taskId: string, config: RequestConfig = {}) { return this.request("DELETE", "/jobs/{jobId}/tasks/{taskId}", { ...config, pathParams: { jobId, taskId } }); }
  fileListFromTask(jobId: string, taskId: string, config: RequestConfig = {}) { return this.request("GET", "/jobs/{jobId}/tasks/{taskId}/files", { ...config, pathParams: { jobId, taskId } }); }
  fileGetFromTask(jobId: string, taskId: string, filePath: string, config: RequestConfig = {}) { return this.request("GET", "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", { ...config, pathParams: { jobId, taskId, filePath } }); }
  fileDeleteFromTask(jobId: string, taskId: string, filePath: string, config: RequestConfig = {}) { return this.request("DELETE", "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", { ...config, pathParams: { jobId, taskId, filePath } }); }
  fileGetPropertiesFromTask(jobId: string, taskId: string, filePath: string, config: RequestConfig = {}) { return this.request("HEAD", "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", { ...config, pathParams: { jobId, taskId, filePath } }); }
  taskReactivate(jobId: string, taskId: string, config: RequestConfig = {}) { return this.request("POST", "/jobs/{jobId}/tasks/{taskId}/reactivate", { ...config, pathParams: { jobId, taskId } }); }
  taskListSubtasks(jobId: string, taskId: string, config: RequestConfig = {}) { return this.request("GET", "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", { ...config, pathParams: { jobId, taskId } }); }
  taskTerminate(jobId: string, taskId: string, config: RequestConfig = {}) { return this.request("POST", "/jobs/{jobId}/tasks/{taskId}/terminate", { ...config, pathParams: { jobId, taskId } }); }
  jobTerminate(jobId: string, config: RequestConfig = {}) { return this.request("POST", "/jobs/{jobId}/terminate", { ...config, pathParams: { jobId } }); }
  jobScheduleList(config: RequestConfig = {}) { return this.request("GET", "/jobschedules", config); }
  jobScheduleAdd(config: RequestConfig = {}) { return this.request("POST", "/jobschedules", config); }
  jobScheduleGet(jobScheduleId: string, config: RequestConfig = {}) { return this.request("GET", "/jobschedules/{jobScheduleId}", { ...config, pathParams: { jobScheduleId } }); }
  jobScheduleUpdate(jobScheduleId: string, config: RequestConfig = {}) { return this.request("PUT", "/jobschedules/{jobScheduleId}", { ...config, pathParams: { jobScheduleId } }); }
  jobSchedulePatch(jobScheduleId: string, config: RequestConfig = {}) { return this.request("PATCH", "/jobschedules/{jobScheduleId}", { ...config, pathParams: { jobScheduleId } }); }
  jobScheduleDelete(jobScheduleId: string, config: RequestConfig = {}) { return this.request("DELETE", "/jobschedules/{jobScheduleId}", { ...config, pathParams: { jobScheduleId } }); }
  jobScheduleExists(jobScheduleId: string, config: RequestConfig = {}) { return this.request("HEAD", "/jobschedules/{jobScheduleId}", { ...config, pathParams: { jobScheduleId } }); }
  jobScheduleDisable(jobScheduleId: string, config: RequestConfig = {}) { return this.request("POST", "/jobschedules/{jobScheduleId}/disable", { ...config, pathParams: { jobScheduleId } }); }
  jobScheduleEnable(jobScheduleId: string, config: RequestConfig = {}) { return this.request("POST", "/jobschedules/{jobScheduleId}/enable", { ...config, pathParams: { jobScheduleId } }); }
  jobListFromJobSchedule(jobScheduleId: string, config: RequestConfig = {}) { return this.request("GET", "/jobschedules/{jobScheduleId}/jobs", { ...config, pathParams: { jobScheduleId } }); }
  jobScheduleTerminate(jobScheduleId: string, config: RequestConfig = {}) { return this.request("POST", "/jobschedules/{jobScheduleId}/terminate", { ...config, pathParams: { jobScheduleId } }); }
  jobGetAllLifetimeStatistics(config: RequestConfig = {}) { return this.request("GET", "/lifetimejobstats", config); }
  poolGetAllLifetimeStatistics(config: RequestConfig = {}) { return this.request("GET", "/lifetimepoolstats", config); }
  accountListNodeAgentSkus(config: RequestConfig = {}) { return this.request("GET", "/nodeagentskus", config); }
  accountListPoolNodeCounts(config: RequestConfig = {}) { return this.request("GET", "/nodecounts", config); }
  poolList(config: RequestConfig = {}) { return this.request("GET", "/pools", config); }
  poolAdd(config: RequestConfig = {}) { return this.request("POST", "/pools", config); }
  poolGet(poolId: string, config: RequestConfig = {}) { return this.request("GET", "/pools/{poolId}", { ...config, pathParams: { poolId } }); }
  poolPatch(poolId: string, config: RequestConfig = {}) { return this.request("PATCH", "/pools/{poolId}", { ...config, pathParams: { poolId } }); }
  poolDelete(poolId: string, config: RequestConfig = {}) { return this.request("DELETE", "/pools/{poolId}", { ...config, pathParams: { poolId } }); }
  poolExists(poolId: string, config: RequestConfig = {}) { return this.request("HEAD", "/pools/{poolId}", { ...config, pathParams: { poolId } }); }
  poolDisableAutoScale(poolId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/disableautoscale", { ...config, pathParams: { poolId } }); }
  poolEnableAutoScale(poolId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/enableautoscale", { ...config, pathParams: { poolId } }); }
  poolEvaluateAutoScale(poolId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/evaluateautoscale", { ...config, pathParams: { poolId } }); }
  computeNodeList(poolId: string, config: RequestConfig = {}) { return this.request("GET", "/pools/{poolId}/nodes", { ...config, pathParams: { poolId } }); }
  computeNodeGet(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("GET", "/pools/{poolId}/nodes/{nodeId}", { ...config, pathParams: { poolId, nodeId } }); }
  computeNodeDisableScheduling(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/nodes/{nodeId}/disablescheduling", { ...config, pathParams: { poolId, nodeId } }); }
  computeNodeEnableScheduling(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/nodes/{nodeId}/enablescheduling", { ...config, pathParams: { poolId, nodeId } }); }
  fileListFromComputeNode(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("GET", "/pools/{poolId}/nodes/{nodeId}/files", { ...config, pathParams: { poolId, nodeId } }); }
  fileGetFromComputeNode(poolId: string, nodeId: string, filePath: string, config: RequestConfig = {}) { return this.request("GET", "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", { ...config, pathParams: { poolId, nodeId, filePath } }); }
  fileDeleteFromComputeNode(poolId: string, nodeId: string, filePath: string, config: RequestConfig = {}) { return this.request("DELETE", "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", { ...config, pathParams: { poolId, nodeId, filePath } }); }
  fileGetPropertiesFromComputeNode(poolId: string, nodeId: string, filePath: string, config: RequestConfig = {}) { return this.request("HEAD", "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", { ...config, pathParams: { poolId, nodeId, filePath } }); }
  computeNodeGetRemoteDesktop(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("GET", "/pools/{poolId}/nodes/{nodeId}/rdp", { ...config, pathParams: { poolId, nodeId } }); }
  computeNodeReboot(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/nodes/{nodeId}/reboot", { ...config, pathParams: { poolId, nodeId } }); }
  computeNodeReimage(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/nodes/{nodeId}/reimage", { ...config, pathParams: { poolId, nodeId } }); }
  computeNodeGetRemoteLoginSettings(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("GET", "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings", { ...config, pathParams: { poolId, nodeId } }); }
  computeNodeUploadBatchServiceLogs(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs", { ...config, pathParams: { poolId, nodeId } }); }
  computeNodeAddUser(poolId: string, nodeId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/nodes/{nodeId}/users", { ...config, pathParams: { poolId, nodeId } }); }
  computeNodeUpdateUser(poolId: string, nodeId: string, userName: string, config: RequestConfig = {}) { return this.request("PUT", "/pools/{poolId}/nodes/{nodeId}/users/{userName}", { ...config, pathParams: { poolId, nodeId, userName } }); }
  computeNodeDeleteUser(poolId: string, nodeId: string, userName: string, config: RequestConfig = {}) { return this.request("DELETE", "/pools/{poolId}/nodes/{nodeId}/users/{userName}", { ...config, pathParams: { poolId, nodeId, userName } }); }
  poolRemoveNodes(poolId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/removenodes", { ...config, pathParams: { poolId } }); }
  poolResize(poolId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/resize", { ...config, pathParams: { poolId } }); }
  poolStopResize(poolId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/stopresize", { ...config, pathParams: { poolId } }); }
  poolUpdateProperties(poolId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/updateproperties", { ...config, pathParams: { poolId } }); }
  poolUpgradeOS(poolId: string, config: RequestConfig = {}) { return this.request("POST", "/pools/{poolId}/upgradeos", { ...config, pathParams: { poolId } }); }
  poolListUsageMetrics(config: RequestConfig = {}) { return this.request("GET", "/poolusagemetrics", config); }
}

export function createClient(options: ClientOptions): BatchServiceClient {
  return new BatchServiceClient(options);
}
