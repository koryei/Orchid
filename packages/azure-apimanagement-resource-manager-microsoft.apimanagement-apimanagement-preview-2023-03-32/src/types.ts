/**
 * Wire types for the Azure API Management private endpoint connection
 * API (version 2023-03-01-preview).
 *
 * Mirrors the shapes referenced by
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-32.json`
 * (ARM resource-management `privatelinks.json`).
 */

/** ARM error body returned on the `default` response of every operation. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
    readonly details?: ReadonlyArray<{ readonly code?: string; readonly message?: string }>;
  };
}

/** Identity of the private endpoint that opened the connection. */
export interface PrivateEndpoint {
  readonly id?: string;
}

/** A group of private link resources and the state of the approval. */
export interface PrivateLinkServiceConnectionState {
  readonly status?: string;
  readonly description?: string;
  readonly actionsRequired?: string;
}

/** A single private endpoint connection on an API Management service. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly privateEndpoint?: PrivateEndpoint;
    readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
    readonly provisioningState?: string;
  };
}

/** Paged list of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  readonly value?: ReadonlyArray<PrivateEndpointConnection>;
  readonly nextLink?: string;
}

/** Request body accepted by create-or-update. */
export interface PrivateEndpointConnectionRequest {
  readonly id?: string;
  readonly properties?: {
    readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
    readonly privateEndpoint?: PrivateEndpoint;
    readonly provisioningState?: string;
  };
}

/** A private link resource exposed by the service. */
export interface PrivateLinkResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly groupId?: string;
    readonly requiredMembers?: ReadonlyArray<string>;
    readonly requiredZoneNames?: ReadonlyArray<string>;
  };
}

/** Paged list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly value?: ReadonlyArray<PrivateLinkResource>;
  readonly nextLink?: string;
}

/** Path parameters shared by every operation of this API. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}
