/**
 * Wire types for the Azure Network available-delegations API (2018-11-01).
 */

/** A possible subnet delegation offered by a service in a region. */
export interface AvailableDelegation {
  /** Actions permitted to the service upon delegation. */
  actions?: string[];
  /** Unique identifier of the AvailableDelegation resource. */
  id?: string;
  /** Name of the AvailableDelegation resource. */
  name?: string;
  /** Service and resource name that can be delegated to. */
  serviceName?: string;
  /** Resource type. */
  type?: string;
}

/** Paged array of available delegations. */
export interface AvailableDelegationsResult {
  /** Absolute URL for the next page of results, when present. */
  nextLink?: string;
  /** The available delegations for this page. */
  value?: AvailableDelegation[];
}
