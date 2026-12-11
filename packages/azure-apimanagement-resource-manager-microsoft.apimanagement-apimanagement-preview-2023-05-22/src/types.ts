/**
 * Type definitions for the Azure API Management Backend API (2023-05-01-preview).
 *
 * The shapes mirror the OpenAPI document at
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-22.json`.
 */

/** Credentials a backend may present to the upstream service. */
export interface BackendCredentialsContract {
  /** Client certificate thumbprints. */
  certificate?: string[];
  /** Header names mapped to their values. */
  header?: Record<string, string[]>;
  /** Query parameter names mapped to their values. */
  query?: Record<string, string[]>;
  /** Authorization scheme and parameter. */
  authorization?: {
    scheme?: string;
    parameter?: string;
  };
}

/** TLS validation settings for a backend. */
export interface BackendTlsProperties {
  validateCertificateChain?: boolean;
  validateCertificateName?: boolean;
}

/** Proxy configuration for a backend. */
export interface BackendProxyContract {
  url?: string;
  username?: string;
  password?: string;
}

/** Properties of a backend entity. */
export interface BackendProperties {
  title?: string;
  description?: string;
  /** Runtime URL of the backend. */
  url: string;
  /** Protocol used, e.g. `http`. */
  protocol?: string;
  tls?: BackendTlsProperties;
  proxy?: BackendProxyContract;
  credentials?: BackendCredentialsContract;
  /** Properties passed to the backend as `x-ms-backend-*` headers. */
  properties?: Record<string, unknown>;
}

/** A backend entity as returned by the service. */
export interface BackendContract {
  id?: string;
  name?: string;
  type?: string;
  properties: BackendProperties;
}

/** Parameters accepted when creating or updating a backend. */
export interface BackendUpdateParameters {
  title?: string;
  description?: string;
  url?: string;
  protocol?: string;
  tls?: BackendTlsProperties;
  proxy?: BackendProxyContract;
  credentials?: BackendCredentialsContract;
  properties?: Record<string, unknown>;
}

/** Request body of the reconnect operation. */
export interface BackendReconnectContract {
  /** Duration after which the connection is re-established, e.g. `PT2M`. */
  after?: string;
}

/** A paged collection of backends. */
export interface BackendCollection {
  value: BackendContract[];
  nextLink?: string;
}

/** Standard error payload returned by Azure Resource Manager. */
export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    target?: string;
    details?: ErrorResponse[];
  };
}

/** Query options accepted by the backend list operation. */
export interface ListBackendsOptions {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Extra header options shared by the mutating operations. */
export interface MutationOptions {
  /** `If-Match` header; `*` targets any current entity state. */
  ifMatch?: string;
}
