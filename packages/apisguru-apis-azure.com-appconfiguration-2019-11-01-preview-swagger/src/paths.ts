/** Path templates and defaults shared by the SDK route table and the MCP server. */

/** Provider-level operations path. */
export const OPS = "/providers/Microsoft.AppConfiguration/operations";

/** Subscription-scoped provider prefix. */
export const PROVIDER = "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration";

/** Subscription-scoped configuration store collection. */
export const STORES = `${PROVIDER}/configurationStores`;

/** Resource-group-scoped configuration store collection. */
export const GROUP_STORES = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores`;

/** A single configuration store. */
export const STORE = `${GROUP_STORES}/{configStoreName}`;

/** Private endpoint connections of a configuration store. */
export const CONNECTIONS = `${STORE}/privateEndpointConnections`;

/** A single private endpoint connection. */
export const CONNECTION = `${CONNECTIONS}/{privateEndpointConnectionName}`;

/** Private link resources of a configuration store. */
export const LINKS = `${STORE}/privateLinkResources`;

/** Default ARM management endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default API version of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2019-11-01-preview";
