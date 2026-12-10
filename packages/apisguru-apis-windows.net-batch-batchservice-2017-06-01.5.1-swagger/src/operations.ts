/**
 * Generated operation table for the Azure Batch Service REST API
 * (`2017-06-01.5.1`). Every `(METHOD, path)` pair of the OpenAPI document is
 * listed exactly once so the SDK and the MCP server stay in lock-step.
 */

/** One OpenAPI operation exposed by this package. */
export interface Operation {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly summary: string;
  readonly pathParams: readonly string[];
  readonly hasBody: boolean;
}

interface OpDescriptor<
  Id extends string,
  M extends string,
  P extends string,
  PP extends readonly string[],
  B extends boolean,
> {
  readonly operationId: Id;
  readonly method: M;
  readonly path: P;
  readonly summary: string;
  readonly pathParams: PP;
  readonly hasBody: B;
}

function OP<
  const Id extends string,
  const M extends string,
  const P extends string,
  const PP extends readonly string[] = readonly [],
  const B extends boolean = false,
>(
  operationId: Id,
  method: M,
  path: P,
  summary: string,
  pathParams?: PP,
  hasBody?: B
): OpDescriptor<Id, M, P, PP, B> {
  return {
    operationId,
    method,
    path,
    summary,
    pathParams: (pathParams ?? []) as PP,
    hasBody: (hasBody ?? false) as B,
  };
}

/** All operations of the Batch Service document. */
export const OPERATIONS = [
  OP("Application_List", "GET", "/applications", "Lists the applications available in the account."),
  OP("Application_Get", "GET", "/applications/{applicationId}", "Gets one application.", ["applicationId"]),
  OP("Certificate_List", "GET", "/certificates", "Lists certificates added to the account."),
  OP("Certificate_Add", "POST", "/certificates", "Adds a certificate to the account.", [], true),
  OP(
    "Certificate_Delete",
    "DELETE",
    "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    "Deletes a certificate from the account.",
    ["thumbprintAlgorithm", "thumbprint"]
  ),
  OP(
    "Certificate_Get",
    "GET",
    "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    "Gets information about a certificate.",
    ["thumbprintAlgorithm", "thumbprint"]
  ),
  OP(
    "Certificate_CancelDeletion",
    "POST",
    "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete",
    "Cancels a failed certificate deletion.",
    ["thumbprintAlgorithm", "thumbprint"]
  ),
  OP("Job_List", "GET", "/jobs", "Lists all jobs in the account."),
  OP("Job_Add", "POST", "/jobs", "Adds a job to the account.", [], true),
  OP("Job_Delete", "DELETE", "/jobs/{jobId}", "Deletes a job.", ["jobId"]),
  OP("Job_Get", "GET", "/jobs/{jobId}", "Gets information about a job.", ["jobId"]),
  OP("Job_Patch", "PATCH", "/jobs/{jobId}", "Partially updates a job.", ["jobId"], true),
  OP("Job_Update", "PUT", "/jobs/{jobId}", "Fully updates a job.", ["jobId"], true),
  OP("Task_AddCollection", "POST", "/jobs/{jobId}/addtaskcollection", "Adds a collection of tasks.", ["jobId"], true),
  OP("Job_Disable", "POST", "/jobs/{jobId}/disable", "Disables a job.", ["jobId"], true),
  OP("Job_Enable", "POST", "/jobs/{jobId}/enable", "Enables a job.", ["jobId"]),
  OP(
    "Job_ListPreparationAndReleaseTaskStatus",
    "GET",
    "/jobs/{jobId}/jobpreparationandreleasetaskstatus",
    "Lists job preparation and release task status.",
    ["jobId"]
  ),
  OP("Job_GetTaskCounts", "GET", "/jobs/{jobId}/taskcounts", "Gets task counts for a job.", ["jobId"]),
  OP("Task_List", "GET", "/jobs/{jobId}/tasks", "Lists tasks of a job.", ["jobId"]),
  OP("Task_Add", "POST", "/jobs/{jobId}/tasks", "Adds a task to a job.", ["jobId"], true),
  OP("Task_Delete", "DELETE", "/jobs/{jobId}/tasks/{taskId}", "Deletes a task.", ["jobId", "taskId"]),
  OP("Task_Get", "GET", "/jobs/{jobId}/tasks/{taskId}", "Gets information about a task.", ["jobId", "taskId"]),
  OP("Task_Update", "PUT", "/jobs/{jobId}/tasks/{taskId}", "Updates a task.", ["jobId", "taskId"], true),
  OP("File_ListFromTask", "GET", "/jobs/{jobId}/tasks/{taskId}/files", "Lists files of a task.", ["jobId", "taskId"]),
  OP(
    "File_DeleteFromTask",
    "DELETE",
    "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    "Deletes a task file.",
    ["jobId", "taskId", "filePath"]
  ),
  OP(
    "File_GetFromTask",
    "GET",
    "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    "Gets the content of a task file.",
    ["jobId", "taskId", "filePath"]
  ),
  OP(
    "File_GetPropertiesFromTask",
    "HEAD",
    "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    "Gets the properties of a task file.",
    ["jobId", "taskId", "filePath"]
  ),
  OP("Task_Reactivate", "POST", "/jobs/{jobId}/tasks/{taskId}/reactivate", "Reactivates a task.", ["jobId", "taskId"]),
  OP("Task_ListSubtasks", "GET", "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", "Lists subtasks.", ["jobId", "taskId"]),
  OP("Task_Terminate", "POST", "/jobs/{jobId}/tasks/{taskId}/terminate", "Terminates a task.", ["jobId", "taskId"]),
  OP("Job_Terminate", "POST", "/jobs/{jobId}/terminate", "Terminates a job.", ["jobId"], true),
  OP("JobSchedule_List", "GET", "/jobschedules", "Lists job schedules."),
  OP("JobSchedule_Add", "POST", "/jobschedules", "Adds a job schedule.", [], true),
  OP("JobSchedule_Delete", "DELETE", "/jobschedules/{jobScheduleId}", "Deletes a job schedule.", ["jobScheduleId"]),
  OP("JobSchedule_Get", "GET", "/jobschedules/{jobScheduleId}", "Gets a job schedule.", ["jobScheduleId"]),
  OP("JobSchedule_Exists", "HEAD", "/jobschedules/{jobScheduleId}", "Checks a job schedule exists.", ["jobScheduleId"]),
  OP("JobSchedule_Patch", "PATCH", "/jobschedules/{jobScheduleId}", "Partially updates a schedule.", ["jobScheduleId"], true),
  OP("JobSchedule_Update", "PUT", "/jobschedules/{jobScheduleId}", "Fully updates a schedule.", ["jobScheduleId"], true),
  OP("JobSchedule_Disable", "POST", "/jobschedules/{jobScheduleId}/disable", "Disables a schedule.", ["jobScheduleId"]),
  OP("JobSchedule_Enable", "POST", "/jobschedules/{jobScheduleId}/enable", "Enables a schedule.", ["jobScheduleId"]),
  OP("Job_ListFromJobSchedule", "GET", "/jobschedules/{jobScheduleId}/jobs", "Lists jobs of a schedule.", ["jobScheduleId"]),
  OP("JobSchedule_Terminate", "POST", "/jobschedules/{jobScheduleId}/terminate", "Terminates a schedule.", ["jobScheduleId"]),
  OP("Job_GetAllLifetimeStatistics", "GET", "/lifetimejobstats", "Gets lifetime job statistics."),
  OP("Pool_GetAllLifetimeStatistics", "GET", "/lifetimepoolstats", "Gets lifetime pool statistics."),
  OP("Account_ListNodeAgentSkus", "GET", "/nodeagentskus", "Lists supported node agent SKUs."),
  OP("Pool_List", "GET", "/pools", "Lists all pools."),
  OP("Pool_Add", "POST", "/pools", "Adds a pool.", [], true),
  OP("Pool_Delete", "DELETE", "/pools/{poolId}", "Deletes a pool.", ["poolId"]),
  OP("Pool_Get", "GET", "/pools/{poolId}", "Gets information about a pool.", ["poolId"]),
  OP("Pool_Exists", "HEAD", "/pools/{poolId}", "Gets basic properties of a pool.", ["poolId"]),
  OP("Pool_Patch", "PATCH", "/pools/{poolId}", "Partially updates a pool.", ["poolId"], true),
  OP("Pool_DisableAutoScale", "POST", "/pools/{poolId}/disableautoscale", "Disables pool autoscaling.", ["poolId"]),
  OP("Pool_EnableAutoScale", "POST", "/pools/{poolId}/enableautoscale", "Enables pool autoscaling.", ["poolId"], true),
  OP("Pool_EvaluateAutoScale", "POST", "/pools/{poolId}/evaluateautoscale", "Evaluates an autoscale formula.", ["poolId"], true),
  OP("ComputeNode_List", "GET", "/pools/{poolId}/nodes", "Lists compute nodes in a pool.", ["poolId"]),
  OP("ComputeNode_Get", "GET", "/pools/{poolId}/nodes/{nodeId}", "Gets a compute node.", ["poolId", "nodeId"]),
  OP(
    "ComputeNode_DisableScheduling",
    "POST",
    "/pools/{poolId}/nodes/{nodeId}/disablescheduling",
    "Disables task scheduling on a node.",
    ["poolId", "nodeId"],
    true
  ),
  OP(
    "ComputeNode_EnableScheduling",
    "POST",
    "/pools/{poolId}/nodes/{nodeId}/enablescheduling",
    "Enables task scheduling on a node.",
    ["poolId", "nodeId"]
  ),
  OP("File_ListFromComputeNode", "GET", "/pools/{poolId}/nodes/{nodeId}/files", "Lists files on a node.", ["poolId", "nodeId"]),
  OP(
    "File_DeleteFromComputeNode",
    "DELETE",
    "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    "Deletes a file from a node.",
    ["poolId", "nodeId", "filePath"]
  ),
  OP(
    "File_GetFromComputeNode",
    "GET",
    "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    "Gets node file content.",
    ["poolId", "nodeId", "filePath"]
  ),
  OP(
    "File_GetPropertiesFromComputeNode",
    "HEAD",
    "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    "Gets node file properties.",
    ["poolId", "nodeId", "filePath"]
  ),
  OP("ComputeNode_GetRemoteDesktop", "GET", "/pools/{poolId}/nodes/{nodeId}/rdp", "Gets the RDP file.", ["poolId", "nodeId"]),
  OP("ComputeNode_Reboot", "POST", "/pools/{poolId}/nodes/{nodeId}/reboot", "Restarts a compute node.", ["poolId", "nodeId"], true),
  OP("ComputeNode_Reimage", "POST", "/pools/{poolId}/nodes/{nodeId}/reimage", "Reinstalls a node OS.", ["poolId", "nodeId"], true),
  OP(
    "ComputeNode_GetRemoteLoginSettings",
    "GET",
    "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings",
    "Gets remote login settings.",
    ["poolId", "nodeId"]
  ),
  OP("ComputeNode_AddUser", "POST", "/pools/{poolId}/nodes/{nodeId}/users", "Adds a user account.", ["poolId", "nodeId"], true),
  OP(
    "ComputeNode_DeleteUser",
    "DELETE",
    "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    "Deletes a user account.",
    ["poolId", "nodeId", "userName"]
  ),
  OP(
    "ComputeNode_UpdateUser",
    "PUT",
    "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    "Updates a user account.",
    ["poolId", "nodeId", "userName"],
    true
  ),
  OP("Pool_RemoveNodes", "POST", "/pools/{poolId}/removenodes", "Removes nodes from a pool.", ["poolId"], true),
  OP("Pool_Resize", "POST", "/pools/{poolId}/resize", "Resizes a pool.", ["poolId"], true),
  OP("Pool_StopResize", "POST", "/pools/{poolId}/stopresize", "Stops a pool resize.", ["poolId"]),
  OP("Pool_UpdateProperties", "POST", "/pools/{poolId}/updateproperties", "Updates pool properties.", ["poolId"], true),
  OP("Pool_UpgradeOS", "POST", "/pools/{poolId}/upgradeos", "Upgrades the pool OS.", ["poolId"], true),
  OP("Pool_ListUsageMetrics", "GET", "/poolusagemetrics", "Lists pool usage metrics."),
] satisfies readonly Operation[];
