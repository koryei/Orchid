import type { ListOptions, ServiceScope } from "./client";

/** The three path parameters every operation is nested under. */
export interface ScopeFields {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Project any parsed tool input down to the sub-resource scope. */
export function serviceScope(parsed: ScopeFields): ServiceScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

/** Project any parsed tool input down to the OData paging options. */
export function listQuery(parsed: { filter?: string; top?: number; skip?: number }): ListOptions {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}
