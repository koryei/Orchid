/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2019-03-01-swagger`).
 *
 * The retrying, origin-locked request engine and the hostile-input guards live
 * in `@factory/core`; this module only declares the operation table and
 * installs one typed method per row.
 */
import {
  ApiError,
  RpRequest,
  fillPath,
  linkAbort,
  pathNames,
  safePath,
  type FetchLike,
  type QueryValue,
  type RequestSettings,
  type TransportOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-03-01-swagger/transport";
import { GROUPS } from "./endpoints";
import type {
  ClientOptions,
  Deployment,
  DeploymentExtended,
  DeploymentExportResult,
  DeploymentListResult,
  DeploymentOperation,
  DeploymentOperationOptions,
  DeploymentOperationsListResult,
  DeploymentOptions,
  DeploymentValidateResult,
  ExportTemplateRequest,
  GenericResource,
  JsonObject,
  ListOptions,
  MoveResourcesOptions,
  NestedResourceOptions,
  OperationListResult,
  ProviderListResult,
  ProviderOptions,
  RequestOptions,
  ResourceGroup,
  ResourceGroupDeploymentOperationOptions,
  ResourceGroupDeploymentOptions,
  ResourceGroupExportResult,
  ResourceGroupListResult,
  ResourceGroupOptions,
  ResourceGroupPatchable,
  ResourceIdOptions,
  ResourceListResult,
  ResourcesMoveInfo,
  SubscriptionOptions,
  TagDetails,
  TagOptions,
  TagValue,
  TagValueOptions,
  TagsListResult,
  TemplateHashResult,
} from "./types";

export { ApiError, fillPath, linkAbort, pathNames, safePath };
export type { QueryValue, RequestSettings };
export type * from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One flattened table entry: an operation plus its body flag. */
interface Row {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly body: boolean;
}

const ROWS: readonly Row[] = GROUPS.flatMap(([path, ops]) =>
  ops.map(([method, operationId, body]) => ({ method, path, operationId, body: body === 1 }))
);

/** Public method name of an operation id (`ResourceGroups_Get` -> `resourceGroupsGet`). */
const methodName = (operationId: string): string =>
  operationId.charAt(0).toLowerCase() + operationId.slice(1).replace(/_/g, "");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Query fields a row forwards, sent as OData `$`-prefixed parameters. */
const QUERY_FIELDS = ["filter", "expand", "top"] as const;

/** Constructor options: the transport options plus a default subscription id. */
export interface OrchidClientOptions extends TransportOptions {
  /** Default subscription id used when an operation omits it. */
  subscriptionId?: string;
}

/**
 * Typed client for the Azure Resource Management API.
 *
 * Every method is generated from {@link ROWS}: the row supplies the HTTP
 * method, the path template and the body flag, while the shared engine does
 * the actual work.
 */
export class OrchidClient extends RpRequest {
  constructor(options: OrchidClientOptions = {}) {
    super(options);
    const self = this as unknown as Record<string, unknown>;
    for (const row of ROWS) {
      self[methodName(row.operationId)] = async (...args: unknown[]): Promise<unknown> => {
        const given = (row.body ? args[1] : args[0]) as Record<string, unknown> | undefined;
        const result = await this.dispatch(row, row.body ? args[0] : undefined, given ?? {});
        return row.method === "HEAD" ? true : result;
      };
    }
  }

  /** Execute one row: path parameters, forwarded query values and body. */
  private dispatch(row: Row, body: unknown, options: Record<string, unknown>): Promise<unknown> {
    const query: Record<string, QueryValue> = {};
    for (const field of QUERY_FIELDS) {
      const value = options[field];
      if (typeof value === "string" || typeof value === "number") {
        query[`$${field}`] = value;
      }
    }
    const apiVersion = options["apiVersion"];
    return this.request(row.method, row.path, {
      path: { ...options, subscriptionId: options["subscriptionId"] ?? this.defaultSubscription() },
      query,
      body,
      signal: options["signal"] as AbortSignal | undefined,
      apiVersion: typeof apiVersion === "string" ? apiVersion : undefined,
    });
  }
}

/** Typed signatures of every generated method, merged into {@link OrchidClient}. */
export interface OrchidClient {
  deploymentsCalculateTemplateHash(template: JsonObject, options?: RequestOptions): Promise<TemplateHashResult>;
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  providersList(options?: ListOptions): Promise<ProviderListResult>;
  deploymentsListAtSubscriptionScope(options?: ListOptions): Promise<DeploymentListResult>;
  deploymentsDeleteAtSubscriptionScope(options: DeploymentOptions): Promise<void>;
  deploymentsGetAtSubscriptionScope(options: DeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCheckExistenceAtSubscriptionScope(options: DeploymentOptions): Promise<boolean>;
  deploymentsCreateOrUpdateAtSubscriptionScope(parameters: Deployment, options: DeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCancelAtSubscriptionScope(options: DeploymentOptions): Promise<void>;
  deploymentsExportTemplateAtSubscriptionScope(options: DeploymentOptions): Promise<DeploymentExportResult>;
  deploymentOperationsListAtSubscriptionScope(options: DeploymentOptions & { top?: number }): Promise<DeploymentOperationsListResult>;
  deploymentOperationsGetAtSubscriptionScope(options: DeploymentOperationOptions): Promise<DeploymentOperation>;
  deploymentsValidateAtSubscriptionScope(parameters: Deployment, options: DeploymentOptions): Promise<DeploymentValidateResult>;
  providersGet(options: ProviderOptions): Promise<JsonObject>;
  providersRegister(options: ProviderOptions): Promise<JsonObject>;
  providersUnregister(options: ProviderOptions): Promise<JsonObject>;
  resourcesListByResourceGroup(options: ResourceGroupOptions & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult>;
  resourcesMoveResources(parameters: ResourcesMoveInfo, options: MoveResourcesOptions): Promise<void>;
  resourcesValidateMoveResources(parameters: ResourcesMoveInfo, options: MoveResourcesOptions): Promise<void>;
  resourceGroupsList(options?: ListOptions): Promise<ResourceGroupListResult>;
  resourceGroupsDelete(options: ResourceGroupOptions): Promise<void>;
  resourceGroupsGet(options: ResourceGroupOptions): Promise<ResourceGroup>;
  resourceGroupsCheckExistence(options: ResourceGroupOptions): Promise<boolean>;
  resourceGroupsUpdate(parameters: ResourceGroupPatchable, options: ResourceGroupOptions): Promise<ResourceGroup>;
  resourceGroupsCreateOrUpdate(parameters: ResourceGroup, options: ResourceGroupOptions): Promise<ResourceGroup>;
  deploymentOperationsList(options: ResourceGroupDeploymentOptions & { top?: number }): Promise<DeploymentOperationsListResult>;
  deploymentOperationsGet(options: ResourceGroupDeploymentOperationOptions): Promise<DeploymentOperation>;
  resourceGroupsExportTemplate(parameters: ExportTemplateRequest, options: ResourceGroupOptions): Promise<ResourceGroupExportResult>;
  deploymentsListByResourceGroup(options: ResourceGroupOptions & { filter?: string; top?: number }): Promise<DeploymentListResult>;
  deploymentsDelete(options: ResourceGroupDeploymentOptions): Promise<void>;
  deploymentsGet(options: ResourceGroupDeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCheckExistence(options: ResourceGroupDeploymentOptions): Promise<boolean>;
  deploymentsCreateOrUpdate(parameters: Deployment, options: ResourceGroupDeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCancel(options: ResourceGroupDeploymentOptions): Promise<void>;
  deploymentsExportTemplate(options: ResourceGroupDeploymentOptions): Promise<DeploymentExportResult>;
  deploymentsValidate(parameters: Deployment, options: ResourceGroupDeploymentOptions): Promise<DeploymentValidateResult>;
  resourcesDelete(options: NestedResourceOptions): Promise<void>;
  resourcesGet(options: NestedResourceOptions): Promise<GenericResource>;
  resourcesCheckExistence(options: NestedResourceOptions): Promise<boolean>;
  resourcesUpdate(parameters: GenericResource, options: NestedResourceOptions): Promise<GenericResource>;
  resourcesCreateOrUpdate(parameters: GenericResource, options: NestedResourceOptions): Promise<GenericResource>;
  resourcesList(options?: ListOptions): Promise<ResourceListResult>;
  tagsList(options?: SubscriptionOptions): Promise<TagsListResult>;
  tagsDelete(options: TagOptions): Promise<void>;
  tagsCreateOrUpdate(options: TagOptions): Promise<TagDetails>;
  tagsDeleteValue(options: TagValueOptions): Promise<void>;
  tagsCreateOrUpdateValue(options: TagValueOptions): Promise<TagValue>;
  resourcesDeleteById(options: ResourceIdOptions): Promise<void>;
  resourcesGetById(options: ResourceIdOptions): Promise<GenericResource>;
  resourcesCheckExistenceById(options: ResourceIdOptions): Promise<boolean>;
  resourcesUpdateById(parameters: GenericResource, options: ResourceIdOptions): Promise<GenericResource>;
  resourcesCreateOrUpdateById(parameters: GenericResource, options: ResourceIdOptions): Promise<GenericResource>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
