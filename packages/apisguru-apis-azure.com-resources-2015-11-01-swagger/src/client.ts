/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2015-11-01-swagger`).
 *
 * Every operation lives in one compact row table: the row carries the HTTP
 * method, the path template, the operation id, the SDK method name and the
 * query/body shape, and one dispatcher installs all methods on the client.
 * The request pipeline and wire model types are shared through `@factory/core`.
 */
import { ResourceTransport, type ResourceFetchLike, type ResourceQueryValue } from "@factory/core";

export { ApiError } from "@factory/core";

export type {
  BasicDependency,
  CloudError,
  Dependency,
  Deployment,
  DeploymentExtended,
  DeploymentExtendedFilter,
  DeploymentListResult,
  DeploymentOperation,
  DeploymentOperationProperties,
  DeploymentOperationsListResult,
  DeploymentProperties,
  DeploymentPropertiesExtended,
  DeploymentValidateResult,
  GenericResource,
  GenericResourceFilter,
  ParametersLink,
  Plan,
  PolicyAssignment,
  PolicyAssignmentListResult,
  PolicyAssignmentProperties,
  PolicyDefinition,
  PolicyDefinitionProperties,
  Provider,
  ProviderListResult,
  ProviderResourceType,
  Resource,
  ResourceGroup,
  ResourceGroupFilter,
  ResourceGroupListResult,
  ResourceGroupProperties,
  ResourceListResult,
  ResourceManagementError,
  ResourceManagementErrorWithDetails,
  ResourceProviderOperationDefinition,
  ResourceProviderOperationDetailListResult,
  ResourceProviderOperationDisplayProperties,
  ResourcesMoveInfo,
  SubResource,
  TagCount,
  TagDetails,
  TagValue,
  TagsListResult,
  TargetResource,
  TemplateHashResult,
  TemplateLink,
} from "@factory/core";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = ResourceFetchLike;

/** Value accepted as a query-string parameter. */
export type QueryValue = ResourceQueryValue;

/** Constructor options for {@link ResourcesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-11-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Injectable delay used between retries (default `setTimeout`). */
  sleep?: (ms: number) => Promise<void>;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourcegroups/{resourceGroupName}`;
const RG_CASED = `${SUB}/resourceGroups/{resourceGroupName}`;
const DEP = `${RG}/providers/Microsoft.Resources/deployments`;
const RES = `${RG}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`;
const PA = "/providers/Microsoft.Authorization/policyAssignments";
const SUB_PA = `${SUB}${PA}`;
const PDEF = `${SUB}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`;
const TAG = `${SUB}/tagNames/{tagName}`;
const TAG_VALUE = `${TAG}/tagValues/{tagValue}`;
const PA_ID = "/{policyAssignmentId}";
const SCOPE_PA = "/{scope}/providers/Microsoft.Authorization/policyAssignments";
const SCOPE_PA_NAME = `${SCOPE_PA}/{policyAssignmentName}`;

/** One operation row. */
interface Row {
  /** HTTP method. */
  readonly m: string;
  /** Path template. */
  readonly p: string;
  /** operationId of the OpenAPI document. */
  readonly o: string;
  /** Name of the generated SDK method. */
  readonly n: string;
  /** `[query key, field of the params object]` pairs. */
  readonly q: readonly (readonly [string, string])[];
  /** Whether the operation takes a JSON body. */
  readonly b: boolean;
}

/**
 * Row text: `<METHOD> <path> <operationId> <methodName> [spec]` where `spec` is
 * `!` for a JSON body followed by `key=field` query pairs.
 */
const rows: readonly Row[] = [
  "POST /providers/Microsoft.Resources/calculateTemplateHash Deployments_CalculateTemplateHash calculateTemplateHash !",
  `GET /providers/{resourceProviderNamespace}/operations ResourceProviderOperationDetails_List listResourceProviderOperations`,
  `GET ${SUB}/providers Providers_List listProviders $top=top`,
  `GET ${SUB_PA} PolicyAssignments_List listPolicyAssignments $filter=filter`,
  `DELETE ${PDEF} PolicyDefinitions_Delete deletePolicyDefinition`,
  `GET ${PDEF} PolicyDefinitions_Get getPolicyDefinition`,
  `PUT ${PDEF} PolicyDefinitions_CreateOrUpdate createOrUpdatePolicyDefinition !`,
  `GET ${SUB}/providers/{resourceProviderNamespace} Providers_Get getProvider`,
  `POST ${SUB}/providers/{resourceProviderNamespace}/register Providers_Register registerProvider`,
  `POST ${SUB}/providers/{resourceProviderNamespace}/unregister Providers_Unregister unregisterProvider`,
  `GET ${RG_CASED}${PA} PolicyAssignments_ListForResourceGroup listPolicyAssignmentsForResourceGroup $filter=filter`,
  `GET ${RG_CASED}/resources ResourceGroups_ListResources listResourceGroupResources $filter=filter,$top=top`,
  `POST ${SUB}/resourceGroups/{sourceResourceGroupName}/moveResources Resources_MoveResources moveResources !`,
  `GET ${SUB}/resourcegroups ResourceGroups_List listResourceGroups $filter=filter,$top=top`,
  `DELETE ${RG} ResourceGroups_Delete deleteResourceGroup`,
  `GET ${RG} ResourceGroups_Get getResourceGroup`,
  `HEAD ${RG} ResourceGroups_CheckExistence checkResourceGroupExistence`,
  `PATCH ${RG} ResourceGroups_Patch patchResourceGroup !`,
  `PUT ${RG} ResourceGroups_CreateOrUpdate createOrUpdateResourceGroup !`,
  `GET ${RG}/deployments/{deploymentName}/operations DeploymentOperations_List listDeploymentOperations $top=top`,
  `GET ${RG}/deployments/{deploymentName}/operations/{operationId} DeploymentOperations_Get getDeploymentOperation`,
  `GET ${DEP}/ Deployments_List listDeployments $filter=filter,$top=top`,
  `DELETE ${DEP}/{deploymentName} Deployments_Delete deleteDeployment`,
  `GET ${DEP}/{deploymentName} Deployments_Get getDeployment`,
  `HEAD ${DEP}/{deploymentName} Deployments_CheckExistence checkDeploymentExistence`,
  `PUT ${DEP}/{deploymentName} Deployments_CreateOrUpdate createOrUpdateDeployment !`,
  `POST ${DEP}/{deploymentName}/cancel Deployments_Cancel cancelDeployment`,
  `POST ${DEP}/{deploymentName}/validate Deployments_Validate validateDeployment !`,
  `DELETE ${RES} Resources_Delete deleteResource`,
  `GET ${RES} Resources_Get getResource`,
  `HEAD ${RES} Resources_CheckExistence checkResourceExistence`,
  `PATCH ${RES} Resources_Update updateResource !`,
  `PUT ${RES} Resources_CreateOrUpdate createOrUpdateResource !`,
  `GET ${RES}providers/Microsoft.Authorization/policyAssignments PolicyAssignments_ListForResource listPolicyAssignmentsForResource $filter=filter`,
  `GET ${SUB}/resources Resources_List listResources $filter=filter,$top=top`,
  `GET ${SUB}/tagNames Tags_List listTags`,
  `DELETE ${TAG} Tags_Delete deleteTag`,
  `PUT ${TAG} Tags_CreateOrUpdate createOrUpdateTag`,
  `DELETE ${TAG_VALUE} Tags_DeleteValue deleteTagValue`,
  `PUT ${TAG_VALUE} Tags_CreateOrUpdateValue createOrUpdateTagValue`,
  `DELETE ${PA_ID} PolicyAssignments_DeleteById deletePolicyAssignmentById`,
  `GET ${PA_ID} PolicyAssignments_GetById getPolicyAssignmentById`,
  `PUT ${PA_ID} PolicyAssignments_CreateById createPolicyAssignmentById !`,
  `GET ${SCOPE_PA} PolicyAssignments_ListForScope listPolicyAssignmentsForScope $filter=filter`,
  `DELETE ${SCOPE_PA_NAME} PolicyAssignments_Delete deletePolicyAssignment`,
  `GET ${SCOPE_PA_NAME} PolicyAssignments_Get getPolicyAssignment`,
  `PUT ${SCOPE_PA_NAME} PolicyAssignments_Create createPolicyAssignment !`,
].map((line) => {
  const [m = "", p = "", o = "", n = "", spec = ""] = line.split(" ");
  const b = spec.startsWith("!");
  const q = spec
    .slice(b ? 1 : 0)
    .split(",")
    .filter((pair) => pair.length > 0)
    .map((pair) => {
      const [key = "", field = key] = pair.split("=");
      return [key, field] as const;
    });
  return { m, p, o, n, q, b };
});

/** 100% of the operations defined in the Resource Management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = rows.map((row) => ({
  method: row.m,
  path: row.p,
  operationId: row.o,
}));

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2015-11-01";

/** Counts the `{placeholder}` slots of a path template. */
const slots = (template: string): number => template.split("{").length - 1;

/**
 * Typed client for the Azure Resource Management API.
 *
 * @example
 * const client = new ResourcesClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listResourceGroups(subscriptionId);
 */
export class ResourcesClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly transport: ResourceTransport;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.transport = new ResourceTransport({
      baseUrl: this.baseUrl,
      apiVersion: this.apiVersion,
      token: options.token,
      headers: options.headers,
      timeoutMs: options.timeoutMs,
      maxRetries: options.maxRetries,
      baseDelayMs: options.baseDelayMs,
      fetch: options.fetch,
      sleep: options.sleep,
    });
    const self = this as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const row of rows) {
      const k = slots(row.p);
      self[row.n] = (...args: unknown[]): Promise<unknown> => {
        let i = k;
        const values = args.slice(0, k) as string[];
        let query: Record<string, QueryValue> | undefined;
        if (row.q.length > 0) {
          const params = (args[i++] ?? {}) as Record<string, QueryValue>;
          query = {};
          for (const [key, field] of row.q) {
            query[key] = params[field];
          }
        }
        const body = row.b ? args[i++] : undefined;
        const options = (args[i] ?? {}) as RequestOptions;
        return row.m === "HEAD"
          ? this.transport.exists(row.p, values, options.signal)
          : this.transport.call(row.m, row.p, values, { query, body, signal: options.signal });
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return this.transport.buildUrl(path, query);
  }

  declare calculateTemplateHash: (template: Readonly<Record<string, unknown>>, options?: RequestOptions) => Promise<TemplateHashResult>;
  declare listResourceProviderOperations: (resourceProviderNamespace: string, options?: RequestOptions) => Promise<ResourceProviderOperationDetailListResult>;
  declare listProviders: (subscriptionId: string, params?: { top?: number }, options?: RequestOptions) => Promise<ProviderListResult>;
  declare listPolicyAssignments: (subscriptionId: string, params?: { filter?: string }, options?: RequestOptions) => Promise<PolicyAssignmentListResult>;
  declare deletePolicyDefinition: (subscriptionId: string, policyDefinitionName: string, options?: RequestOptions) => Promise<void>;
  declare getPolicyDefinition: (subscriptionId: string, policyDefinitionName: string, options?: RequestOptions) => Promise<PolicyDefinition>;
  declare createOrUpdatePolicyDefinition: (subscriptionId: string, policyDefinitionName: string, body: PolicyDefinition, options?: RequestOptions) => Promise<PolicyDefinition>;
  declare getProvider: (subscriptionId: string, resourceProviderNamespace: string, options?: RequestOptions) => Promise<Provider>;
  declare registerProvider: (subscriptionId: string, resourceProviderNamespace: string, options?: RequestOptions) => Promise<Provider>;
  declare unregisterProvider: (subscriptionId: string, resourceProviderNamespace: string, options?: RequestOptions) => Promise<Provider>;
  declare listPolicyAssignmentsForResourceGroup: (subscriptionId: string, resourceGroupName: string, params?: { filter?: string }, options?: RequestOptions) => Promise<PolicyAssignmentListResult>;
  declare listResourceGroupResources: (subscriptionId: string, resourceGroupName: string, params?: { filter?: string; top?: number }, options?: RequestOptions) => Promise<ResourceListResult>;
  declare moveResources: (subscriptionId: string, sourceResourceGroupName: string, body: ResourcesMoveInfo, options?: RequestOptions) => Promise<void>;
  declare listResourceGroups: (subscriptionId: string, params?: { filter?: string; top?: number }, options?: RequestOptions) => Promise<ResourceGroupListResult>;
  declare deleteResourceGroup: (subscriptionId: string, resourceGroupName: string, options?: RequestOptions) => Promise<void>;
  declare getResourceGroup: (subscriptionId: string, resourceGroupName: string, options?: RequestOptions) => Promise<ResourceGroup>;
  declare checkResourceGroupExistence: (subscriptionId: string, resourceGroupName: string, options?: RequestOptions) => Promise<boolean>;
  declare patchResourceGroup: (subscriptionId: string, resourceGroupName: string, body: ResourceGroup, options?: RequestOptions) => Promise<ResourceGroup>;
  declare createOrUpdateResourceGroup: (subscriptionId: string, resourceGroupName: string, body: ResourceGroup, options?: RequestOptions) => Promise<ResourceGroup>;
  declare listDeploymentOperations: (subscriptionId: string, resourceGroupName: string, deploymentName: string, params?: { top?: number }, options?: RequestOptions) => Promise<DeploymentOperationsListResult>;
  declare getDeploymentOperation: (subscriptionId: string, resourceGroupName: string, deploymentName: string, operationId: string, options?: RequestOptions) => Promise<DeploymentOperation>;
  declare listDeployments: (subscriptionId: string, resourceGroupName: string, params?: { filter?: string; top?: number }, options?: RequestOptions) => Promise<DeploymentListResult>;
  declare deleteDeployment: (subscriptionId: string, resourceGroupName: string, deploymentName: string, options?: RequestOptions) => Promise<void>;
  declare getDeployment: (subscriptionId: string, resourceGroupName: string, deploymentName: string, options?: RequestOptions) => Promise<DeploymentExtended>;
  declare checkDeploymentExistence: (subscriptionId: string, resourceGroupName: string, deploymentName: string, options?: RequestOptions) => Promise<boolean>;
  declare createOrUpdateDeployment: (subscriptionId: string, resourceGroupName: string, deploymentName: string, body: Deployment, options?: RequestOptions) => Promise<DeploymentExtended>;
  declare cancelDeployment: (subscriptionId: string, resourceGroupName: string, deploymentName: string, options?: RequestOptions) => Promise<void>;
  declare validateDeployment: (subscriptionId: string, resourceGroupName: string, deploymentName: string, body: Deployment, options?: RequestOptions) => Promise<DeploymentValidateResult>;
  declare deleteResource: (subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, options?: RequestOptions) => Promise<void>;
  declare getResource: (subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, options?: RequestOptions) => Promise<GenericResource>;
  declare checkResourceExistence: (subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, options?: RequestOptions) => Promise<boolean>;
  declare updateResource: (subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, body: GenericResource, options?: RequestOptions) => Promise<GenericResource>;
  declare createOrUpdateResource: (subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, body: GenericResource, options?: RequestOptions) => Promise<GenericResource>;
  declare listPolicyAssignmentsForResource: (subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, params?: { filter?: string }, options?: RequestOptions) => Promise<PolicyAssignmentListResult>;
  declare listResources: (subscriptionId: string, params?: { filter?: string; top?: number }, options?: RequestOptions) => Promise<ResourceListResult>;
  declare listTags: (subscriptionId: string, options?: RequestOptions) => Promise<TagsListResult>;
  declare deleteTag: (subscriptionId: string, tagName: string, options?: RequestOptions) => Promise<void>;
  declare createOrUpdateTag: (subscriptionId: string, tagName: string, options?: RequestOptions) => Promise<TagDetails>;
  declare deleteTagValue: (subscriptionId: string, tagName: string, tagValue: string, options?: RequestOptions) => Promise<void>;
  declare createOrUpdateTagValue: (subscriptionId: string, tagName: string, tagValue: string, options?: RequestOptions) => Promise<TagValue>;
  declare deletePolicyAssignmentById: (policyAssignmentId: string, options?: RequestOptions) => Promise<PolicyAssignment>;
  declare getPolicyAssignmentById: (policyAssignmentId: string, options?: RequestOptions) => Promise<PolicyAssignment>;
  declare createPolicyAssignmentById: (policyAssignmentId: string, body: PolicyAssignment, options?: RequestOptions) => Promise<PolicyAssignment>;
  declare listPolicyAssignmentsForScope: (scope: string, params?: { filter?: string }, options?: RequestOptions) => Promise<PolicyAssignmentListResult>;
  declare deletePolicyAssignment: (scope: string, policyAssignmentName: string, options?: RequestOptions) => Promise<PolicyAssignment>;
  declare getPolicyAssignment: (scope: string, policyAssignmentName: string, options?: RequestOptions) => Promise<PolicyAssignment>;
  declare createPolicyAssignment: (scope: string, policyAssignmentName: string, body: PolicyAssignment, options?: RequestOptions) => Promise<PolicyAssignment>;
}

/** Convenience factory mirroring `new ResourcesClient(options)`. */
export function createClient(options: ClientOptions = {}): ResourcesClient {
  return new ResourcesClient(options);
}

import type {
  Deployment,
  DeploymentExtended,
  DeploymentListResult,
  DeploymentOperation,
  DeploymentOperationsListResult,
  DeploymentValidateResult,
  GenericResource,
  PolicyAssignment,
  PolicyAssignmentListResult,
  PolicyDefinition,
  Provider,
  ProviderListResult,
  ResourceGroup,
  ResourceGroupListResult,
  ResourceListResult,
  ResourceProviderOperationDetailListResult,
  ResourcesMoveInfo,
  TagDetails,
  TagValue,
  TagsListResult,
  TemplateHashResult,
} from "@factory/core";
