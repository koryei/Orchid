/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`Microsoft.Resources` 2019-05-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The request pipeline, the hardening guards and the endpoint-table helpers
 * live in `@factory/core`; this file only names the API defaults and installs
 * one method per table row.
 */
import { ENDPOINT_ROWS } from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/endpoints";
import { installMethods, type OperationRunner } from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/install";
import type { OperationMethods } from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/surface";
import { OPERATIONS, wireQuery, type OperationSpec } from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/table";
import {
  ApiError,
  ResourceClient,
  type ClientOptions,
  type JsonObject,
  type PathValue,
  type QueryValue,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/transport";

export { ApiError };
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/table";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  PathValue,
  QueryValue,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/transport";

/** API root of the OpenAPI document. */
const BASE_URL = "https://management.azure.com";
/** API version of the OpenAPI document. */
const API_VERSION = "2019-05-01";

/** Splits the trailing options bag off a positional argument list. */
function splitOptions(args: readonly unknown[]): readonly [readonly unknown[], RequestOptions] {
  const last = args[args.length - 1];
  if (args.length > 0 && last !== null && typeof last === "object" && !Array.isArray(last)) {
    const record = last as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length === 0 || (keys.length === 1 && keys[0] === "signal")) {
      return [args.slice(0, -1), record as RequestOptions];
    }
  }
  return [args, {}];
}

/** Splits a positional argument list into path, query and body values. */
function splitArgs(spec: OperationSpec, args: readonly unknown[]): readonly [
  Record<string, PathValue>,
  Record<string, QueryValue> | undefined,
  unknown,
] {
  const pathParams: Record<string, PathValue> = {};
  spec.pathParams.forEach((name, index) => {
    const value = args[index];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  });
  const cursor = spec.pathParams.length;
  let query: Record<string, QueryValue> | undefined;
  if (spec.queryParams.length > 0) {
    const candidate = args[cursor];
    if (candidate !== null && typeof candidate === "object" && !Array.isArray(candidate)) {
      query = wireQuery(candidate as Record<string, QueryValue>);
    }
  }
  const bodyIndex = cursor + (spec.queryParams.length > 0 ? 1 : 0);
  return [pathParams, query, spec.hasBody ? args[bodyIndex] : undefined];
}

/**
 * Typed client for the Azure Resource Management API.
 *
 * @example
 * const client = new ResourceManagementClient({ accessToken: token });
 * const groups = await client.resourceGroupsList(subscriptionId);
 */
export class ResourceManagementClient
  extends ResourceClient
  implements OperationMethods
{
  constructor(options: ClientOptions = {}) {
    super(options, { baseUrl: BASE_URL, apiVersion: API_VERSION });
    const runner: OperationRunner = (spec, args) => {
      const [positional, options] = splitOptions(args);
      const [pathParams, query, body] = splitArgs(spec, positional);
      if (spec.method === "HEAD") {
        return this.existence(spec.path, pathParams, options);
      }
      return this.call(spec.method, spec.path, pathParams, query, options, body);
    };
    installMethods(this, OPERATIONS, runner);
  }

  /** One request, exposed for the table-driven methods. */
  private call(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body: unknown
  ): Promise<JsonObject> {
    return this.request<JsonObject>(method, path, pathParams, query, options, body);
  }

  /** HEAD existence probe, exposed for the table-driven methods. */
  private existence(
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<boolean> {
    return this.requestExistence(path, pathParams, options);
  }

  declare deploymentsListAtManagementGroupScope: OperationMethods["deploymentsListAtManagementGroupScope"];
  declare deploymentsDeleteAtManagementGroupScope: OperationMethods["deploymentsDeleteAtManagementGroupScope"];
  declare deploymentsGetAtManagementGroupScope: OperationMethods["deploymentsGetAtManagementGroupScope"];
  declare deploymentsCheckExistenceAtManagementGroupScope: OperationMethods["deploymentsCheckExistenceAtManagementGroupScope"];
  declare deploymentsCreateOrUpdateAtManagementGroupScope: OperationMethods["deploymentsCreateOrUpdateAtManagementGroupScope"];
  declare deploymentsCancelAtManagementGroupScope: OperationMethods["deploymentsCancelAtManagementGroupScope"];
  declare deploymentsExportTemplateAtManagementGroupScope: OperationMethods["deploymentsExportTemplateAtManagementGroupScope"];
  declare deploymentOperationsListAtManagementGroupScope: OperationMethods["deploymentOperationsListAtManagementGroupScope"];
  declare deploymentOperationsGetAtManagementGroupScope: OperationMethods["deploymentOperationsGetAtManagementGroupScope"];
  declare deploymentsValidateAtManagementGroupScope: OperationMethods["deploymentsValidateAtManagementGroupScope"];
  declare deploymentsCalculateTemplateHash: OperationMethods["deploymentsCalculateTemplateHash"];
  declare operationsList: OperationMethods["operationsList"];
  declare providersList: OperationMethods["providersList"];
  declare deploymentsListAtSubscriptionScope: OperationMethods["deploymentsListAtSubscriptionScope"];
  declare deploymentsDeleteAtSubscriptionScope: OperationMethods["deploymentsDeleteAtSubscriptionScope"];
  declare deploymentsGetAtSubscriptionScope: OperationMethods["deploymentsGetAtSubscriptionScope"];
  declare deploymentsCheckExistenceAtSubscriptionScope: OperationMethods["deploymentsCheckExistenceAtSubscriptionScope"];
  declare deploymentsCreateOrUpdateAtSubscriptionScope: OperationMethods["deploymentsCreateOrUpdateAtSubscriptionScope"];
  declare deploymentsCancelAtSubscriptionScope: OperationMethods["deploymentsCancelAtSubscriptionScope"];
  declare deploymentsExportTemplateAtSubscriptionScope: OperationMethods["deploymentsExportTemplateAtSubscriptionScope"];
  declare deploymentOperationsListAtSubscriptionScope: OperationMethods["deploymentOperationsListAtSubscriptionScope"];
  declare deploymentOperationsGetAtSubscriptionScope: OperationMethods["deploymentOperationsGetAtSubscriptionScope"];
  declare deploymentsValidateAtSubscriptionScope: OperationMethods["deploymentsValidateAtSubscriptionScope"];
  declare providersGet: OperationMethods["providersGet"];
  declare providersRegister: OperationMethods["providersRegister"];
  declare providersUnregister: OperationMethods["providersUnregister"];
  declare resourcesListByResourceGroup: OperationMethods["resourcesListByResourceGroup"];
  declare resourcesMoveResources: OperationMethods["resourcesMoveResources"];
  declare resourcesValidateMoveResources: OperationMethods["resourcesValidateMoveResources"];
  declare resourceGroupsList: OperationMethods["resourceGroupsList"];
  declare resourceGroupsDelete: OperationMethods["resourceGroupsDelete"];
  declare resourceGroupsGet: OperationMethods["resourceGroupsGet"];
  declare resourceGroupsCheckExistence: OperationMethods["resourceGroupsCheckExistence"];
  declare resourceGroupsUpdate: OperationMethods["resourceGroupsUpdate"];
  declare resourceGroupsCreateOrUpdate: OperationMethods["resourceGroupsCreateOrUpdate"];
  declare deploymentOperationsList: OperationMethods["deploymentOperationsList"];
  declare deploymentOperationsGet: OperationMethods["deploymentOperationsGet"];
  declare resourceGroupsExportTemplate: OperationMethods["resourceGroupsExportTemplate"];
  declare deploymentsListByResourceGroup: OperationMethods["deploymentsListByResourceGroup"];
  declare deploymentsDelete: OperationMethods["deploymentsDelete"];
  declare deploymentsGet: OperationMethods["deploymentsGet"];
  declare deploymentsCheckExistence: OperationMethods["deploymentsCheckExistence"];
  declare deploymentsCreateOrUpdate: OperationMethods["deploymentsCreateOrUpdate"];
  declare deploymentsCancel: OperationMethods["deploymentsCancel"];
  declare deploymentsExportTemplate: OperationMethods["deploymentsExportTemplate"];
  declare deploymentsValidate: OperationMethods["deploymentsValidate"];
  declare resourcesDelete: OperationMethods["resourcesDelete"];
  declare resourcesGet: OperationMethods["resourcesGet"];
  declare resourcesCheckExistence: OperationMethods["resourcesCheckExistence"];
  declare resourcesUpdate: OperationMethods["resourcesUpdate"];
  declare resourcesCreateOrUpdate: OperationMethods["resourcesCreateOrUpdate"];
  declare resourcesList: OperationMethods["resourcesList"];
  declare tagsList: OperationMethods["tagsList"];
  declare tagsDelete: OperationMethods["tagsDelete"];
  declare tagsCreateOrUpdate: OperationMethods["tagsCreateOrUpdate"];
  declare tagsDeleteValue: OperationMethods["tagsDeleteValue"];
  declare tagsCreateOrUpdateValue: OperationMethods["tagsCreateOrUpdateValue"];
  declare resourcesDeleteById: OperationMethods["resourcesDeleteById"];
  declare resourcesGetById: OperationMethods["resourcesGetById"];
  declare resourcesCheckExistenceById: OperationMethods["resourcesCheckExistenceById"];
  declare resourcesUpdateById: OperationMethods["resourcesUpdateById"];
  declare resourcesCreateOrUpdateById: OperationMethods["resourcesCreateOrUpdateById"];
}

/** Convenience factory mirroring `new ResourceManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ResourceManagementClient {
  return new ResourceManagementClient(options);
}

/** Number of table rows, i.e. operations installed on every client. */
export const ENDPOINT_COUNT = ENDPOINT_ROWS.length;
