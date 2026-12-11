/**
 * Zero-dependency TypeScript SDK for the Azure App Configuration management API
 * (`apisguru-apis-azure.com-appconfiguration-2019-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL` and `AbortController`. Every
 * operation is one row of the compact route table in `./engine`, so the
 * minified gzipped bundle stays far below 5 KB.
 */

import { Engine, ROUTES } from "./engine";
import type {
  ApiKey,
  ApiKeyListResult,
  CheckNameAvailabilityParameters,
  ClientOptions,
  ConfigurationStore,
  ConfigurationStoreListResult,
  ConfigurationStoreUpdateParameters,
  KeyValue,
  ListKeyValueParameters,
  NameAvailabilityStatus,
  OperationDefinitionListResult,
  PrivateEndpointConnection,
  PrivateEndpointConnectionListResult,
  PrivateLinkResource,
  PrivateLinkResourceListResult,
  QueryValue,
  RegenerateKeyParameters,
  RequestOptions,
  SkipTokenParams,
} from "./models";

export * from "./models";
export { Engine } from "./engine";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the App Configuration OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => ({
  method: route[1],
  path: route[4],
  operationId: route[5],
}));

/**
 * Operation surface of the client: one typed method per OpenAPI operation.
 * Declared as an interface so the runtime stays a compact dispatcher.
 */
export interface AppConfigurationClient {
  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL;
  listOperations(params?: SkipTokenParams, options?: RequestOptions): Promise<OperationDefinitionListResult>;
  checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityParameters,
    options?: RequestOptions
  ): Promise<NameAvailabilityStatus>;
  listConfigurationStores(
    subscriptionId: string,
    params?: SkipTokenParams,
    options?: RequestOptions
  ): Promise<ConfigurationStoreListResult>;
  listConfigurationStoresByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params?: SkipTokenParams,
    options?: RequestOptions
  ): Promise<ConfigurationStoreListResult>;
  getConfigurationStore(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    options?: RequestOptions
  ): Promise<ConfigurationStore>;
  createConfigurationStore(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    body: ConfigurationStore,
    options?: RequestOptions
  ): Promise<ConfigurationStore>;
  updateConfigurationStore(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    body: ConfigurationStoreUpdateParameters,
    options?: RequestOptions
  ): Promise<ConfigurationStore>;
  deleteConfigurationStore(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    options?: RequestOptions
  ): Promise<void>;
  listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    params?: SkipTokenParams,
    options?: RequestOptions
  ): Promise<ApiKeyListResult>;
  regenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    body: RegenerateKeyParameters,
    options?: RequestOptions
  ): Promise<ApiKey>;
  listKeyValue(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    body: ListKeyValueParameters,
    options?: RequestOptions
  ): Promise<KeyValue>;
  listPrivateEndpointConnections(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    options?: RequestOptions
  ): Promise<PrivateEndpointConnectionListResult>;
  getPrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    privateEndpointConnectionName: string,
    options?: RequestOptions
  ): Promise<PrivateEndpointConnection>;
  createOrUpdatePrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    privateEndpointConnectionName: string,
    body: PrivateEndpointConnection,
    options?: RequestOptions
  ): Promise<PrivateEndpointConnection>;
  deletePrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    privateEndpointConnectionName: string,
    options?: RequestOptions
  ): Promise<void>;
  listPrivateLinkResources(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    options?: RequestOptions
  ): Promise<PrivateLinkResourceListResult>;
  getPrivateLinkResource(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    groupName: string,
    options?: RequestOptions
  ): Promise<PrivateLinkResource>;
}

/** Client constructor; `new AppConfigurationClient(options)` is the public API. */
export const AppConfigurationClient: new (options?: ClientOptions) => AppConfigurationClient =
  Engine as unknown as new (options?: ClientOptions) => AppConfigurationClient;

/** Convenience factory mirroring `new AppConfigurationClient(options)`. */
export function createClient(options: ClientOptions = {}): AppConfigurationClient {
  return new AppConfigurationClient(options);
}
