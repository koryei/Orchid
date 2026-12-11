import type { EndpointSpec } from "./types";

/** Operations 16-30 of the Azure Batch service OpenAPI document. */
export const ENDPOINTS_2: readonly EndpointSpec[] = [
  { method: "GET", path: "/jobs/{jobId}/jobpreparationandreleasetaskstatus", operationId: "Job_ListPreparationAndReleaseTaskStatus" },
  { method: "GET", path: "/jobs/{jobId}/tasks", operationId: "Task_List" },
  { method: "POST", path: "/jobs/{jobId}/tasks", operationId: "Task_Add" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Delete" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Get" },
  { method: "PUT", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Update" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files", operationId: "File_ListFromTask" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}", operationId: "File_DeleteFromTask" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}", operationId: "File_GetFromTask" },
  { method: "HEAD", path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}", operationId: "File_GetNodeFilePropertiesFromTask" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", operationId: "Task_ListSubtasks" },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/terminate", operationId: "Task_Terminate" },
  { method: "POST", path: "/jobs/{jobId}/terminate", operationId: "Job_Terminate" },
  { method: "GET", path: "/jobschedules", operationId: "JobSchedule_List" },
  { method: "POST", path: "/jobschedules", operationId: "JobSchedule_Add" }
];
