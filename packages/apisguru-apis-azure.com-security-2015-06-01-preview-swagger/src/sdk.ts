/**
 * Zero-dependency TypeScript SDK for the Azure Security Center management API
 * (`apisguru-apis-azure.com-security-2015-06-01-preview-swagger`).
 *
 * The transport, hardening primitives and the table-driven operation
 * installer live in `@factory/core`; this package only declares its operation
 * table ({@link ROWS}) and the typed surface derived from it.
 */
import {
  AscTransport,
  ascEndpointSpecs,
  ascInstallOperations,
  ascOperationName,
  ascPathParameters,
  type AscEndpointSpec,
} from "@factory/core";
import { ROWS } from "./endpoints";
import type {
  ClientOptions,
  EndpointSpec,
  ODataParams,
  RequestOptions,
} from "./types";

/** 100% of the operations defined in the Security Center OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ascEndpointSpecs(ROWS);

/** `Alerts_List` -> `alertsList` (the generated method name). */
export const operationName = ascOperationName;

/** Path parameter names of a template, in order. */
export const pathParameters = ascPathParameters;

/** Typed operation methods generated from {@link ROWS}. */
export interface SecurityCenterClient {
  operationsList(options?: RequestOptions): Promise<unknown>;
  alertsList(subscriptionId: string, params?: ODataParams, options?: RequestOptions): Promise<unknown>;
  allowedConnectionsList(subscriptionId: string, options?: RequestOptions): Promise<unknown>;
  discoveredSecuritySolutionsList(subscriptionId: string, options?: RequestOptions): Promise<unknown>;
  externalSecuritySolutionsList(subscriptionId: string, options?: RequestOptions): Promise<unknown>;
  jitNetworkAccessPoliciesList(subscriptionId: string, options?: RequestOptions): Promise<unknown>;
  locationsList(subscriptionId: string, options?: RequestOptions): Promise<unknown>;
  locationsGet(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<unknown>;
  externalSecuritySolutionsListByHomeRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<unknown>;
  alertsListSubscriptionLevelAlertsByRegion(subscriptionId: string, ascLocation: string, params?: ODataParams, options?: RequestOptions): Promise<unknown>;
  alertsGetSubscriptionLevelAlert(subscriptionId: string, ascLocation: string, alertName: string, options?: RequestOptions): Promise<unknown>;
  alertsUpdateSubscriptionLevelAlertState(subscriptionId: string, ascLocation: string, alertName: string, alertUpdateActionType: string, options?: RequestOptions): Promise<unknown>;
  allowedConnectionsListByHomeRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<unknown>;
  discoveredSecuritySolutionsListByHomeRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<unknown>;
  jitNetworkAccessPoliciesListByRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<unknown>;
  tasksListByHomeRegion(subscriptionId: string, ascLocation: string, params?: ODataParams, options?: RequestOptions): Promise<unknown>;
  tasksGetSubscriptionLevelTask(subscriptionId: string, ascLocation: string, taskName: string, options?: RequestOptions): Promise<unknown>;
  tasksUpdateSubscriptionLevelTaskState(subscriptionId: string, ascLocation: string, taskName: string, taskUpdateActionType: string, options?: RequestOptions): Promise<unknown>;
  topologyListByHomeRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<unknown>;
  tasksList(subscriptionId: string, params?: ODataParams, options?: RequestOptions): Promise<unknown>;
  topologyList(subscriptionId: string, options?: RequestOptions): Promise<unknown>;
  alertsListByResourceGroup(subscriptionId: string, resourceGroupName: string, params?: ODataParams, options?: RequestOptions): Promise<unknown>;
  jitNetworkAccessPoliciesListByResourceGroup(subscriptionId: string, resourceGroupName: string, options?: RequestOptions): Promise<unknown>;
  externalSecuritySolutionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, externalSecuritySolutionsName: string, options?: RequestOptions): Promise<unknown>;
  alertsListResourceGroupLevelAlertsByRegion(subscriptionId: string, resourceGroupName: string, ascLocation: string, params?: ODataParams, options?: RequestOptions): Promise<unknown>;
  alertsGetResourceGroupLevelAlerts(subscriptionId: string, resourceGroupName: string, ascLocation: string, alertName: string, options?: RequestOptions): Promise<unknown>;
  alertsUpdateResourceGroupLevelAlertState(subscriptionId: string, resourceGroupName: string, ascLocation: string, alertName: string, alertUpdateActionType: string, options?: RequestOptions): Promise<unknown>;
  allowedConnectionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, connectionType: string, options?: RequestOptions): Promise<unknown>;
  discoveredSecuritySolutionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, discoveredSecuritySolutionName: string, options?: RequestOptions): Promise<unknown>;
  jitNetworkAccessPoliciesListByResourceGroupAndRegion(subscriptionId: string, resourceGroupName: string, ascLocation: string, options?: RequestOptions): Promise<unknown>;
  jitNetworkAccessPoliciesDelete(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, options?: RequestOptions): Promise<unknown>;
  jitNetworkAccessPoliciesGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, options?: RequestOptions): Promise<unknown>;
  jitNetworkAccessPoliciesCreateOrUpdate(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, body: unknown, options?: RequestOptions): Promise<unknown>;
  jitNetworkAccessPoliciesInitiate(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, jitNetworkAccessPolicyInitiateType: string, body: unknown, options?: RequestOptions): Promise<unknown>;
  tasksListByResourceGroup(subscriptionId: string, resourceGroupName: string, ascLocation: string, params?: ODataParams, options?: RequestOptions): Promise<unknown>;
  tasksGetResourceGroupLevelTask(subscriptionId: string, resourceGroupName: string, ascLocation: string, taskName: string, options?: RequestOptions): Promise<unknown>;
  tasksUpdateResourceGroupLevelTaskState(subscriptionId: string, resourceGroupName: string, ascLocation: string, taskName: string, taskUpdateActionType: string, options?: RequestOptions): Promise<unknown>;
  topologyGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, topologyResourceName: string, options?: RequestOptions): Promise<unknown>;
}

/**
 * Typed client for the Azure Security Center management API.
 *
 * @example
 * const client = new SecurityCenterClient({ token: process.env.AZURE_TOKEN });
 * const alerts = await client.alertsList(subscriptionId);
 */
export class SecurityCenterClient extends AscTransport {
  constructor(options: ClientOptions = {}) {
    super(options);
  }
}

ascInstallOperations(
  SecurityCenterClient.prototype as unknown as Record<string, unknown>,
  ROWS
);

/** Convenience factory mirroring `new SecurityCenterClient(options)`. */
export function createClient(options: ClientOptions = {}): SecurityCenterClient {
  return new SecurityCenterClient(options);
}

/** Endpoint descriptor type re-exported for the manifest consumers. */
export type { AscEndpointSpec };
