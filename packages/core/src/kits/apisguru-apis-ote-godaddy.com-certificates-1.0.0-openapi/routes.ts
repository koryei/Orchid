/**
 * Route table of the GoDaddy Certificates API.
 *
 * Every operation is one short row: `<METHOD> <path>|<operationId>|<arg spec>...`.
 * Arg specs are positional: `p:name` path parameter, `q:name` query parameter,
 * `s:key,key` query keys spread from an options object, `b` JSON body and `m`
 * for the `X-Market-Id` header taken from the call options. The SDK manifest,
 * the client methods and the MCP tools are all generated from these rows.
 */
import type {
  Certificate,
  CertificateAction,
  CertificateBundle,
  CertificateCallback,
  CertificateCreate,
  CertificateDetailV2,
  CertificateEmailHistory,
  CertificateIdentifier,
  CertificateReissue,
  CertificateRenew,
  CertificateRevoke,
  CertificateSiteSeal,
  CertificateSummariesV2,
  DomainVerificationDetail,
  DomainVerificationSummary,
  EndpointSpec,
  ExternalAccountBinding,
  MarketOptions,
  PaginationParams,
  QueryValue,
  RequestOptions,
  SiteSealParams,
} from "./types";

/** One parsed route row. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly specs: readonly string[];
}

/** Typed method surface generated from the route table. */
export interface RouteMethods {
  certificateCreate(body: CertificateCreate, options?: MarketOptions): Promise<CertificateIdentifier>;
  certificateValidate(body: CertificateCreate, options?: MarketOptions): Promise<void>;
  certificateGet(certificateId: string, options?: RequestOptions): Promise<Certificate>;
  certificateActionRetrieve(certificateId: string, options?: RequestOptions): Promise<CertificateAction[]>;
  certificateCallbackDelete(certificateId: string, options?: RequestOptions): Promise<void>;
  certificateCallbackGet(certificateId: string, options?: RequestOptions): Promise<CertificateCallback>;
  certificateCallbackReplace(
    certificateId: string,
    callbackUrl: string,
    options?: RequestOptions
  ): Promise<void>;
  certificateCancel(certificateId: string, options?: RequestOptions): Promise<void>;
  certificateDownload(certificateId: string, options?: RequestOptions): Promise<CertificateBundle>;
  certificateEmailHistory(
    certificateId: string,
    options?: RequestOptions
  ): Promise<CertificateEmailHistory>;
  certificateAlternateEmailAddress(
    certificateId: string,
    emailAddress: string,
    options?: RequestOptions
  ): Promise<CertificateEmailHistory>;
  certificateResendEmail(
    certificateId: string,
    emailId: string,
    options?: RequestOptions
  ): Promise<void>;
  certificateResendEmailAddress(
    certificateId: string,
    emailId: string,
    emailAddress: string,
    options?: RequestOptions
  ): Promise<void>;
  certificateReissue(
    certificateId: string,
    body: CertificateReissue,
    options?: RequestOptions
  ): Promise<void>;
  certificateRenew(certificateId: string, body: CertificateRenew, options?: RequestOptions): Promise<void>;
  certificateRevoke(certificateId: string, body: CertificateRevoke, options?: RequestOptions): Promise<void>;
  certificateSitesealGet(
    certificateId: string,
    params?: SiteSealParams,
    options?: RequestOptions
  ): Promise<CertificateSiteSeal>;
  certificateVerifydomaincontrol(certificateId: string, options?: RequestOptions): Promise<void>;
  certificateGetEntitlement(
    entitlementId: string,
    latest?: boolean,
    options?: RequestOptions
  ): Promise<Certificate[]>;
  certificateDownloadEntitlement(
    entitlementId: string,
    options?: RequestOptions
  ): Promise<CertificateBundle>;
  getCustomerCertificatesByCustomerId(
    customerId: string,
    params?: PaginationParams,
    options?: RequestOptions
  ): Promise<CertificateSummariesV2>;
  getAcmeExternalAccountBinding(
    customerId: string,
    options?: RequestOptions
  ): Promise<ExternalAccountBinding>;
  getCertificateDetailByCertIdentifier(
    customerId: string,
    certificateId: string,
    options?: RequestOptions
  ): Promise<CertificateDetailV2>;
  getDomainInformationByCertificateId(
    customerId: string,
    certificateId: string,
    options?: RequestOptions
  ): Promise<DomainVerificationSummary[]>;
  getDomainDetailsByDomain(
    customerId: string,
    certificateId: string,
    domain: string,
    options?: RequestOptions
  ): Promise<DomainVerificationDetail>;
}

/** The row list, one string per OpenAPI operation. */
export const ROWS: readonly string[] = [
  "POST /v1/certificates|certificate_create|b|m",
  "POST /v1/certificates/validate|certificate_validate|b|m",
  "GET /v1/certificates/{certificateId}|certificate_get|p:certificateId",
  "GET /v1/certificates/{certificateId}/actions|certificate_action_retrieve|p:certificateId",
  "DELETE /v1/certificates/{certificateId}/callback|certificate_callback_delete|p:certificateId",
  "GET /v1/certificates/{certificateId}/callback|certificate_callback_get|p:certificateId",
  "PUT /v1/certificates/{certificateId}/callback|certificate_callback_replace|p:certificateId|q:callbackUrl",
  "POST /v1/certificates/{certificateId}/cancel|certificate_cancel|p:certificateId",
  "GET /v1/certificates/{certificateId}/download|certificate_download|p:certificateId",
  "GET /v1/certificates/{certificateId}/email/history|certificate_email_history|p:certificateId",
  "POST /v1/certificates/{certificateId}/email/resend/{emailAddress}|certificate_alternate_email_address|p:certificateId|p:emailAddress",
  "POST /v1/certificates/{certificateId}/email/{emailId}/resend|certificate_resend_email|p:certificateId|p:emailId",
  "POST /v1/certificates/{certificateId}/email/{emailId}/resend/{emailAddress}|certificate_resend_email_address|p:certificateId|p:emailId|p:emailAddress",
  "POST /v1/certificates/{certificateId}/reissue|certificate_reissue|p:certificateId|b",
  "POST /v1/certificates/{certificateId}/renew|certificate_renew|p:certificateId|b",
  "POST /v1/certificates/{certificateId}/revoke|certificate_revoke|p:certificateId|b",
  "GET /v1/certificates/{certificateId}/siteSeal|certificate_siteseal_get|p:certificateId|s:theme,locale",
  "POST /v1/certificates/{certificateId}/verifyDomainControl|certificate_verifydomaincontrol|p:certificateId",
  "GET /v2/certificates|certificate_get_entitlement|q:entitlementId|q:latest",
  "GET /v2/certificates/download|certificate_download_entitlement|q:entitlementId",
  "GET /v2/customers/{customerId}/certificates|getCustomerCertificatesByCustomerId|p:customerId|s:offset,limit",
  "GET /v2/customers/{customerId}/certificates/acme/externalAccountBinding|getAcmeExternalAccountBinding|p:customerId",
  "GET /v2/customers/{customerId}/certificates/{certificateId}|getCertificateDetailByCertIdentifier|p:customerId|p:certificateId",
  "GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications|getDomainInformationByCertificateId|p:customerId|p:certificateId",
  "GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}|getDomainDetailsByDomain|p:customerId|p:certificateId|p:domain",
];

/** The rows, parsed once into method, path, operation id and arg specs. */
export const ROUTES: readonly Route[] = ROWS.map((row) => {
  const [head = "", operationId = "", ...specs] = row.split("|");
  const [method = "GET", path = "/"] = head.split(" ");
  return { method, path, operationId, specs };
});

/** 100% of the operations defined in the OpenAPI document (25 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

/** Arguments accepted by one generated route method. */
export interface RouteArgs {
  readonly pathParams: Record<string, string | number>;
  readonly query: Record<string, QueryValue>;
  readonly body: unknown;
  readonly headers: Record<string, string | undefined>;
  readonly signal: AbortSignal | undefined;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Collect positional arguments into the request parts described by a row. */
export function routeArgs(route: Route, args: readonly unknown[]): RouteArgs {
  const pathParams: Record<string, string | number> = {};
  const query: Record<string, QueryValue> = {};
  const headers: Record<string, string | undefined> = {};
  let body: unknown;
  let market: unknown;
  route.specs.forEach((spec, index) => {
    const value = args[index];
    const [kind = "", names = ""] = spec.split(":");
    if (kind === "p") {
      pathParams[names] = value as string;
    } else if (kind === "q") {
      query[names] = value as QueryValue;
    } else if (kind === "s") {
      for (const key of names.split(",")) {
        query[key] = isObject(value) ? (value[key] as QueryValue) : undefined;
      }
    } else if (kind === "b") {
      body = value;
    } else {
      market = value;
    }
  });
  const options = args[route.specs.length] as
    | { signal?: AbortSignal }
    | undefined;
  if (isObject(market) && typeof market.marketId === "string") {
    headers["X-Market-Id"] = market.marketId;
  }
  return { pathParams, query, body, headers, signal: options?.signal };
}

/** `certificate_get` -> `certificateGet`. */
export function camel(name: string): string {
  return name.replace(/_([a-z])/g, (_match: string, letter: string) => letter.toUpperCase());
}

/** One executable route method bound to a request pipeline. */
export type RouteHandler = (...args: unknown[]) => Promise<unknown>;

/** Sends one assembled request through the hardened pipeline. */
export type RouteSend = (method: string, template: string, args: RouteArgs) => Promise<unknown>;

/** Build the runtime implementation of one route from its arg specs. */
export function bindRoute(route: Route, send: RouteSend): RouteHandler {
  return (...args: unknown[]): Promise<unknown> => send(route.method, route.path, routeArgs(route, args));
}

/** Install every route method on a target object under its camel-cased name. */
export function installRoutes(target: object, send: RouteSend): void {
  for (const route of ROUTES) {
    Object.assign(target, { [camel(route.operationId)]: bindRoute(route, send) });
  }
}

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
