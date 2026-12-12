/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Model
 * Management Service (`2019-09-30`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 * The request engine, the trust-boundary guards and the operation types live
 * in the shared `@factory/core` kit, so this package only declares its surface.
 */
export { OrchidClient, createClient } from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/sdk";
export { ApiError } from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/client-impl";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/endpoints";
export {
  SecurityError,
  assertHeaderName,
  assertHeaderSafe,
  assertSafeJson,
  assertSafeKey,
  encodeSegment,
  isUnsafeSegment,
  redact,
} from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/guards";
export type {
  ArtifactDetails,
  Asset,
  AsyncOperationDetails,
  AsyncOperationStatus,
  AuthKeys,
  AuthToken,
  DatasetReference,
  DeploymentSummary,
  EndpointSpec,
  ErrorDetails,
  FetchLike,
  JsonPatchOperation,
  Model,
  ModelErrorResponse,
  ModelOperationalState,
  PaginatedAssetList,
  PaginatedModelList,
  PaginatedProfileResponseList,
  PaginatedServiceList,
  ProfileRequestBase,
  ProfileResponse,
  QueryValue,
  ServiceResponseBase,
} from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/types";
export type {
  ContainerResourceRequirements,
  CreateServiceRequest,
  EnvironmentImageAsset,
  EnvironmentImageRequest,
  ModelDockerSection,
  ModelEnvironmentDefinition,
  ModelPythonSection,
  ModelSparkSection,
  RegistryInfo,
  RegenerateServiceKeysRequest,
  SparkMavenPackage,
} from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/types-extra";
export type {
  ClientOptions,
  GetModelMetricsParams,
  GetServiceParams,
  ListAssetsParams,
  ListModelsParams,
  ListProfilesParams,
  ListServicesParams,
  RequestOptions,
  ScopeParams,
} from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/params";
