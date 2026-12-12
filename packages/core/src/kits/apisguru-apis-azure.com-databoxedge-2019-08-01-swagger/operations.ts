/**
 * Typed method surface of {@link OrchidClient}: one method per OpenAPI
 * operation, installed at runtime from the route table and declared here so
 * editors and `tsc --noEmit` see the exact parameter and return types.
 */
import type {
  ContainerParams,
  DeviceParams,
  ExpandListOptions,
  FilterListOptions,
  NamedDeviceParams,
  RequestOptions,
  ResourceGroupParams,
  StorageAccountParams,
  SubscriptionParams,
} from "./params";
import type {
  Alert,
  BandwidthSchedule,
  Container,
  DataBoxEdgeDevice,
  DataBoxEdgeDeviceExtendedInfo,
  DataBoxEdgeDevicePatch,
  Job,
  ListResult,
  NetworkSettings,
  Node,
  Operation,
  Order,
  Role,
  SecuritySettings,
  Share,
  SkuInformation,
  StorageAccount,
  StorageAccountCredential,
  Trigger,
  UpdateSummary,
  UploadCertificateRequest,
  UploadCertificateResponse,
  User,
} from "./types";

/** Every operation of the SDK, generated from the route table. */
export interface OrchidOperations {
  /** `GET /providers/Microsoft.DataBoxEdge/operations` (Operations_List). */
  operationsList(options?: RequestOptions): Promise<ListResult<Operation>>;
  /** `GET /subscriptions/{subscriptionId}/providers/.../dataBoxEdgeDevices` (Devices_ListBySubscription). */
  devicesListBySubscription(
    params?: SubscriptionParams & ExpandListOptions
  ): Promise<ListResult<DataBoxEdgeDevice>>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/skus` (Skus_List). */
  skusList(params?: SubscriptionParams & FilterListOptions): Promise<ListResult<SkuInformation>>;
  /** `GET .../dataBoxEdgeDevices` (Devices_ListByResourceGroup). */
  devicesListByResourceGroup(
    params?: ResourceGroupParams & ExpandListOptions
  ): Promise<ListResult<DataBoxEdgeDevice>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}` (Devices_Delete). */
  devicesDelete(params: DeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}` (Devices_Get). */
  devicesGet(params: DeviceParams): Promise<DataBoxEdgeDevice>;
  /** `PATCH .../dataBoxEdgeDevices/{deviceName}` (Devices_Update). */
  devicesUpdate(params: DeviceParams & { body: DataBoxEdgeDevicePatch }): Promise<DataBoxEdgeDevice>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}` (Devices_CreateOrUpdate). */
  devicesCreateOrUpdate(params: DeviceParams & { body: DataBoxEdgeDevice }): Promise<DataBoxEdgeDevice>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/alerts` (Alerts_ListByDataBoxEdgeDevice). */
  alertsListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Alert>>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/alerts/{name}` (Alerts_Get). */
  alertsGet(params: NamedDeviceParams): Promise<Alert>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules` (BandwidthSchedules_ListByDataBoxEdgeDevice). */
  bandwidthSchedulesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<BandwidthSchedule>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_Delete). */
  bandwidthSchedulesDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_Get). */
  bandwidthSchedulesGet(params: NamedDeviceParams): Promise<BandwidthSchedule>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_CreateOrUpdate). */
  bandwidthSchedulesCreateOrUpdate(
    params: NamedDeviceParams & { body: BandwidthSchedule }
  ): Promise<BandwidthSchedule>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/downloadUpdates` (Devices_DownloadUpdates). */
  devicesDownloadUpdates(params: DeviceParams): Promise<void>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/getExtendedInformation` (Devices_GetExtendedInformation). */
  devicesGetExtendedInformation(params: DeviceParams): Promise<DataBoxEdgeDeviceExtendedInfo>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/installUpdates` (Devices_InstallUpdates). */
  devicesInstallUpdates(params: DeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/jobs/{name}` (Jobs_Get). */
  jobsGet(params: NamedDeviceParams): Promise<Job>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/networkSettings/default` (Devices_GetNetworkSettings). */
  devicesGetNetworkSettings(params: DeviceParams): Promise<NetworkSettings>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/nodes` (Nodes_ListByDataBoxEdgeDevice). */
  nodesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Node>>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/operationsStatus/{name}` (OperationsStatus_Get). */
  operationsStatusGet(params: NamedDeviceParams): Promise<Job>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/orders` (Orders_ListByDataBoxEdgeDevice). */
  ordersListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Order>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_Delete). */
  ordersDelete(params: DeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_Get). */
  ordersGet(params: DeviceParams): Promise<Order>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_CreateOrUpdate). */
  ordersCreateOrUpdate(params: DeviceParams & { body: Order }): Promise<Order>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/roles` (Roles_ListByDataBoxEdgeDevice). */
  rolesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Role>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_Delete). */
  rolesDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_Get). */
  rolesGet(params: NamedDeviceParams): Promise<Role>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_CreateOrUpdate). */
  rolesCreateOrUpdate(params: NamedDeviceParams & { body: Role }): Promise<Role>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/scanForUpdates` (Devices_ScanForUpdates). */
  devicesScanForUpdates(params: DeviceParams): Promise<void>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/securitySettings/default/update` (Devices_CreateOrUpdateSecuritySettings). */
  devicesCreateOrUpdateSecuritySettings(params: DeviceParams & { body: SecuritySettings }): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/shares` (Shares_ListByDataBoxEdgeDevice). */
  sharesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Share>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_Delete). */
  sharesDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_Get). */
  sharesGet(params: NamedDeviceParams): Promise<Share>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_CreateOrUpdate). */
  sharesCreateOrUpdate(params: NamedDeviceParams & { body: Share }): Promise<Share>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/shares/{name}/refresh` (Shares_Refresh). */
  sharesRefresh(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials` (StorageAccountCredentials_ListByDataBoxEdgeDevice). */
  storageAccountCredentialsListByDataBoxEdgeDevice(
    params: DeviceParams
  ): Promise<ListResult<StorageAccountCredential>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_Delete). */
  storageAccountCredentialsDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_Get). */
  storageAccountCredentialsGet(params: NamedDeviceParams): Promise<StorageAccountCredential>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_CreateOrUpdate). */
  storageAccountCredentialsCreateOrUpdate(
    params: NamedDeviceParams & { body: StorageAccountCredential }
  ): Promise<StorageAccountCredential>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccounts` (StorageAccounts_ListByDataBoxEdgeDevice). */
  storageAccountsListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<StorageAccount>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_Delete). */
  storageAccountsDelete(params: StorageAccountParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_Get). */
  storageAccountsGet(params: StorageAccountParams): Promise<StorageAccount>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_CreateOrUpdate). */
  storageAccountsCreateOrUpdate(
    params: StorageAccountParams & { body: StorageAccount }
  ): Promise<StorageAccount>;
  /** `GET .../storageAccounts/{storageAccountName}/containers` (Containers_ListByStorageAccount). */
  containersListByStorageAccount(params: StorageAccountParams): Promise<ListResult<Container>>;
  /** `DELETE .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_Delete). */
  containersDelete(params: ContainerParams): Promise<void>;
  /** `GET .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_Get). */
  containersGet(params: ContainerParams): Promise<Container>;
  /** `PUT .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_CreateOrUpdate). */
  containersCreateOrUpdate(params: ContainerParams & { body: Container }): Promise<Container>;
  /** `POST .../storageAccounts/{storageAccountName}/containers/{containerName}/refresh` (Containers_Refresh). */
  containersRefresh(params: ContainerParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/triggers` (Triggers_ListByDataBoxEdgeDevice). */
  triggersListByDataBoxEdgeDevice(
    params: DeviceParams & FilterListOptions
  ): Promise<ListResult<Trigger>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_Delete). */
  triggersDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_Get). */
  triggersGet(params: NamedDeviceParams): Promise<Trigger>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_CreateOrUpdate). */
  triggersCreateOrUpdate(params: NamedDeviceParams & { body: Trigger }): Promise<Trigger>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/updateSummary/default` (Devices_GetUpdateSummary). */
  devicesGetUpdateSummary(params: DeviceParams): Promise<UpdateSummary>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/uploadCertificate` (Devices_UploadCertificate). */
  devicesUploadCertificate(
    params: DeviceParams & { body: UploadCertificateRequest }
  ): Promise<UploadCertificateResponse>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/users` (Users_ListByDataBoxEdgeDevice). */
  usersListByDataBoxEdgeDevice(params: DeviceParams & FilterListOptions): Promise<ListResult<User>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_Delete). */
  usersDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_Get). */
  usersGet(params: NamedDeviceParams): Promise<User>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_CreateOrUpdate). */
  usersCreateOrUpdate(params: NamedDeviceParams & { body: User }): Promise<User>;
}
