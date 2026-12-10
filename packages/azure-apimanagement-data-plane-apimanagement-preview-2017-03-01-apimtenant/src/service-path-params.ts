/**
 * Path parameter shapes shared by the operations of the Azure API Management
 * tenant API.
 */

/** Path parameters of the tenant access operations (`/tenant/{accessName}`). */
export interface AccessPathParams {
  /** The identifier of the Access configuration. */
  accessName: "access" | string;
}

/** Path parameters of the tenant configuration operations (`/tenant/{configurationName}`). */
export interface ConfigurationPathParams {
  /** The identifier of the Git Configuration Operation. */
  configurationName: "configuration" | string;
}
