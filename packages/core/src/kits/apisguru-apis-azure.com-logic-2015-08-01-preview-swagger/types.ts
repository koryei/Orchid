/**
 * Transport-level types of the Azure Logic Apps Resource Provider kit: the
 * endpoint manifest row, the path parameter bags and the client options.
 */
import type { IntegrationAccountParams, ResourceGroupParams } from "./types-params";

export type { IntegrationAccountParams, ResourceGroupParams } from "./types-params";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path parameters of the integration account agreement operations. */
export interface AgreementParams extends IntegrationAccountParams {
  agreementName: string;
}

/** Path parameters of the integration account certificate operations. */
export interface CertificateParams extends IntegrationAccountParams {
  certificateName: string;
}

/** Path parameters of the integration account map operations. */
export interface MapParams extends IntegrationAccountParams {
  mapName: string;
}

/** Path parameters of the integration account partner operations. */
export interface PartnerParams extends IntegrationAccountParams {
  partnerName: string;
}

/** Path parameters of the integration account schema operations. */
export interface SchemaParams extends IntegrationAccountParams {
  schemaName: string;
}

/** Pagination and filtering query parameters of the list operations. */
export interface ListQueryParams {
  /** The number of items to be included in the result. */
  top?: number;
  /** The filter to apply on the operation. */
  filter?: string;
}

/** Options accepted by the subscription scoped integration account list. */
export interface IntegrationAccountsListBySubscriptionParams extends ListQueryParams {
  subscriptionId: string;
}

/** Options accepted by the resource-group scoped integration account list. */
export interface IntegrationAccountsListByResourceGroupParams extends ResourceGroupParams, ListQueryParams {}

/** Options accepted by the integration account agreement list. */
export interface IntegrationAccountAgreementsListParams extends IntegrationAccountParams, ListQueryParams {}

/** Options accepted by the integration account certificate list. */
export interface IntegrationAccountCertificatesListParams extends IntegrationAccountParams, ListQueryParams {}

/** Options accepted by the integration account map list. */
export interface IntegrationAccountMapsListParams extends IntegrationAccountParams, ListQueryParams {}

/** Options accepted by the integration account partner list. */
export interface IntegrationAccountPartnersListParams extends IntegrationAccountParams, ListQueryParams {}

/** Options accepted by the integration account schema list. */
export interface IntegrationAccountSchemasListParams extends IntegrationAccountParams, ListQueryParams {}

/** Body of the integration account callback URL request. */
export interface ListCallbackUrlParameters {
  /** The expiry time. */
  NotAfter?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
