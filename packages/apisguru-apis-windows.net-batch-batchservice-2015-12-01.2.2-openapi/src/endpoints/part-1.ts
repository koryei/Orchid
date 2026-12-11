import type { EndpointSpec } from "./types";

/** Operations 1-15 of the Azure Batch service OpenAPI document. */
export const ENDPOINTS_1: readonly EndpointSpec[] = [
  { method: "GET", path: "/applications", operationId: "Application_List" },
  { method: "GET", path: "/applications/{applicationId}", operationId: "Application_Get" },
  { method: "GET", path: "/certificates", operationId: "Certificate_List" },
  { method: "POST", path: "/certificates", operationId: "Certificate_Add" },
  { method: "DELETE", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", operationId: "Certificate_Delete" },
  { method: "GET", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", operationId: "Certificate_Get" },
  { method: "POST", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete", operationId: "Certificate_CancelDeletion" },
  { method: "GET", path: "/jobs", operationId: "Job_List" },
  { method: "POST", path: "/jobs", operationId: "Job_Add" },
  { method: "DELETE", path: "/jobs/{jobId}", operationId: "Job_Delete" },
  { method: "GET", path: "/jobs/{jobId}", operationId: "Job_Get" },
  { method: "PATCH", path: "/jobs/{jobId}", operationId: "Job_Patch" },
  { method: "PUT", path: "/jobs/{jobId}", operationId: "Job_Update" },
  { method: "POST", path: "/jobs/{jobId}/disable", operationId: "Job_Disable" },
  { method: "POST", path: "/jobs/{jobId}/enable", operationId: "Job_Enable" }
];
