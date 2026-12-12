/**
 * Zero-dependency TypeScript SDK for the AWS Billing Conductor API (2021-07-30).
 *
 * Every operation is one short row of the operation table; the SDK methods,
 * `SDK_ENDPOINTS` and the MCP tool metadata are derived from that table, so an
 * operation costs one row instead of a method plus a schema. The transport, the
 * typed method surface and the request-hardening primitives live in
 * `@factory/core`.
 *
 * The public type surface lives in `./types` and is re-exported here; types are
 * erased at build time so they cost nothing in the shipped bundle.
 */
import type * as T from "./types";
import type { BillingConductorMethods } from "@factory/core/billing-conductor-surface";
import {
  BillingConductorApiError,
  BillingConductorTransport,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
} from "@factory/core/billing-conductor-client";
import {
  MAX_PAYLOAD_BYTES,
  MAX_PAYLOAD_DEPTH,
  appendQueryParams as appendQuery,
  encodeSegment,
  redactSecrets,
  sanitizeHeader,
  sanitizeJsonValue,
  sanitizePayload,
} from "@factory/core/secure-payload";

export * from "./types";

export {
  BillingConductorApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  MAX_PAYLOAD_BYTES,
  MAX_PAYLOAD_DEPTH,
  appendQuery,
  encodeSegment,
  redactSecrets,
  sanitizeHeader,
  sanitizeJsonValue,
  sanitizePayload,
};

/**
 * Operation table: one line per OpenAPI operation, `METHOD path operationId`,
 * with a trailing `q` when the operation also accepts query parameters.
 */
const TABLE = `POST /associate-accounts AssociateAccounts
PUT /associate-pricing-rules AssociatePricingRules
PUT /batch-associate-resources-to-custom-line-item BatchAssociateResourcesToCustomLineItem
PUT /batch-disassociate-resources-from-custom-line-item BatchDisassociateResourcesFromCustomLineItem
POST /create-billing-group CreateBillingGroup
POST /create-custom-line-item CreateCustomLineItem
POST /create-pricing-plan CreatePricingPlan
POST /create-pricing-rule CreatePricingRule
POST /delete-billing-group DeleteBillingGroup
POST /delete-custom-line-item DeleteCustomLineItem
POST /delete-pricing-plan DeletePricingPlan
POST /delete-pricing-rule DeletePricingRule
POST /disassociate-accounts DisassociateAccounts
PUT /disassociate-pricing-rules DisassociatePricingRules
POST /list-account-associations ListAccountAssociations q
POST /list-billing-group-cost-reports ListBillingGroupCostReports q
POST /list-billing-groups ListBillingGroups q
POST /list-custom-line-item-versions ListCustomLineItemVersions q
POST /list-custom-line-items ListCustomLineItems q
POST /list-pricing-plans ListPricingPlans q
POST /list-pricing-plans-associated-with-pricing-rule ListPricingPlansAssociatedWithPricingRule q
POST /list-pricing-rules ListPricingRules q
POST /list-pricing-rules-associated-to-pricing-plan ListPricingRulesAssociatedToPricingPlan q
POST /list-resources-associated-to-custom-line-item ListResourcesAssociatedToCustomLineItem q
GET /tags/{ResourceArn} ListTagsForResource
POST /tags/{ResourceArn} TagResource
DELETE /tags/{ResourceArn}#tagKeys UntagResource q
POST /update-billing-group UpdateBillingGroup
POST /update-custom-line-item UpdateCustomLineItem
PUT /update-pricing-plan UpdatePricingPlan
PUT /update-pricing-rule UpdatePricingRule`;

/** One row of {@link OPERATIONS}: method, path template, operation id, query flag. */
export type OperationRow = readonly [method: string, path: string, operationId: string, paged: boolean];

/** Every operation of the service, parsed once from {@link TABLE}. */
export const OPERATIONS: readonly OperationRow[] = TABLE.split("\n").map((line) => {
  const [method = "", path = "", operationId = "", flag] = line.split(" ");
  return [method, path, operationId, flag === "q"] as const;
});

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly T.EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Looks up one row of {@link OPERATIONS} by operation id. */
function findOperation(operationId: string): OperationRow {
  const operation = OPERATIONS.find((row) => row[2] === operationId);
  if (operation === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return operation;
}

/**
 * Client for the AWS Billing Conductor API.
 *
 * All transport concerns (origin locking, payload sanitization, header
 * injection checks, single-flight token refresh, timeouts, abort signals and
 * retry with backoff) are inherited from `BillingConductorTransport`, so an
 * endpoint costs one row in {@link OPERATIONS}.
 */
export class BillingConductorClient extends BillingConductorTransport {
  /** Dispatches a row of {@link OPERATIONS} by operation id. */
  dispatch(
    operationId: string,
    body?: T.JsonObject,
    query: Record<string, T.QueryValue> = {},
    pathParams: Record<string, string> = {},
    options?: T.RequestOptions
  ): Promise<unknown> {
    const [method, template] = findOperation(operationId);
    return this.send(method, this.routePath(template, pathParams, query), body, options);
  }

  /** Lists the tags of a resource. */
  listTagsForResource(resourceArn: T.ResourceArn, options?: T.RequestOptions): Promise<T.ListTagsForResourceResponse> {
    return this.dispatch("ListTagsForResource", undefined, {}, { ResourceArn: resourceArn }, options) as Promise<
      T.ListTagsForResourceResponse
    >;
  }

  /** Associates the specified tags with a resource. */
  tagResource(
    resourceArn: T.ResourceArn,
    body: T.TagResourceRequest,
    options?: T.RequestOptions
  ): Promise<T.EmptyResponse> {
    return this.dispatch("TagResource", body, {}, { ResourceArn: resourceArn }, options) as Promise<T.EmptyResponse>;
  }

  /** Deletes specified tags from a resource. */
  untagResource(
    resourceArn: T.ResourceArn,
    tagKeys: readonly string[],
    options?: T.RequestOptions
  ): Promise<T.EmptyResponse> {
    return this.dispatch(
      "UntagResource",
      undefined,
      { tagKeys },
      { ResourceArn: resourceArn },
      options
    ) as Promise<T.EmptyResponse>;
  }
}

/** Typed method surface of the client, one method per operation. */
export interface BillingConductorClient extends BillingConductorMethods {}

type GeneratedMethod = (
  body?: T.JsonObject,
  second?: unknown,
  third?: T.RequestOptions
) => Promise<unknown>;

const methodTable = BillingConductorClient.prototype as unknown as Record<string, GeneratedMethod>;

// One generated method per body/query operation; the path operations are written above.
for (const [, path, operationId, paged] of OPERATIONS) {
  if (path.includes("{")) {
    continue;
  }
  methodTable[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: BillingConductorClient,
    body?: T.JsonObject,
    second?: unknown,
    third?: T.RequestOptions
  ): Promise<unknown> {
    return paged
      ? this.dispatch(operationId, body, (second ?? {}) as T.PagingQuery, {}, third)
      : this.dispatch(operationId, body, {}, {}, second as T.RequestOptions);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: T.BillingConductorClientConfig = {}): BillingConductorClient {
  return new BillingConductorClient(config);
}
