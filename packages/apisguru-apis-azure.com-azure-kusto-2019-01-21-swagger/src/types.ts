/** Public type surface of the Kusto SDK (erased at build time). */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The resource model shared by every Kusto resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An error response from Kusto. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Envelope of a Kusto error response. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Azure SKU definition. */
export interface AzureSku {
  readonly name: string;
  readonly tier: string;
  readonly capacity?: number;
}

/** Azure capacity definition. */
export interface AzureCapacity {
  readonly minimum: number;
  readonly maximum: number;
  readonly default: number;
  readonly scaleType: string;
}

/** Azure resource SKU definition. */
export interface AzureResourceSku {
  readonly capacity?: AzureCapacity;
  readonly resourceType?: string;
  readonly sku?: AzureSku;
}

/** A REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: Readonly<Record<string, string>>;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Result of the operations list request. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Kusto cluster properties. */
export interface ClusterProperties {
  readonly state?: string;
  readonly provisioningState?: string;
  readonly uri?: string;
  readonly dataIngestionUri?: string;
  readonly trustedExternalTenants?: readonly { readonly value?: string }[];
}

/** A Kusto cluster. */
export interface Cluster extends Resource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku: AzureSku;
  readonly properties?: ClusterProperties;
}

/** A Kusto cluster update payload. */
export interface ClusterUpdate extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku?: AzureSku;
  readonly properties?: ClusterProperties;
}

/** The list Kusto clusters response. */
export interface ClusterListResult {
  readonly value?: readonly Cluster[];
}

/** Cluster name availability request. */
export interface ClusterCheckNameRequest {
  readonly name: string;
  readonly type: string;
}

/** Database name availability request. */
export interface DatabaseCheckNameRequest {
  readonly name: string;
  readonly type: string;
}

/** Data connection name availability request. */
export interface DataConnectionCheckNameRequest {
  readonly name: string;
  readonly type: string;
}

/** The result of a name availability request. */
export interface CheckNameResult {
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** The list of SKUs available for a new cluster. */
export interface ListSkusResult {
  readonly value?: readonly AzureSku[];
}

/** The list of SKUs available for an existing cluster. */
export interface ListResourceSkusResult {
  readonly value?: readonly AzureResourceSku[];
}

/** Kusto database statistics. */
export interface DatabaseStatistics {
  readonly size?: number;
}

/** Kusto database properties. */
export interface DatabaseProperties {
  readonly softDeletePeriod?: string;
  readonly hotCachePeriod?: string;
  readonly statistics?: DatabaseStatistics;
  readonly provisioningState?: string;
}

/** A Kusto database. */
export interface Database extends Resource {
  readonly location?: string;
  readonly properties?: DatabaseProperties;
}

/** A Kusto database update payload. */
export interface DatabaseUpdate extends Resource {
  readonly location?: string;
  readonly properties?: DatabaseProperties;
}

/** The list Kusto databases response. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** A database principal. */
export interface DatabasePrincipal {
  readonly name: string;
  readonly role: string;
  readonly type: string;
  readonly fqn?: string;
  readonly email?: string;
  readonly appId?: string;
}

/** Payload adding or removing database principals. */
export interface DatabasePrincipalListRequest {
  readonly value?: readonly DatabasePrincipal[];
}

/** The list Kusto database principals response. */
export interface DatabasePrincipalListResult {
  readonly value?: readonly DatabasePrincipal[];
}

/** A Kusto data connection. */
export interface DataConnection extends Resource {
  readonly location?: string;
  readonly kind: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** The list Kusto data connections response. */
export interface DataConnectionListResult {
  readonly value?: readonly DataConnection[];
}

/** A data connection validation request. */
export interface DataConnectionValidation {
  readonly dataConnectionName?: string;
  readonly properties?: DataConnection;
}

/** One data connection validation error. */
export interface DataConnectionValidationResult {
  readonly errorMessage?: string;
}

/** The data connection validation response. */
export interface DataConnectionValidationListResult {
  readonly value?: readonly DataConnectionValidationResult[];
}

/** Supplies OAuth2 bearer tokens, optionally forcing a refresh after a 401. */
export interface TokenProvider {
  /** Resolve the current token; `forceRefresh` asks for a brand new one. */
  getToken(options?: { readonly forceRefresh?: boolean }): Promise<string>;
}

/** Constructor options for {@link KustoClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-01-21`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** OAuth2 token source with single-flight refresh support (wins over `token`). */
  tokenProvider?: TokenProvider;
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}
