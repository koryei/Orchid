import { z } from "zod";
import { ApiError, BatchServiceClient, type ApiResponse, type RequestConfig } from "./client.js";

export interface McpToolContext {
  client: BatchServiceClient;
}

export interface McpTool {
  name: string;
  description: string;
  operationId: string;
  method: string;
  path: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (input: unknown, ctx: McpToolContext) => Promise<ApiResponse<unknown>>;
}

const QueryValue = z.union([z.string(), z.number(), z.boolean()]);

function makeTool(
  name: string,
  method: string,
  operationId: string,
  path: string,
  pathParamNames: readonly string[],
  hasBody: boolean
): McpTool {
  const shape: z.ZodRawShape = {};
  for (const param of pathParamNames) {
    shape[param] = z.string().min(1).describe(`Path parameter: ${param}`);
  }
  shape.query = z.record(z.string(), QueryValue).optional().describe("Query string parameters");
  shape.headers = z.record(z.string(), z.string()).optional().describe("Request headers");
  if (hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  const inputSchema = z.object(shape);

  const handler = async (input: unknown, ctx: McpToolContext): Promise<ApiResponse<unknown>> => {
    const parsed = inputSchema.parse(input);
    const pathParams: Record<string, string> = {};
    for (const param of pathParamNames) {
      const value = parsed[param];
      if (typeof value !== "string") {
        throw new Error(`Missing path parameter: ${param}`);
      }
      pathParams[param] = value;
    }
    const config: RequestConfig = {};
    if (Object.keys(pathParams).length > 0) config.pathParams = pathParams;
    if (parsed.query) config.query = parsed.query;
    if (parsed.headers) config.headers = parsed.headers;
    if (hasBody && parsed.body !== undefined) config.body = parsed.body;
    return ctx.client.request(method, path, config);
  };

  return {
    name,
    description: `${operationId}: ${method} ${path}`,
    operationId,
    method,
    path,
    inputSchema,
    handler,
  };
}

export const MCP_TOOLS: McpTool[] = [
  makeTool("application_list", "GET", "Application_List", "/applications", [], false),
  makeTool("application_get", "GET", "Application_Get", "/applications/{applicationId}", ["applicationId"], false),
  makeTool("certificate_list", "GET", "Certificate_List", "/certificates", [], false),
  makeTool("certificate_add", "POST", "Certificate_Add", "/certificates", [], true),
  makeTool(
    "certificate_get",
    "GET",
    "Certificate_Get",
    "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    ["thumbprintAlgorithm", "thumbprint"],
    false
  ),
  makeTool(
    "certificate_delete",
    "DELETE",
    "Certificate_Delete",
    "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    ["thumbprintAlgorithm", "thumbprint"],
    false
  ),
  makeTool(
    "certificate_cancel_deletion",
    "POST",
    "Certificate_CancelDeletion",
    "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete",
    ["thumbprintAlgorithm", "thumbprint"],
    false
  ),
  makeTool("job_list", "GET", "Job_List", "/jobs", [], false),
  makeTool("job_add", "POST", "Job_Add", "/jobs", [], true),
  makeTool("job_get", "GET", "Job_Get", "/jobs/{jobId}", ["jobId"], false),
  makeTool("job_update", "PUT", "Job_Update", "/jobs/{jobId}", ["jobId"], true),
  makeTool("job_patch", "PATCH", "Job_Patch", "/jobs/{jobId}", ["jobId"], true),
  makeTool("job_delete", "DELETE", "Job_Delete", "/jobs/{jobId}", ["jobId"], false),
  makeTool("task_add_collection", "POST", "Task_AddCollection", "/jobs/{jobId}/addtaskcollection", ["jobId"], true),
  makeTool("job_disable", "POST", "Job_Disable", "/jobs/{jobId}/disable", ["jobId"], true),
  makeTool("job_enable", "POST", "Job_Enable", "/jobs/{jobId}/enable", ["jobId"], false),
  makeTool(
    "job_list_preparation_and_release_task_status",
    "GET",
    "Job_ListPreparationAndReleaseTaskStatus",
    "/jobs/{jobId}/jobpreparationandreleasetaskstatus",
    ["jobId"],
    false
  ),
  makeTool("job_get_task_counts", "GET", "Job_GetTaskCounts", "/jobs/{jobId}/taskcounts", ["jobId"], false),
  makeTool("task_list", "GET", "Task_List", "/jobs/{jobId}/tasks", ["jobId"], false),
  makeTool("task_add", "POST", "Task_Add", "/jobs/{jobId}/tasks", ["jobId"], true),
  makeTool("task_get", "GET", "Task_Get", "/jobs/{jobId}/tasks/{taskId}", ["jobId", "taskId"], false),
  makeTool("task_update", "PUT", "Task_Update", "/jobs/{jobId}/tasks/{taskId}", ["jobId", "taskId"], true),
  makeTool("task_delete", "DELETE", "Task_Delete", "/jobs/{jobId}/tasks/{taskId}", ["jobId", "taskId"], false),
  makeTool("file_list_from_task", "GET", "File_ListFromTask", "/jobs/{jobId}/tasks/{taskId}/files", ["jobId", "taskId"], false),
  makeTool(
    "file_get_from_task",
    "GET",
    "File_GetFromTask",
    "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    ["jobId", "taskId", "filePath"],
    false
  ),
  makeTool(
    "file_delete_from_task",
    "DELETE",
    "File_DeleteFromTask",
    "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    ["jobId", "taskId", "filePath"],
    false
  ),
  makeTool(
    "file_get_properties_from_task",
    "HEAD",
    "File_GetPropertiesFromTask",
    "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    ["jobId", "taskId", "filePath"],
    false
  ),
  makeTool("task_reactivate", "POST", "Task_Reactivate", "/jobs/{jobId}/tasks/{taskId}/reactivate", ["jobId", "taskId"], false),
  makeTool("task_list_subtasks", "GET", "Task_ListSubtasks", "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", ["jobId", "taskId"], false),
  makeTool("task_terminate", "POST", "Task_Terminate", "/jobs/{jobId}/tasks/{taskId}/terminate", ["jobId", "taskId"], false),
  makeTool("job_terminate", "POST", "Job_Terminate", "/jobs/{jobId}/terminate", ["jobId"], true),
  makeTool("job_schedule_list", "GET", "JobSchedule_List", "/jobschedules", [], false),
  makeTool("job_schedule_add", "POST", "JobSchedule_Add", "/jobschedules", [], true),
  makeTool("job_schedule_get", "GET", "JobSchedule_Get", "/jobschedules/{jobScheduleId}", ["jobScheduleId"], false),
  makeTool("job_schedule_update", "PUT", "JobSchedule_Update", "/jobschedules/{jobScheduleId}", ["jobScheduleId"], true),
  makeTool("job_schedule_patch", "PATCH", "JobSchedule_Patch", "/jobschedules/{jobScheduleId}", ["jobScheduleId"], true),
  makeTool("job_schedule_delete", "DELETE", "JobSchedule_Delete", "/jobschedules/{jobScheduleId}", ["jobScheduleId"], false),
  makeTool("job_schedule_exists", "HEAD", "JobSchedule_Exists", "/jobschedules/{jobScheduleId}", ["jobScheduleId"], false),
  makeTool("job_schedule_disable", "POST", "JobSchedule_Disable", "/jobschedules/{jobScheduleId}/disable", ["jobScheduleId"], false),
  makeTool("job_schedule_enable", "POST", "JobSchedule_Enable", "/jobschedules/{jobScheduleId}/enable", ["jobScheduleId"], false),
  makeTool("job_list_from_job_schedule", "GET", "Job_ListFromJobSchedule", "/jobschedules/{jobScheduleId}/jobs", ["jobScheduleId"], false),
  makeTool("job_schedule_terminate", "POST", "JobSchedule_Terminate", "/jobschedules/{jobScheduleId}/terminate", ["jobScheduleId"], false),
  makeTool("job_get_all_lifetime_statistics", "GET", "Job_GetAllLifetimeStatistics", "/lifetimejobstats", [], false),
  makeTool("pool_get_all_lifetime_statistics", "GET", "Pool_GetAllLifetimeStatistics", "/lifetimepoolstats", [], false),
  makeTool("account_list_node_agent_skus", "GET", "Account_ListNodeAgentSkus", "/nodeagentskus", [], false),
  makeTool("account_list_pool_node_counts", "GET", "Account_ListPoolNodeCounts", "/nodecounts", [], false),
  makeTool("pool_list", "GET", "Pool_List", "/pools", [], false),
  makeTool("pool_add", "POST", "Pool_Add", "/pools", [], true),
  makeTool("pool_get", "GET", "Pool_Get", "/pools/{poolId}", ["poolId"], false),
  makeTool("pool_patch", "PATCH", "Pool_Patch", "/pools/{poolId}", ["poolId"], true),
  makeTool("pool_delete", "DELETE", "Pool_Delete", "/pools/{poolId}", ["poolId"], false),
  makeTool("pool_exists", "HEAD", "Pool_Exists", "/pools/{poolId}", ["poolId"], false),
  makeTool("pool_disable_auto_scale", "POST", "Pool_DisableAutoScale", "/pools/{poolId}/disableautoscale", ["poolId"], false),
  makeTool("pool_enable_auto_scale", "POST", "Pool_EnableAutoScale", "/pools/{poolId}/enableautoscale", ["poolId"], true),
  makeTool("pool_evaluate_auto_scale", "POST", "Pool_EvaluateAutoScale", "/pools/{poolId}/evaluateautoscale", ["poolId"], true),
  makeTool("compute_node_list", "GET", "ComputeNode_List", "/pools/{poolId}/nodes", ["poolId"], false),
  makeTool("compute_node_get", "GET", "ComputeNode_Get", "/pools/{poolId}/nodes/{nodeId}", ["poolId", "nodeId"], false),
  makeTool(
    "compute_node_disable_scheduling",
    "POST",
    "ComputeNode_DisableScheduling",
    "/pools/{poolId}/nodes/{nodeId}/disablescheduling",
    ["poolId", "nodeId"],
    true
  ),
  makeTool(
    "compute_node_enable_scheduling",
    "POST",
    "ComputeNode_EnableScheduling",
    "/pools/{poolId}/nodes/{nodeId}/enablescheduling",
    ["poolId", "nodeId"],
    false
  ),
  makeTool("file_list_from_compute_node", "GET", "File_ListFromComputeNode", "/pools/{poolId}/nodes/{nodeId}/files", ["poolId", "nodeId"], false),
  makeTool(
    "file_get_from_compute_node",
    "GET",
    "File_GetFromComputeNode",
    "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    ["poolId", "nodeId", "filePath"],
    false
  ),
  makeTool(
    "file_delete_from_compute_node",
    "DELETE",
    "File_DeleteFromComputeNode",
    "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    ["poolId", "nodeId", "filePath"],
    false
  ),
  makeTool(
    "file_get_properties_from_compute_node",
    "HEAD",
    "File_GetPropertiesFromComputeNode",
    "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    ["poolId", "nodeId", "filePath"],
    false
  ),
  makeTool(
    "compute_node_get_remote_desktop",
    "GET",
    "ComputeNode_GetRemoteDesktop",
    "/pools/{poolId}/nodes/{nodeId}/rdp",
    ["poolId", "nodeId"],
    false
  ),
  makeTool("compute_node_reboot", "POST", "ComputeNode_Reboot", "/pools/{poolId}/nodes/{nodeId}/reboot", ["poolId", "nodeId"], true),
  makeTool("compute_node_reimage", "POST", "ComputeNode_Reimage", "/pools/{poolId}/nodes/{nodeId}/reimage", ["poolId", "nodeId"], true),
  makeTool(
    "compute_node_get_remote_login_settings",
    "GET",
    "ComputeNode_GetRemoteLoginSettings",
    "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings",
    ["poolId", "nodeId"],
    false
  ),
  makeTool(
    "compute_node_upload_batch_service_logs",
    "POST",
    "ComputeNode_UploadBatchServiceLogs",
    "/pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs",
    ["poolId", "nodeId"],
    true
  ),
  makeTool("compute_node_add_user", "POST", "ComputeNode_AddUser", "/pools/{poolId}/nodes/{nodeId}/users", ["poolId", "nodeId"], true),
  makeTool(
    "compute_node_update_user",
    "PUT",
    "ComputeNode_UpdateUser",
    "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    ["poolId", "nodeId", "userName"],
    true
  ),
  makeTool(
    "compute_node_delete_user",
    "DELETE",
    "ComputeNode_DeleteUser",
    "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    ["poolId", "nodeId", "userName"],
    false
  ),
  makeTool("pool_remove_nodes", "POST", "Pool_RemoveNodes", "/pools/{poolId}/removenodes", ["poolId"], true),
  makeTool("pool_resize", "POST", "Pool_Resize", "/pools/{poolId}/resize", ["poolId"], true),
  makeTool("pool_stop_resize", "POST", "Pool_StopResize", "/pools/{poolId}/stopresize", ["poolId"], false),
  makeTool("pool_update_properties", "POST", "Pool_UpdateProperties", "/pools/{poolId}/updateproperties", ["poolId"], true),
  makeTool("pool_upgrade_os", "POST", "Pool_UpgradeOS", "/pools/{poolId}/upgradeos", ["poolId"], true),
  makeTool("pool_list_usage_metrics", "GET", "Pool_ListUsageMetrics", "/poolusagemetrics", [], false),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown, ctx: McpToolContext): Promise<ApiResponse<unknown>> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, ctx);
}

export { ApiError };
