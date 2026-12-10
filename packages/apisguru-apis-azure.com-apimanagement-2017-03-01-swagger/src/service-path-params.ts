/**
 * Path parameter shapes shared by every operation of the Azure API Management
 * REST API. `subscriptionId` may be omitted when the client holds a default.
 */

/** The Api Management service coordinates shared by every operation. */
export interface ServicePathParams {
  /** Subscription id; falls back to the client-level `subscriptionId` when omitted. */
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters of the operations bound to a single policy. */
export interface PolicyPathParams extends ServicePathParams {
  policyId: string;
}
