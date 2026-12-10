/**
 * TypeScript types for the Azure API Management Gateway API (2021-04-01-preview).
 *
 * Derived from the OpenAPI 3.0 document at
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-33.json`.
 */

/** Generic JSON object used where the specification keeps a free-form object. */
export type JsonObject = Record<string, unknown>;

/** Error envelope returned by the Azure Resource Manager on failure. */
export interface ErrorResponse {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorResponse[];
  innerError?: { code?: string; message?: string };
}

/** A resource location reference as returned by Azure. */
export interface ResourceLocationDataContract {
  name?: string;
  city?: string;
  district?: string;
  countryOrRegion?: string;
}

/** Base shape shared by every tracked API Management resource. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  readonly tags?: Record<string, string>;
}

/** Gateway resource as returned by the service. */
export interface GatewayContract extends Resource {
  properties?: {
    description?: string;
    locationData?: ResourceLocationDataContract;
  };
}

/** Request body for creating or updating a gateway. */
export interface GatewayContractBody {
  properties?: {
    description?: string;
    locationData?: ResourceLocationDataContract;
  };
}

/** Paged collection of gateways. */
export interface GatewayCollection {
  value?: GatewayContract[];
  nextLink?: string;
}

/** Gateway keys returned by `listKeys`. */
export interface GatewayKeysContract {
  primary?: string;
  secondary?: string;
}

/** Body for `POST .../regenerateKey`. */
export interface GatewayKeyRegenerationRequestContract {
  keyType: "primary" | "secondary";
}

/** Body for `POST .../generateToken`. */
export interface GatewayTokenRequestContract {
  keyType: "primary" | "secondary";
  expiry: string;
}

/** Shared access authorization token for a gateway. */
export interface GatewayTokenContract {
  value?: string;
}

/** Gateway hostname configuration resource. */
export interface GatewayHostnameConfigurationContract extends Resource {
  properties?: {
    hostname?: string;
    certificateId?: string;
    negotiateClientCertificate?: boolean;
    tls10Enabled?: boolean;
    tls11Enabled?: boolean;
    http2Enabled?: boolean;
  };
}

/** Request body for gateway hostname configuration create/update. */
export interface GatewayHostnameConfigurationContractBody {
  properties?: {
    hostname?: string;
    certificateId?: string;
    negotiateClientCertificate?: boolean;
    tls10Enabled?: boolean;
    tls11Enabled?: boolean;
    http2Enabled?: boolean;
  };
}

/** Paged collection of gateway hostname configurations. */
export interface GatewayHostnameConfigurationCollection {
  value?: GatewayHostnameConfigurationContract[];
  nextLink?: string;
}

/** Association payload used when attaching an API to a gateway. */
export interface AssociationContract {
  properties?: { provisioningState?: string };
}

/** API resource as returned by the service. */
export interface ApiContract extends Resource {
  properties?: JsonObject;
}

/** Paged collection of APIs. */
export interface ApiCollection {
  value?: ApiContract[];
  nextLink?: string;
}

/** Gateway certificate authority resource. */
export interface GatewayCertificateAuthorityContract extends Resource {
  properties?: {
    isTrusted?: boolean;
  };
}

/** Request body for gateway certificate authority create/update. */
export interface GatewayCertificateAuthorityContractBody {
  properties?: {
    isTrusted?: boolean;
  };
}

/** Paged collection of gateway certificate authorities. */
export interface GatewayCertificateAuthorityCollection {
  value?: GatewayCertificateAuthorityContract[];
  nextLink?: string;
}

/**
 * OData query options accepted by every list operation.
 *
 * The index signature keeps the object assignable to the transport's generic
 * query record while still documenting the well-known OData parameters.
 */
export type ListQuery = {
  $filter?: string;
  $top?: number;
  $skip?: number;
  apiVersion?: string;
  [key: string]: string | number | boolean | undefined;
};

/** Any JSON-serialisable request body. */
export type RequestBody = JsonObject | string | number | boolean | unknown[];
