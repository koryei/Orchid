import type { EndpointSpec } from "./types";

/** Operations 31-45 of the Azure Batch service OpenAPI document. */
export const ENDPOINTS_3: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Delete" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Get" },
  { method: "HEAD", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Exists" },
  { method: "PATCH", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Patch" },
  { method: "PUT", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Update" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/disable", operationId: "JobSchedule_Disable" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/enable", operationId: "JobSchedule_Enable" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}/jobs", operationId: "Job_ListFromJobSchedule" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/terminate", operationId: "JobSchedule_Terminate" },
  { method: "GET", path: "/lifetimejobstats", operationId: "Job_GetAllJobsLifetimeStatistics" },
  { method: "GET", path: "/lifetimepoolstats", operationId: "Pool_GetAllPoolsLifetimeStatistics" },
  { method: "GET", path: "/pools", operationId: "Pool_List" },
  { method: "POST", path: "/pools", operationId: "Pool_Add" },
  { method: "DELETE", path: "/pools/{poolId}", operationId: "Pool_Delete" },
  { method: "GET", path: "/pools/{poolId}", operationId: "Pool_Get" }
];
