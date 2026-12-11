import type { EndpointSpec } from "./types";

/** Operations 61-72 of the Azure Batch service OpenAPI document. */
export const ENDPOINTS_5: readonly EndpointSpec[] = [
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reimage", operationId: "ComputeNode_Reimage" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/users", operationId: "ComputeNode_AddUser" },
  { method: "DELETE", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", operationId: "ComputeNode_DeleteUser" },
  { method: "PUT", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", operationId: "ComputeNode_UpdateUser" },
  { method: "POST", path: "/pools/{poolId}/removenodes", operationId: "Pool_RemoveNodes" },
  { method: "POST", path: "/pools/{poolId}/resize", operationId: "Pool_Resize" },
  { method: "POST", path: "/pools/{poolId}/stopresize", operationId: "Pool_StopResize" },
  { method: "POST", path: "/pools/{poolId}/updateproperties", operationId: "Pool_UpdateProperties" },
  { method: "POST", path: "/pools/{poolId}/upgradeos", operationId: "Pool_UpgradeOS" },
  { method: "GET", path: "/poolusagemetrics", operationId: "Pool_ListPoolUsageMetrics" }
];
