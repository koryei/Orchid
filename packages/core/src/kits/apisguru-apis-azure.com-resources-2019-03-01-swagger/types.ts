/**
 * Public type surface of the Azure Resource Management SDK.
 *
 * The per-call option bags and the response envelopes are shared: the SDK
 * client and the MCP server both read them, so they live in `@factory/core`.
 */
import type { FetchLike } from "./transport";

export type { FetchLike };

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Extended generic resource as used by `/resources` endpoints. */
export interface GenericResource extends Resource {
  readonly kind?: string;
  readonly managedBy?: string;
  readonly identity?: JsonObject;
  readonly plan?: JsonObject;
  readonly sku?: JsonObject;
  readonly properties?: JsonObject;
}

/** Resource group representation. */
export interface ResourceGroup {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly managedBy?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: { readonly provisioningState?: string };
}

/** Resource group information accepted by PATCH. */
export interface ResourceGroupPatchable {
  readonly name?: string;
  readonly managedBy?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: { readonly provisioningState?: string };
}

/** Deployment information. */
export interface DeploymentExtended extends Resource {
  readonly properties?: JsonObject;
}

/** Deployment request payload. */
export interface Deployment {
  readonly location?: string;
  readonly properties: JsonObject;
}

/** List of deployments. */
export interface DeploymentListResult {
  readonly value?: DeploymentExtended[];
  readonly nextLink?: string;
}

/** Deployment operation information. */
export interface DeploymentOperation {
  readonly id?: string;
  readonly operationId?: string;
  readonly properties?: JsonObject;
}

/** List of deployment operations. */
export interface DeploymentOperationsListResult {
  readonly value?: DeploymentOperation[];
  readonly nextLink?: string;
}

/** Result of a template hash calculation. */
export interface TemplateHashResult {
  readonly minifiedTemplate?: string;
  readonly templateHash?: string;
}

/** Result of a deployment export. */
export interface DeploymentExportResult {
  readonly template?: JsonObject;
}

/** Result of a deployment validation. */
export interface DeploymentValidateResult {
  readonly error?: JsonObject;
  readonly properties?: JsonObject;
}

/** Result of exporting a resource group as a template. */
export interface ResourceGroupExportResult {
  readonly error?: JsonObject;
  readonly template?: JsonObject;
}

/** Result of listing resource providers. */
export interface ProviderListResult {
  readonly value?: JsonObject[];
  readonly nextLink?: string;
}

/** Result of listing resource groups. */
export interface ResourceGroupListResult {
  readonly value?: ResourceGroup[];
  readonly nextLink?: string;
}

/** Result of listing resources. */
export interface ResourceListResult {
  readonly value?: GenericResource[];
  readonly nextLink?: string;
}

/** Result of listing Microsoft.Resources operations. */
export interface OperationListResult {
  readonly value?: JsonObject[];
  readonly nextLink?: string;
}

/** Tag details. */
export interface TagDetails {
  readonly id?: string;
  readonly tagName?: string;
  readonly count?: { readonly type?: string; readonly value?: number };
  readonly values?: TagValue[];
}

/** Tag value. */
export interface TagValue {
  readonly id?: string;
  readonly tagValue?: string;
  readonly count?: { readonly type?: string; readonly value?: number };
}

/** Result of listing subscription tags. */
export interface TagsListResult {
  readonly value?: TagDetails[];
  readonly nextLink?: string;
}

/** Parameters for moving resources across resource groups. */
export interface ResourcesMoveInfo {
  readonly resources?: string[];
  readonly targetResourceGroup?: string;
}

/** Parameters for exporting a resource group template. */
export interface ExportTemplateRequest {
  readonly resources?: string[];
  readonly options?: string;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when an operation omits it. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * Single-flight OAuth token source. Concurrent requests share one refresh so
   * a token rotation race can never fan out into parallel refreshes.
   */
  tokenProvider?: () => Promise<string>;
  /** Default `api-version` query value (defaults to `2019-03-01`). */
  apiVersion?: string;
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
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Per-call options for operations scoped to a subscription. */
export interface SubscriptionOptions extends RequestOptions {
  readonly subscriptionId?: string;
}

/** Options for paged list operations. */
export interface ListOptions extends SubscriptionOptions {
  readonly filter?: string;
  readonly expand?: string;
  readonly top?: number;
}

/** Options for operations scoped to a deployment. */
export interface DeploymentOptions extends SubscriptionOptions {
  readonly deploymentName: string;
}

/** Options for operations scoped to a resource group and deployment. */
export interface ResourceGroupDeploymentOptions extends DeploymentOptions {
  readonly resourceGroupName: string;
}

/** Options for operations scoped to a deployment operation. */
export interface DeploymentOperationOptions extends DeploymentOptions {
  readonly operationId: string;
}

/** Options for operations scoped to a resource group deployment operation. */
export interface ResourceGroupDeploymentOperationOptions extends ResourceGroupDeploymentOptions {
  readonly operationId: string;
}

/** Options for operations scoped to a resource group. */
export interface ResourceGroupOptions extends SubscriptionOptions {
  readonly resourceGroupName: string;
}

/** Options for operations scoped to a single nested resource. */
export interface NestedResourceOptions extends ResourceGroupOptions {
  readonly resourceProviderNamespace: string;
  readonly parentResourcePath: string;
  readonly resourceType: string;
  readonly resourceName: string;
}

/** Options for operations addressed by a fully qualified resource id. */
export interface ResourceIdOptions extends RequestOptions {
  readonly resourceId: string;
}

/** Options for operations scoped to a tag name. */
export interface TagOptions extends SubscriptionOptions {
  readonly tagName: string;
}

/** Options for operations scoped to a tag value. */
export interface TagValueOptions extends TagOptions {
  readonly tagValue: string;
}

/** Options for operations scoped to a resource provider namespace. */
export interface ProviderOptions extends SubscriptionOptions {
  readonly resourceProviderNamespace: string;
  readonly expand?: string;
}

/** Options for operations scoped to a source resource group move. */
export interface MoveResourcesOptions extends SubscriptionOptions {
  readonly sourceResourceGroupName: string;
}
