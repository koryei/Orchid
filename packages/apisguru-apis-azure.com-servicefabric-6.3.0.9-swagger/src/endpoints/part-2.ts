import type { EndpointRow } from "./types";

/** Operations 121-201 of the Service Fabric OpenAPI document. */
export const ENDPOINTS_PART_2: readonly EndpointRow[] = [
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}",
    operationId: "GetDeployedApplicationInfo",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages",
    operationId: "GetDeployedCodePackageInfoList",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/ContainerApi",
    operationId: "InvokeContainerApi",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/ContainerLogs",
    operationId: "GetContainerLogsDeployedOnNode",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/Restart",
    operationId: "RestartDeployedCodePackage",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetHealth",
    operationId: "GetDeployedApplicationHealth",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetHealth",
    operationId: "GetDeployedApplicationHealthUsingPolicy",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetReplicas",
    operationId: "GetDeployedServiceReplicaInfoList",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages",
    operationId: "GetDeployedServicePackageInfoList",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}",
    operationId: "GetDeployedServicePackageInfoListByName",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth",
    operationId: "GetDeployedServicePackageHealth",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth",
    operationId: "GetDeployedServicePackageHealthUsingPolicy",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/ReportHealth",
    operationId: "ReportDeployedServicePackageHealth",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServiceTypes",
    operationId: "GetDeployedServiceTypeInfoList",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServiceTypes/{serviceTypeName}",
    operationId: "GetDeployedServiceTypeInfoByName",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/ReportHealth",
    operationId: "ReportDeployedApplicationHealth",
  },
  { method: "GET", path: "/Nodes/{nodeName}/$/GetHealth", operationId: "GetNodeHealth" },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetHealth",
    operationId: "GetNodeHealthUsingPolicy",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetLoadInformation",
    operationId: "GetNodeLoadInfo",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas",
    operationId: "GetDeployedServiceReplicaDetailInfoByPartitionId",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/Delete",
    operationId: "RemoveReplica",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetDetail",
    operationId: "GetDeployedServiceReplicaDetailInfo",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/Restart",
    operationId: "RestartReplica",
  },
  { method: "POST", path: "/Nodes/{nodeName}/$/RemoveNodeState", operationId: "RemoveNodeState" },
  { method: "POST", path: "/Nodes/{nodeName}/$/ReportHealth", operationId: "ReportNodeHealth" },
  { method: "POST", path: "/Nodes/{nodeName}/$/Restart", operationId: "RestartNode" },
  { method: "GET", path: "/Partitions/{partitionId}", operationId: "GetPartitionInfo" },
  { method: "POST", path: "/Partitions/{partitionId}/$/Backup", operationId: "BackupPartition" },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/DisableBackup",
    operationId: "DisablePartitionBackup",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/EnableBackup",
    operationId: "EnablePartitionBackup",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetBackupConfigurationInfo",
    operationId: "GetPartitionBackupConfigurationInfo",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetBackupProgress",
    operationId: "GetPartitionBackupProgress",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetBackups",
    operationId: "GetPartitionBackupList",
  },
  { method: "GET", path: "/Partitions/{partitionId}/$/GetHealth", operationId: "GetPartitionHealth" },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/GetHealth",
    operationId: "GetPartitionHealthUsingPolicy",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetLoadInformation",
    operationId: "GetPartitionLoadInformation",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetReplicas",
    operationId: "GetReplicaInfoList",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}",
    operationId: "GetReplicaInfo",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth",
    operationId: "GetReplicaHealth",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth",
    operationId: "GetReplicaHealthUsingPolicy",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/ReportHealth",
    operationId: "ReportReplicaHealth",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetRestoreProgress",
    operationId: "GetPartitionRestoreProgress",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetServiceName",
    operationId: "GetServiceNameInfo",
  },
  { method: "POST", path: "/Partitions/{partitionId}/$/Recover", operationId: "RecoverPartition" },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/ReportHealth",
    operationId: "ReportPartitionHealth",
  },
  { method: "POST", path: "/Partitions/{partitionId}/$/ResetLoad", operationId: "ResetPartitionLoad" },
  { method: "POST", path: "/Partitions/{partitionId}/$/Restore", operationId: "RestorePartition" },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/ResumeBackup",
    operationId: "ResumePartitionBackup",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/SuspendBackup",
    operationId: "SuspendPartitionBackup",
  },
  {
    method: "DELETE",
    path: "/Resources/Applications/{applicationResourceName}",
    operationId: "DeleteApplicationResource",
  },
  {
    method: "GET",
    path: "/Resources/Applications/{applicationResourceName}",
    operationId: "GetApplicationResource",
  },
  {
    method: "PUT",
    path: "/Resources/Applications/{applicationResourceName}",
    operationId: "CreateApplicationResource",
  },
  {
    method: "GET",
    path: "/Resources/Applications/{applicationResourceName}/Services",
    operationId: "GetServices",
  },
  {
    method: "GET",
    path: "/Resources/Applications/{applicationResourceName}/Services/{serviceResourceName}",
    operationId: "GetService",
  },
  {
    method: "GET",
    path: "/Resources/Applications/{applicationResourceName}/Services/{serviceResourceName}/Replicas/{replicaName}",
    operationId: "GetReplica",
  },
  {
    method: "GET",
    path: "/Resources/Applications/{applicationResourceName}/Services/{serviceResourceName}/replicas",
    operationId: "GetReplicas",
  },
  {
    method: "DELETE",
    path: "/Resources/Volumes/{volumeResourceName}",
    operationId: "DeleteVolumeResource",
  },
  {
    method: "GET",
    path: "/Resources/Volumes/{volumeResourceName}",
    operationId: "GetVolumeResource",
  },
  {
    method: "PUT",
    path: "/Resources/Volumes/{volumeResourceName}",
    operationId: "CreateVolumeResource",
  },
  {
    method: "POST",
    path: "/Services/$/{serviceId}/$/GetPartitions/$/Recover",
    operationId: "RecoverServicePartitions",
  },
  { method: "POST", path: "/Services/{serviceId}/$/Delete", operationId: "DeleteService" },
  {
    method: "POST",
    path: "/Services/{serviceId}/$/DisableBackup",
    operationId: "DisableServiceBackup",
  },
  { method: "POST", path: "/Services/{serviceId}/$/EnableBackup", operationId: "EnableServiceBackup" },
  {
    method: "GET",
    path: "/Services/{serviceId}/$/GetApplicationName",
    operationId: "GetApplicationNameInfo",
  },
  {
    method: "GET",
    path: "/Services/{serviceId}/$/GetBackupConfigurationInfo",
    operationId: "GetServiceBackupConfigurationInfo",
  },
  { method: "GET", path: "/Services/{serviceId}/$/GetBackups", operationId: "GetServiceBackupList" },
  {
    method: "GET",
    path: "/Services/{serviceId}/$/GetDescription",
    operationId: "GetServiceDescription",
  },
  { method: "GET", path: "/Services/{serviceId}/$/GetHealth", operationId: "GetServiceHealth" },
  {
    method: "POST",
    path: "/Services/{serviceId}/$/GetHealth",
    operationId: "GetServiceHealthUsingPolicy",
  },
  { method: "GET", path: "/Services/{serviceId}/$/GetPartitions", operationId: "GetPartitionInfoList" },
  { method: "POST", path: "/Services/{serviceId}/$/ReportHealth", operationId: "ReportServiceHealth" },
  {
    method: "GET",
    path: "/Services/{serviceId}/$/ResolvePartition",
    operationId: "ResolveService",
  },
  { method: "POST", path: "/Services/{serviceId}/$/ResumeBackup", operationId: "ResumeServiceBackup" },
  {
    method: "POST",
    path: "/Services/{serviceId}/$/SuspendBackup",
    operationId: "SuspendServiceBackup",
  },
  { method: "POST", path: "/Services/{serviceId}/$/Update", operationId: "UpdateService" },
  { method: "GET", path: "/Tools/Chaos", operationId: "GetChaos" },
  { method: "POST", path: "/Tools/Chaos/$/Start", operationId: "StartChaos" },
  { method: "POST", path: "/Tools/Chaos/$/Stop", operationId: "StopChaos" },
  { method: "GET", path: "/Tools/Chaos/Events", operationId: "GetChaosEvents" },
  { method: "GET", path: "/Tools/Chaos/Schedule", operationId: "GetChaosSchedule" },
  { method: "POST", path: "/Tools/Chaos/Schedule", operationId: "PostChaosSchedule" },
];
