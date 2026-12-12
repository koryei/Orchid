/**
 * Typed method surface of the Service Fabric Mesh SDK.
 *
 * The runtime installs every method from the operation table; this interface
 * gives each one its exact parameter list and return type so callers get full
 * editor and compiler support without any per-operation runtime code.
 */
import type {
  ApplicationResourceDescription,
  ApplicationResourceDescriptionList,
  ContainerLogs,
  GatewayResourceDescription,
  GatewayResourceDescriptionList,
  NetworkResourceDescription,
  NetworkResourceDescriptionList,
  OperationListResult,
  RequestOptions,
  SecretResourceDescription,
  SecretResourceDescriptionList,
  SecretValue,
  SecretValueResourceDescription,
  SecretValueResourceDescriptionList,
  ServiceReplicaDescription,
  ServiceReplicaDescriptionList,
  ServiceResourceDescription,
  ServiceResourceDescriptionList,
  VolumeResourceDescription,
  VolumeResourceDescriptionList,
} from "./types";

/** Every operation method of the client, in OpenAPI order. */
export interface MeshOperations {
  /** `GET /providers/Microsoft.ServiceFabricMesh/operations` - lists all available operations. */
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications`. */
  applicationListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<ApplicationResourceDescriptionList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/gateways`. */
  gatewayListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<GatewayResourceDescriptionList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks`. */
  networkListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<NetworkResourceDescriptionList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/secrets`. */
  secretListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<SecretResourceDescriptionList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  volumeListBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<VolumeResourceDescriptionList>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications`. */
  applicationListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ApplicationResourceDescriptionList>;
  /** `DELETE .../applications/{applicationResourceName}`. */
  applicationDelete(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../applications/{applicationResourceName}`. */
  applicationGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options?: RequestOptions
  ): Promise<ApplicationResourceDescription>;
  /** `PUT .../applications/{applicationResourceName}`. */
  applicationCreate(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    body: ApplicationResourceDescription,
    options?: RequestOptions
  ): Promise<ApplicationResourceDescription>;
  /** `GET .../applications/{applicationResourceName}/services`. */
  serviceList(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    options?: RequestOptions
  ): Promise<ServiceResourceDescriptionList>;
  /** `GET .../services/{serviceResourceName}`. */
  serviceGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    options?: RequestOptions
  ): Promise<ServiceResourceDescription>;
  /** `GET .../services/{serviceResourceName}/replicas`. */
  serviceReplicaList(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    options?: RequestOptions
  ): Promise<ServiceReplicaDescriptionList>;
  /** `GET .../replicas/{replicaName}`. */
  serviceReplicaGet(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    replicaName: string,
    options?: RequestOptions
  ): Promise<ServiceReplicaDescription>;
  /** `GET .../codePackages/{codePackageName}/logs` - gets the logs from the container. */
  codePackageGetContainerLogs(
    subscriptionId: string,
    resourceGroupName: string,
    applicationResourceName: string,
    serviceResourceName: string,
    replicaName: string,
    codePackageName: string,
    tail?: number,
    options?: RequestOptions
  ): Promise<ContainerLogs>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/gateways`. */
  gatewayListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<GatewayResourceDescriptionList>;
  /** `DELETE .../gateways/{gatewayResourceName}`. */
  gatewayDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../gateways/{gatewayResourceName}`. */
  gatewayGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    options?: RequestOptions
  ): Promise<GatewayResourceDescription>;
  /** `PUT .../gateways/{gatewayResourceName}`. */
  gatewayCreate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayResourceName: string,
    body: GatewayResourceDescription,
    options?: RequestOptions
  ): Promise<GatewayResourceDescription>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks`. */
  networkListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<NetworkResourceDescriptionList>;
  /** `DELETE .../networks/{networkResourceName}`. */
  networkDelete(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../networks/{networkResourceName}`. */
  networkGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    options?: RequestOptions
  ): Promise<NetworkResourceDescription>;
  /** `PUT .../networks/{networkResourceName}`. */
  networkCreate(
    subscriptionId: string,
    resourceGroupName: string,
    networkResourceName: string,
    body: NetworkResourceDescription,
    options?: RequestOptions
  ): Promise<NetworkResourceDescription>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/secrets`. */
  secretListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<SecretResourceDescriptionList>;
  /** `DELETE .../secrets/{secretResourceName}`. */
  secretDelete(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../secrets/{secretResourceName}`. */
  secretGet(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options?: RequestOptions
  ): Promise<SecretResourceDescription>;
  /** `PUT .../secrets/{secretResourceName}`. */
  secretCreate(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    body: SecretResourceDescription,
    options?: RequestOptions
  ): Promise<SecretResourceDescription>;
  /** `GET .../secrets/{secretResourceName}/values`. */
  secretValueList(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    options?: RequestOptions
  ): Promise<SecretValueResourceDescriptionList>;
  /** `DELETE .../values/{secretValueResourceName}`. */
  secretValueDelete(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../values/{secretValueResourceName}`. */
  secretValueGet(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options?: RequestOptions
  ): Promise<SecretValueResourceDescription>;
  /** `PUT .../values/{secretValueResourceName}`. */
  secretValueCreate(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    body: SecretValueResourceDescription,
    options?: RequestOptions
  ): Promise<SecretValueResourceDescription>;
  /** `POST .../values/{secretValueResourceName}/list_value` - lists the decrypted value. */
  secretValueListValue(
    subscriptionId: string,
    resourceGroupName: string,
    secretResourceName: string,
    secretValueResourceName: string,
    options?: RequestOptions
  ): Promise<SecretValue>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes`. */
  volumeListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<VolumeResourceDescriptionList>;
  /** `DELETE .../volumes/{volumeResourceName}`. */
  volumeDelete(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../volumes/{volumeResourceName}`. */
  volumeGet(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    options?: RequestOptions
  ): Promise<VolumeResourceDescription>;
  /** `PUT .../volumes/{volumeResourceName}`. */
  volumeCreate(
    subscriptionId: string,
    resourceGroupName: string,
    volumeResourceName: string,
    body: VolumeResourceDescription,
    options?: RequestOptions
  ): Promise<VolumeResourceDescription>;
}
