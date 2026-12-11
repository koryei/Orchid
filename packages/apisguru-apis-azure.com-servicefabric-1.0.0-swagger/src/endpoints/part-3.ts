import type { EndpointRow } from "./types";

/** Partition, replica and service operations of the Service Fabric API. */
export const PART_3: readonly EndpointRow[] = [
  { method: "GET", path: "/Partitions/{partitionId}/$/GetHealth", operationId: "PartitionHealths_Get" },
  { method: "GET", path: "/Partitions/{partitionId}/$/GetLoadInformation", operationId: "PartitionLoadInformations_Get" },
  { method: "GET", path: "/Partitions/{partitionId}/$/GetReplicas", operationId: "Replicas_List" },
  { method: "GET", path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}", operationId: "Replicas_Get" },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth",
    operationId: "ReplicaHealths_Get",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetLoadInformation",
    operationId: "ReplicaLoadInformations_Get",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/ReportHealth",
    operationId: "ReplicaHealths_Send",
  },
  { method: "POST", path: "/Partitions/{partitionId}/$/Recover", operationId: "Partitions_Repair" },
  { method: "POST", path: "/Partitions/{partitionId}/$/ReportHealth", operationId: "PartitionHealths_Send" },
  { method: "POST", path: "/Partitions/{partitionId}/$/ResetLoad", operationId: "PartitionLoads_Reset" },
  { method: "POST", path: "/Services/{serviceName}/$/Delete", operationId: "Services_Remove" },
  { method: "GET", path: "/Services/{serviceName}/$/GetDescription", operationId: "ServiceDescriptions_Get" },
  { method: "GET", path: "/Services/{serviceName}/$/GetHealth", operationId: "ServiceHealths_Get" },
  { method: "GET", path: "/Services/{serviceName}/$/GetPartitions", operationId: "Partitions_List" },
  { method: "POST", path: "/Services/{serviceName}/$/GetPartitions/$/Recover", operationId: "PartitionLists_Repair" },
  { method: "GET", path: "/Services/{serviceName}/$/GetPartitions/{partitionId}", operationId: "Partitions_Get" },
  { method: "POST", path: "/Services/{serviceName}/$/ReportHealth", operationId: "ServiceHealths_Send" },
  { method: "GET", path: "/Services/{serviceName}/$/ResolvePartition", operationId: "Services_Resolve" },
  { method: "POST", path: "/Services/{serviceName}/$/Update", operationId: "Services_Update" },
];
