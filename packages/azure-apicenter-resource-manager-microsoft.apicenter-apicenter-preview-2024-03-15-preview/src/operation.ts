/**
 * Shared request primitives for the Azure API Center resource manager SDK.
 */
import { assertPathParam } from "./guard";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A raw operation invocation. */
export interface OperationRequest {
  /** Values for the `{placeholder}` segments of the path template. */
  pathParams?: object;
  /** Extra query parameters (`api-version` defaults to the client value). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers (`undefined` values are dropped). */
  headers?: Record<string, string | undefined>;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Shared per-call options. */
export interface CallParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Options of paged list operations (`$filter` support). */
export interface ListParams extends CallParams {
  /** OData filter expression. */
  filter?: string;
}

/** Options of operations returning the `ETag` response header. */
export interface EntityOptions extends CallParams {
  /** `If-Match` header for optimistic concurrency. */
  ifMatch?: string;
  /** `If-None-Match` header for optimistic concurrency. */
  ifNoneMatch?: string;
}

/** Scope of a subscription-level operation. */
export interface SubscriptionScope {
  readonly subscriptionId: string;
}

/** Scope of a resource-group-level operation. */
export interface ResourceGroupScope extends SubscriptionScope {
  readonly resourceGroupName: string;
}

/** Scope of a service-level operation. */
export interface ServiceScope extends ResourceGroupScope {
  readonly serviceName: string;
}

/** Scope of a workspace-level operation. */
export interface WorkspaceScope extends ServiceScope {
  readonly workspaceName: string;
}

/** Scope of an API-level operation. */
export interface ApiScope extends WorkspaceScope {
  readonly apiName: string;
}

/** Scope of a deployment-level operation. */
export interface DeploymentScope extends ApiScope {
  readonly deploymentName: string;
}

/** Scope of an API version-level operation. */
export interface VersionScope extends ApiScope {
  readonly versionName: string;
}

/** Scope of an API definition-level operation. */
export interface DefinitionScope extends VersionScope {
  readonly definitionName: string;
}

/** Scope of an environment-level operation. */
export interface EnvironmentScope extends WorkspaceScope {
  readonly environmentName: string;
}

/** Scope of a soft-deleted service operation. */
export interface DeletedServiceScope extends ResourceGroupScope {
  readonly deletedServiceName: string;
}

/** Scope of a metadata schema operation. */
export interface MetadataSchemaScope extends ServiceScope {
  readonly metadataSchemaName: string;
}

/**
 * Replace every `{name}` placeholder in a path template with its encoded value.
 *
 * Values are validated first, so a hostile value cannot introduce a path
 * traversal segment, a control character or a second path separator.
 */
export function fillPath(template: string, params: object = {}): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(assertPathParam(name, value));
  });
}
