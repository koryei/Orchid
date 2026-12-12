/**
 * Data model of the Azure Machine Learning Model Management SDK (part 1):
 * the endpoint descriptor, the transport types and the core resources.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON Patch operation as defined by RFC 6902. */
export interface JsonPatchOperation {
  from?: string;
  op?: string;
  path?: string;
  value?: unknown;
}

/** Details of an artifact stored next to an Asset. */
export interface ArtifactDetails {
  id?: string;
  prefix?: string;
}

/** The Asset definition. */
export interface Asset {
  artifacts?: ArtifactDetails[];
  createdTime?: string;
  description?: string;
  id?: string;
  kvTags?: Record<string, string>;
  meta?: Record<string, string>;
  name: string;
  properties?: Record<string, string>;
  runid?: string;
}

/** A paginated list of Assets. */
export interface PaginatedAssetList {
  nextLink?: string;
  value?: Asset[];
}

/** One error detail entry. */
export interface ErrorDetails {
  code?: string;
  message?: string;
  target?: string;
}

/** The Model Management Service error body. */
export interface ModelErrorResponse {
  code?: string;
  details?: ErrorDetails[];
  message?: string;
  statusCode?: number;
}

/** The request for creating a profile. */
export interface ProfileRequestBase {
  description?: string;
  inputData?: string;
  kvTags?: Record<string, string>;
  name: string;
  properties?: Record<string, string>;
}

/** The profile response. */
export interface ProfileResponse {
  createdTime?: string;
  description?: string;
  error?: ModelErrorResponse;
  imageId?: string;
  inputData?: string;
  kvTags?: Record<string, string>;
  name?: string;
  profileRunResult?: string;
  profilingErrorLogs?: string;
  properties?: Record<string, string>;
  recommendationLatencyInMs?: number;
  recommendedCpu?: number;
  recommendedMemoryInGB?: number;
  state?: string;
}

/** A paginated list of ProfileResponses. */
export interface PaginatedProfileResponseList {
  nextLink?: string;
  value?: ProfileResponse[];
}

/** A reference to a registered dataset. */
export interface DatasetReference {
  id?: string;
  name?: string;
}

/** An Azure Machine Learning Model. */
export interface Model {
  createdTime?: string;
  datasets?: DatasetReference[];
  description?: string;
  experimentName?: string;
  framework?: string;
  frameworkVersion?: string;
  id?: string;
  kvTags?: Record<string, string>;
  mimeType: string;
  modifiedTime?: string;
  name: string;
  parentModelId?: string;
  properties?: Record<string, string>;
  runId?: string;
  unpack?: boolean;
  url: string;
  version?: number;
}

/** A paginated list of Models. */
export interface PaginatedModelList {
  nextLink?: string;
  value?: Model[];
}

/** Summary of the deployments of a Model. */
export interface DeploymentSummary {
  successfulDeployments?: number;
  unsuccessfulDeployments?: number;
}

/** The operational state of a Model. */
export interface ModelOperationalState {
  deploymentSummary?: DeploymentSummary;
  endTime?: string;
  startTime?: string;
}

/** The async operation details. */
export interface AsyncOperationDetails {
  subOperationState?: string;
  subOperationType?: string;
}

/** The async operation status. */
export interface AsyncOperationStatus {
  createdTime?: string;
  endTime?: string;
  error?: ModelErrorResponse;
  id?: string;
  operationDetails?: AsyncOperationDetails;
  operationLog?: string;
  operationType?: string;
  parentRequestId?: string;
  resourceLocation?: string;
  state?: string;
}

/** Base service response shared by every compute flavour. */
export interface ServiceResponseBase {
  computeType: string;
  createdTime?: string;
  deploymentType?: string;
  description?: string;
  error?: ModelErrorResponse;
  id?: string;
  kvTags?: Record<string, string>;
  name?: string;
  operationId?: string;
  properties?: Record<string, string>;
  state?: string;
  updatedTime?: string;
}

/** A paginated list of Services. */
export interface PaginatedServiceList {
  nextLink?: string;
  value?: ServiceResponseBase[];
}

/** Keys of a deployed Service. */
export interface AuthKeys {
  primaryKey?: string;
  secondaryKey?: string;
}

/** An access token for a deployed Service. */
export interface AuthToken {
  accessToken?: string;
  expiryOn?: number;
  refreshAfter?: number;
  tokenType?: string;
}
