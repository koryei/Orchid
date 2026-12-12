/**
 * The Azure management client shared by every package of this shape: the
 * request pipeline of {@link ManagementClient} plus one typed method per
 * operation of the endpoint table.
 */
import { PATHS } from "./endpoints";
import {
  ApiError,
  ManagementClient,
  type ClientDefaults,
  type OrchidClientOptions,
  type PathValue,
  type RequestOptions,
} from "./transport";
import type {
  AccessPolicyCreateOrUpdateParameters,
  AccessPolicyListResponse,
  AccessPolicyParams,
  AccessPolicyResource,
  AccessPolicyUpdateParameters,
  EnvironmentListResponse,
  EnvironmentParams,
  EnvironmentResource,
  EventHubEventSourceCreateOrUpdateParameters,
  EventHubEventSourceUpdateParameters,
  EventSourceListResponse,
  EventSourceParams,
  EventSourceResource,
  IoTHubEventSourceCreateOrUpdateParameters,
  IoTHubEventSourceUpdateParameters,
  LongTermEnvironmentCreateOrUpdateParameters,
  LongTermEnvironmentUpdateParameters,
  OperationListResult,
  ReferenceDataSetCreateOrUpdateParameters,
  ReferenceDataSetListResponse,
  ReferenceDataSetParams,
  ReferenceDataSetResource,
  ReferenceDataSetUpdateParameters,
  StandardEnvironmentCreateOrUpdateParameters,
  StandardEnvironmentUpdateParameters,
} from "./types";

export { ApiError };
export type {
  ClientOptions,
  FetchLike,
  OrchidClientOptions,
  PathValue,
  QueryValue,
  RequestOptions,
} from "./transport";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query parameter value. */
export const DEFAULT_API_VERSION = "2018-08-15-preview";

/**
 * Typed client for the Azure Time Series Insights management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const environments = await client.listEnvironmentsBySubscription();
 */
export class OrchidClient extends ManagementClient {
  constructor(
    options: OrchidClientOptions = {},
    defaults: ClientDefaults = { baseUrl: DEFAULT_BASE_URL, apiVersion: DEFAULT_API_VERSION }
  ) {
    super(options, defaults);
  }

  /** `GET /providers/Microsoft.TimeSeriesInsights/operations` — list provider operations. */
  listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.request("GET", PATHS.operations, {}, undefined, o);
  }

  /** `GET .../subscriptions/{subscriptionId}/.../environments` — list environments in a subscription. */
  listEnvironmentsBySubscription(o: RequestOptions = {}): Promise<EnvironmentListResponse> {
    return this.request("GET", PATHS.environmentsBySubscription, {}, undefined, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../environments` — list environments in a resource group. */
  listEnvironmentsByResourceGroup(rg: string, o: RequestOptions = {}): Promise<EnvironmentListResponse> {
    return this.request("GET", PATHS.environments, { resourceGroupName: rg }, undefined, o);
  }

  /** `GET .../environments/{environmentName}` — get one environment. */
  getEnvironment(p: EnvironmentParams, expand?: string, o: RequestOptions = {}): Promise<EnvironmentResource> {
    return this.request("GET", PATHS.environment, envPath(p), undefined, o, { $expand: expand });
  }

  /** `PUT .../environments/{environmentName}` — create or update an environment (long running). */
  createOrUpdateEnvironment(
    p: EnvironmentParams,
    body: StandardEnvironmentCreateOrUpdateParameters | LongTermEnvironmentCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request("PUT", PATHS.environment, envPath(p), body, o);
  }

  /** `PATCH .../environments/{environmentName}` — update an environment (long running). */
  updateEnvironment(
    p: EnvironmentParams,
    body: StandardEnvironmentUpdateParameters | LongTermEnvironmentUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request("PATCH", PATHS.environment, envPath(p), body, o);
  }

  /** `DELETE .../environments/{environmentName}` — delete an environment. */
  async deleteEnvironment(p: EnvironmentParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", PATHS.environment, envPath(p), undefined, o);
  }

  /** `GET .../environments/{environmentName}/accessPolicies` — list access policies. */
  listAccessPolicies(p: EnvironmentParams, o: RequestOptions = {}): Promise<AccessPolicyListResponse> {
    return this.request("GET", PATHS.accessPolicies, envPath(p), undefined, o);
  }

  /** `GET .../accessPolicies/{accessPolicyName}` — get one access policy. */
  getAccessPolicy(p: AccessPolicyParams, o: RequestOptions = {}): Promise<AccessPolicyResource> {
    return this.request("GET", PATHS.accessPolicy, policyPath(p), undefined, o);
  }

  /** `PUT .../accessPolicies/{accessPolicyName}` — create or update an access policy. */
  createOrUpdateAccessPolicy(
    p: AccessPolicyParams,
    body: AccessPolicyCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request("PUT", PATHS.accessPolicy, policyPath(p), body, o);
  }

  /** `PATCH .../accessPolicies/{accessPolicyName}` — update an access policy. */
  updateAccessPolicy(
    p: AccessPolicyParams,
    body: AccessPolicyUpdateParameters,
    o: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request("PATCH", PATHS.accessPolicy, policyPath(p), body, o);
  }

  /** `DELETE .../accessPolicies/{accessPolicyName}` — delete an access policy. */
  async deleteAccessPolicy(p: AccessPolicyParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", PATHS.accessPolicy, policyPath(p), undefined, o);
  }

  /** `GET .../environments/{environmentName}/eventSources` — list event sources. */
  listEventSources(p: EnvironmentParams, o: RequestOptions = {}): Promise<EventSourceListResponse> {
    return this.request("GET", PATHS.eventSources, envPath(p), undefined, o);
  }

  /** `GET .../eventSources/{eventSourceName}` — get one event source. */
  getEventSource(p: EventSourceParams, o: RequestOptions = {}): Promise<EventSourceResource> {
    return this.request("GET", PATHS.eventSource, sourcePath(p), undefined, o);
  }

  /** `PUT .../eventSources/{eventSourceName}` — create or update an event source. */
  createOrUpdateEventSource(
    p: EventSourceParams,
    body: EventHubEventSourceCreateOrUpdateParameters | IoTHubEventSourceCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request("PUT", PATHS.eventSource, sourcePath(p), body, o);
  }

  /** `PATCH .../eventSources/{eventSourceName}` — update an event source. */
  updateEventSource(
    p: EventSourceParams,
    body: EventHubEventSourceUpdateParameters | IoTHubEventSourceUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request("PATCH", PATHS.eventSource, sourcePath(p), body, o);
  }

  /** `DELETE .../eventSources/{eventSourceName}` — delete an event source. */
  async deleteEventSource(p: EventSourceParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", PATHS.eventSource, sourcePath(p), undefined, o);
  }

  /** `GET .../environments/{environmentName}/referenceDataSets` — list reference data sets. */
  listReferenceDataSets(p: EnvironmentParams, o: RequestOptions = {}): Promise<ReferenceDataSetListResponse> {
    return this.request("GET", PATHS.referenceDataSets, envPath(p), undefined, o);
  }

  /** `GET .../referenceDataSets/{referenceDataSetName}` — get one reference data set. */
  getReferenceDataSet(p: ReferenceDataSetParams, o: RequestOptions = {}): Promise<ReferenceDataSetResource> {
    return this.request("GET", PATHS.referenceDataSet, dataSetPath(p), undefined, o);
  }

  /** `PUT .../referenceDataSets/{referenceDataSetName}` — create or update a reference data set. */
  createOrUpdateReferenceDataSet(
    p: ReferenceDataSetParams,
    body: ReferenceDataSetCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request("PUT", PATHS.referenceDataSet, dataSetPath(p), body, o);
  }

  /** `PATCH .../referenceDataSets/{referenceDataSetName}` — update a reference data set. */
  updateReferenceDataSet(
    p: ReferenceDataSetParams,
    body: ReferenceDataSetUpdateParameters,
    o: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request("PATCH", PATHS.referenceDataSet, dataSetPath(p), body, o);
  }

  /** `DELETE .../referenceDataSets/{referenceDataSetName}` — delete a reference data set. */
  async deleteReferenceDataSet(p: ReferenceDataSetParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", PATHS.referenceDataSet, dataSetPath(p), undefined, o);
  }
}

function envPath(p: EnvironmentParams): Record<string, PathValue> {
  return { resourceGroupName: p.resourceGroupName, environmentName: p.environmentName };
}

function policyPath(p: AccessPolicyParams): Record<string, PathValue> {
  return { ...envPath(p), accessPolicyName: p.accessPolicyName };
}

function sourcePath(p: EventSourceParams): Record<string, PathValue> {
  return { ...envPath(p), eventSourceName: p.eventSourceName };
}

function dataSetPath(p: ReferenceDataSetParams): Record<string, PathValue> {
  return { ...envPath(p), referenceDataSetName: p.referenceDataSetName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: OrchidClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
