import type { EndpointSpec } from "./types";

/** Operations 46-60 of the Azure Batch service OpenAPI document. */
export const ENDPOINTS_4: readonly EndpointSpec[] = [
  { method: "HEAD", path: "/pools/{poolId}", operationId: "Pool_Exists" },
  { method: "PATCH", path: "/pools/{poolId}", operationId: "Pool_Patch" },
  { method: "POST", path: "/pools/{poolId}/disableautoscale", operationId: "Pool_DisableAutoScale" },
  { method: "POST", path: "/pools/{poolId}/enableautoscale", operationId: "Pool_EnableAutoScale" },
  { method: "POST", path: "/pools/{poolId}/evaluateautoscale", operationId: "Pool_EvaluateAutoScale" },
  { method: "GET", path: "/pools/{poolId}/nodes", operationId: "ComputeNode_List" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}", operationId: "ComputeNode_Get" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/disablescheduling", operationId: "ComputeNode_DisableScheduling" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/enablescheduling", operationId: "ComputeNode_EnableScheduling" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files", operationId: "File_ListFromComputeNode" },
  { method: "DELETE", path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}", operationId: "File_DeleteFromComputeNode" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}", operationId: "File_GetFromComputeNode" },
  { method: "HEAD", path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}", operationId: "File_GetNodeFilePropertiesFromComputeNode" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/rdp", operationId: "ComputeNode_GetRemoteDesktop" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reboot", operationId: "ComputeNode_Reboot" }
];
