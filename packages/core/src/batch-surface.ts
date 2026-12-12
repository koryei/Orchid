/**
 * Typed method surface of the Azure Batch SDK.
 *
 * The methods are installed at runtime from the package operation table; this
 * interface is the compile-time contract, so it lives beside the transport in
 * `@factory/core` instead of being repeated by hand in the package.
 */
import type { BatchOptions, BatchResponse, RequestOptions } from "./batch-kit";

/** Typed method surface merged into the Batch client, one method per operation. */
export interface BatchMethods {
  applicationList(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  applicationGet(applicationId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  certificateList(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  certificateAdd(body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  certificateDelete(thumbprintAlgorithm: string, thumbprint: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  certificateGet(thumbprintAlgorithm: string, thumbprint: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  certificateCancelDeletion(thumbprintAlgorithm: string, thumbprint: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobList(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobAdd(body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobDelete(jobId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobGet(jobId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobPatch(jobId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobUpdate(jobId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskAddCollection(jobId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobDisable(jobId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobEnable(jobId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobListPreparationAndReleaseTaskStatus(jobId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobGetTaskCounts(jobId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskList(jobId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskAdd(jobId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskDelete(jobId: string, taskId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskGet(jobId: string, taskId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskUpdate(jobId: string, taskId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  fileListFromTask(jobId: string, taskId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  fileDeleteFromTask(jobId: string, taskId: string, filePath: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  fileGetFromTask(jobId: string, taskId: string, filePath: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  fileGetPropertiesFromTask(jobId: string, taskId: string, filePath: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskReactivate(jobId: string, taskId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskListSubtasks(jobId: string, taskId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  taskTerminate(jobId: string, taskId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobTerminate(jobId: string, body?: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleList(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleAdd(body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleDelete(jobScheduleId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleGet(jobScheduleId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleExists(jobScheduleId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobSchedulePatch(jobScheduleId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleUpdate(jobScheduleId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleDisable(jobScheduleId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleEnable(jobScheduleId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobListFromJobSchedule(jobScheduleId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobScheduleTerminate(jobScheduleId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  jobGetAllLifetimeStatistics(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolGetAllLifetimeStatistics(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  accountListPoolNodeCounts(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolList(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolAdd(body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolDelete(poolId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolGet(poolId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolExists(poolId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolPatch(poolId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolDisableAutoScale(poolId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolEnableAutoScale(poolId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolEvaluateAutoScale(poolId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeList(poolId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeGet(poolId: string, nodeId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeDisableScheduling(poolId: string, nodeId: string, body?: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeEnableScheduling(poolId: string, nodeId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  fileListFromComputeNode(poolId: string, nodeId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  fileDeleteFromComputeNode(poolId: string, nodeId: string, filePath: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  fileGetFromComputeNode(poolId: string, nodeId: string, filePath: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  fileGetPropertiesFromComputeNode(poolId: string, nodeId: string, filePath: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeGetRemoteDesktop(poolId: string, nodeId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeReboot(poolId: string, nodeId: string, body?: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeReimage(poolId: string, nodeId: string, body?: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeGetRemoteLoginSettings(poolId: string, nodeId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeUploadBatchServiceLogs(poolId: string, nodeId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeAddUser(poolId: string, nodeId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeDeleteUser(poolId: string, nodeId: string, userName: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  computeNodeUpdateUser(poolId: string, nodeId: string, userName: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolRemoveNodes(poolId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolResize(poolId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolStopResize(poolId: string, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolUpdateProperties(poolId: string, body: unknown, options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  poolListUsageMetrics(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
  accountListSupportedImages(options?: BatchOptions, request?: RequestOptions): Promise<BatchResponse<unknown>>;
}
