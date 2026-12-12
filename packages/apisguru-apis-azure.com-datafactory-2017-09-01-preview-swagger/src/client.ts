/**
 * Zero-dependency TypeScript SDK for the Azure Data Factory management API
 * (`2017-09-01-preview`).
 *
 * The endpoint manifest, the retrying origin-locked transport and the request
 * types live in `@factory/core`; this module declares one thin method per
 * OpenAPI operation.
 */
import { DataFactoryClientBase } from "@factory/core/kits/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/dispatch";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/endpoints";
import type {
  ActivityRunsListParams,
  ActivityRunsListResponse,
  ApiVersionParams,
  ClientOptions,
  CreateRunResponse,
  DatasetListResponse,
  DatasetParams,
  DatasetResource,
  Factory,
  FactoryListResponse,
  FactoryRepoUpdate,
  FactoryScopeParams,
  FactoryUpdateParameters,
  IntegrationRuntimeAuthKeys,
  IntegrationRuntimeConnectionInfo,
  IntegrationRuntimeListResponse,
  IntegrationRuntimeMonitoringData,
  IntegrationRuntimeNodeIpAddress,
  IntegrationRuntimeNodeParams,
  IntegrationRuntimeParams,
  IntegrationRuntimeRegenerateKeyParameters,
  IntegrationRuntimeRemoveNodeRequest,
  IntegrationRuntimeResource,
  IntegrationRuntimeStatusResponse,
  LinkedServiceListResponse,
  LinkedServiceParams,
  LinkedServiceResource,
  OperationListResponse,
  ParameterValueSpecification,
  PipelineListResponse,
  PipelineParams,
  PipelineResource,
  PipelineRun,
  PipelineRunFilterParameters,
  PipelineRunParams,
  PipelineRunQueryResponse,
  RequestOptions,
  SelfHostedIntegrationRuntimeNode,
  SubscriptionParams,
  TriggerListResponse,
  TriggerParams,
  TriggerResource,
  TriggerRunListResponse,
  TriggerRunsListParams,
  UpdateIntegrationRuntimeNodeRequest,
  UpdateIntegrationRuntimeRequest,
} from "@factory/core/kits/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/types";

export { ApiError } from "@factory/core/kits/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/transport";
export { SDK_ENDPOINTS };
export type * from "@factory/core/kits/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/types";

/** Typed client for the Azure Data Factory management API. */
export class OrchidClient extends DataFactoryClientBase {
  operationsList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<OperationListResponse> {
    return this.call("Operations_List", params, undefined, options);
  }

  factoriesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<FactoryListResponse> {
    return this.call("Factories_List", params, undefined, options);
  }

  factoriesConfigureFactoryRepo(
    params: SubscriptionParams & { locationId: string },
    body: FactoryRepoUpdate,
    options: RequestOptions = {}
  ): Promise<Factory> {
    return this.call("Factories_ConfigureFactoryRepo", params, body, options);
  }

  factoriesListByResourceGroup(
    params: SubscriptionParams & { resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<FactoryListResponse> {
    return this.call("Factories_ListByResourceGroup", params, undefined, options);
  }

  factoriesDelete(params: FactoryScopeParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("Factories_Delete", params, undefined, options);
  }

  factoriesGet(params: FactoryScopeParams, options: RequestOptions = {}): Promise<Factory> {
    return this.call("Factories_Get", params, undefined, options);
  }

  factoriesUpdate(params: FactoryScopeParams, body: FactoryUpdateParameters, options: RequestOptions = {}): Promise<Factory> {
    return this.call("Factories_Update", params, body, options);
  }

  factoriesCreateOrUpdate(params: FactoryScopeParams, body: Factory, options: RequestOptions = {}): Promise<Factory> {
    return this.call("Factories_CreateOrUpdate", params, body, options);
  }

  factoriesCancelPipelineRun(params: PipelineRunParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("Factories_CancelPipelineRun", params, undefined, options);
  }

  datasetsListByFactory(params: FactoryScopeParams, options: RequestOptions = {}): Promise<DatasetListResponse> {
    return this.call("Datasets_ListByFactory", params, undefined, options);
  }

  datasetsDelete(params: DatasetParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("Datasets_Delete", params, undefined, options);
  }

  datasetsGet(params: DatasetParams, options: RequestOptions = {}): Promise<DatasetResource> {
    return this.call("Datasets_Get", params, undefined, options);
  }

  datasetsCreateOrUpdate(params: DatasetParams, body: DatasetResource, options: RequestOptions = {}): Promise<DatasetResource> {
    return this.call("Datasets_CreateOrUpdate", params, body, options);
  }

  integrationRuntimesListByFactory(params: FactoryScopeParams, options: RequestOptions = {}): Promise<IntegrationRuntimeListResponse> {
    return this.call("IntegrationRuntimes_ListByFactory", params, undefined, options);
  }

  integrationRuntimesDelete(params: IntegrationRuntimeParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("IntegrationRuntimes_Delete", params, undefined, options);
  }

  integrationRuntimesGet(params: IntegrationRuntimeParams, options: RequestOptions = {}): Promise<IntegrationRuntimeResource> {
    return this.call("IntegrationRuntimes_Get", params, undefined, options);
  }

  integrationRuntimesUpdate(
    params: IntegrationRuntimeParams,
    body: UpdateIntegrationRuntimeRequest,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeStatusResponse> {
    return this.call("IntegrationRuntimes_Update", params, body, options);
  }

  integrationRuntimesCreateOrUpdate(
    params: IntegrationRuntimeParams,
    body: IntegrationRuntimeResource,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeResource> {
    return this.call("IntegrationRuntimes_CreateOrUpdate", params, body, options);
  }

  integrationRuntimesGetConnectionInfo(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeConnectionInfo> {
    return this.call("IntegrationRuntimes_GetConnectionInfo", params, undefined, options);
  }

  integrationRuntimesGetStatus(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeStatusResponse> {
    return this.call("IntegrationRuntimes_GetStatus", params, undefined, options);
  }

  integrationRuntimesListAuthKeys(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeAuthKeys> {
    return this.call("IntegrationRuntimes_ListAuthKeys", params, undefined, options);
  }

  integrationRuntimesGetMonitoringData(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeMonitoringData> {
    return this.call("IntegrationRuntimes_GetMonitoringData", params, undefined, options);
  }

  integrationRuntimeNodesDelete(params: IntegrationRuntimeNodeParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("IntegrationRuntimeNodes_Delete", params, undefined, options);
  }

  integrationRuntimeNodesUpdate(
    params: IntegrationRuntimeNodeParams,
    body: UpdateIntegrationRuntimeNodeRequest,
    options: RequestOptions = {}
  ): Promise<SelfHostedIntegrationRuntimeNode> {
    return this.call("IntegrationRuntimeNodes_Update", params, body, options);
  }

  integrationRuntimeNodesGetIpAddress(
    params: IntegrationRuntimeNodeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeNodeIpAddress> {
    return this.call("IntegrationRuntimeNodes_GetIpAddress", params, undefined, options);
  }

  integrationRuntimesRegenerateAuthKey(
    params: IntegrationRuntimeParams,
    body: IntegrationRuntimeRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeAuthKeys> {
    return this.call("IntegrationRuntimes_RegenerateAuthKey", params, body, options);
  }

  integrationRuntimesRemoveNode(
    params: IntegrationRuntimeParams,
    body: IntegrationRuntimeRemoveNodeRequest,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call("IntegrationRuntimes_RemoveNode", params, body, options);
  }

  integrationRuntimesStart(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeStatusResponse | undefined> {
    return this.call("IntegrationRuntimes_Start", params, undefined, options);
  }

  integrationRuntimesStop(params: IntegrationRuntimeParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("IntegrationRuntimes_Stop", params, undefined, options);
  }

  integrationRuntimesSyncCredentials(params: IntegrationRuntimeParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("IntegrationRuntimes_SyncCredentials", params, undefined, options);
  }

  integrationRuntimesUpgrade(params: IntegrationRuntimeParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("IntegrationRuntimes_Upgrade", params, undefined, options);
  }

  linkedServicesListByFactory(params: FactoryScopeParams, options: RequestOptions = {}): Promise<LinkedServiceListResponse> {
    return this.call("LinkedServices_ListByFactory", params, undefined, options);
  }

  linkedServicesDelete(params: LinkedServiceParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("LinkedServices_Delete", params, undefined, options);
  }

  linkedServicesGet(params: LinkedServiceParams, options: RequestOptions = {}): Promise<LinkedServiceResource> {
    return this.call("LinkedServices_Get", params, undefined, options);
  }

  linkedServicesCreateOrUpdate(
    params: LinkedServiceParams,
    body: LinkedServiceResource,
    options: RequestOptions = {}
  ): Promise<LinkedServiceResource> {
    return this.call("LinkedServices_CreateOrUpdate", params, body, options);
  }

  pipelineRunsQueryByFactory(
    params: FactoryScopeParams,
    body: PipelineRunFilterParameters,
    options: RequestOptions = {}
  ): Promise<PipelineRunQueryResponse> {
    return this.call("PipelineRuns_QueryByFactory", params, body, options);
  }

  pipelineRunsGet(params: PipelineRunParams, options: RequestOptions = {}): Promise<PipelineRun> {
    return this.call("PipelineRuns_Get", params, undefined, options);
  }

  activityRunsListByPipelineRun(
    params: ActivityRunsListParams,
    options: RequestOptions = {}
  ): Promise<ActivityRunsListResponse> {
    return this.call("ActivityRuns_ListByPipelineRun", params, undefined, options);
  }

  pipelinesListByFactory(params: FactoryScopeParams, options: RequestOptions = {}): Promise<PipelineListResponse> {
    return this.call("Pipelines_ListByFactory", params, undefined, options);
  }

  pipelinesDelete(params: PipelineParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("Pipelines_Delete", params, undefined, options);
  }

  pipelinesGet(params: PipelineParams, options: RequestOptions = {}): Promise<PipelineResource> {
    return this.call("Pipelines_Get", params, undefined, options);
  }

  pipelinesCreateOrUpdate(params: PipelineParams, body: PipelineResource, options: RequestOptions = {}): Promise<PipelineResource> {
    return this.call("Pipelines_CreateOrUpdate", params, body, options);
  }

  pipelinesCreateRun(
    params: PipelineParams,
    body: ParameterValueSpecification = {},
    options: RequestOptions = {}
  ): Promise<CreateRunResponse> {
    return this.call("Pipelines_CreateRun", params, body, options);
  }

  triggersListByFactory(params: FactoryScopeParams, options: RequestOptions = {}): Promise<TriggerListResponse> {
    return this.call("Triggers_ListByFactory", params, undefined, options);
  }

  triggersDelete(params: TriggerParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("Triggers_Delete", params, undefined, options);
  }

  triggersGet(params: TriggerParams, options: RequestOptions = {}): Promise<TriggerResource> {
    return this.call("Triggers_Get", params, undefined, options);
  }

  triggersCreateOrUpdate(params: TriggerParams, body: TriggerResource, options: RequestOptions = {}): Promise<TriggerResource> {
    return this.call("Triggers_CreateOrUpdate", params, body, options);
  }

  triggersStart(params: TriggerParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("Triggers_Start", params, undefined, options);
  }

  triggersStop(params: TriggerParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call("Triggers_Stop", params, undefined, options);
  }

  triggersListRuns(params: TriggerRunsListParams, options: RequestOptions = {}): Promise<TriggerRunListResponse> {
    return this.call("Triggers_ListRuns", params, undefined, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
